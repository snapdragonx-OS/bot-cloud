import { describe, expect, it, vi } from 'vitest';
import type { BotOutboundSender, ProviderIdentity, SupportedLocale } from '@bot-cloud/contracts';
import type { UserAccountRecord } from '@bot-cloud/database';

import { WhatsAppOnboardingService, type OnboardingUserAccountRepository } from './onboarding.service.js';
import { WhatsAppRuntimeService } from '../runtime/whatsapp-runtime.service.js';
import { HealthRuntimeState } from '../../health/health-runtime.state.js';
import { GroupAuthorizationService } from '@bot-cloud/server-core';

function makeSender(botId = 'master-bot'): BotOutboundSender {
  return {
    botId,
    sendText: vi.fn().mockResolvedValue(undefined),
    sendButtons: vi.fn().mockResolvedValue(undefined),
    sendList: vi.fn().mockResolvedValue(undefined),
    sendImage: vi.fn().mockResolvedValue(undefined),
    sendDocument: vi.fn().mockResolvedValue(undefined),
  };
}

function makePersistentStore(): OnboardingUserAccountRepository {
  const accounts = new Map<string, UserAccountRecord>();
  const identities = new Map<string, string>();

  return {
    findByIdentity: async (identity) => {
      const id = identities.get(`${identity.provider}:${identity.kind}:${identity.value}`);
      return id ? accounts.get(id) : undefined;
    },
    createWithIdentity: async (input) => {
      const now = input.now ?? new Date();
      const record: UserAccountRecord = {
        id: input.id,
        role: input.role ?? 'USER',
        ...(input.locale ? { locale: input.locale } : {}),
        createdAt: now,
        updatedAt: now,
      };
      accounts.set(record.id, record);
      identities.set(`${input.identity.provider}:${input.identity.kind}:${input.identity.value}`, record.id);
      return record;
    },
    updateLocale: async (userAccountId, locale: SupportedLocale) => {
      const existing = accounts.get(userAccountId);
      if (existing) accounts.set(userAccountId, { ...existing, locale, updatedAt: new Date() });
    },
    markEnrolled: async (userAccountId) => {
      const existing = accounts.get(userAccountId);
      if (existing) accounts.set(userAccountId, { ...existing, enrolledAt: new Date(), updatedAt: new Date() });
    },
  };
}

describe('Phase 2 Persistence Enforcement', () => {
  it('fails WhatsAppRuntimeService startup when DATABASE_URL is missing', async () => {
    const runtime = new WhatsAppRuntimeService(
      {
        NODE_ENV: 'test',
        PORT: 3000,
        OWNER_WHATSAPP_NUMBER: '+628111111111',
        MASTER_BOT_WHATSAPP_NUMBER: '+628222222222',
      },
      new HealthRuntimeState(),
    );

    await expect(runtime.onModuleInit()).rejects.toThrow();
  });

  it('does not fall back to DATABASE_URL for non-production runtime', async () => {
    const runtime = new WhatsAppRuntimeService(
      {
        NODE_ENV: 'development',
        PORT: 3000,
        OWNER_WHATSAPP_NUMBER: '+628111111111',
        MASTER_BOT_WHATSAPP_NUMBER: '+628222222222',
        DATABASE_URL: 'postgresql://production:secret@production.example/neondb',
      },
      new HealthRuntimeState(),
    );

    await expect(runtime.onModuleInit()).rejects.toThrow(
      'TEST_DATABASE_URL is required for non-production API runtime',
    );
  });

  it('rejects WhatsAppOnboardingService construction without a persistent repository', () => {
    expect(() => new WhatsAppOnboardingService('+628111111111', makeSender(), undefined as never)).toThrow(
      /userAccountRepository is required/,
    );
  });

  it('persists locale and enrollment across WhatsAppOnboardingService recreation', async () => {
    const store = makePersistentStore();
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628333@s.whatsapp.net' };

    const first = new WhatsAppOnboardingService('+628111111111', makeSender(), store);
    await first.handle({
      botId: 'master-bot',
      providerMessageId: 'm1',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'locale:id' }) } },
      },
      receivedAt: new Date(),
    });

    const messenger2 = makeSender();
    const second = new WhatsAppOnboardingService('+628111111111', messenger2, store);
    await second.handle({
      botId: 'master-bot',
      providerMessageId: 'm2',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'option:BOT_PRIVATE' }) },
        },
      },
      receivedAt: new Date(),
    });

    expect(messenger2.sendList).toHaveBeenCalledWith(
      sender.value,
      'Pilih Image Tools',
      expect.objectContaining({ buttonText: 'Pilih Image Tools' }),
    );
  });

  it('routes a recognized OWNER directly to a click-first interactive main menu after locale selection', async () => {
    const messenger = makeSender();
    const owner: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628111111111@s.whatsapp.net' };
    const service = new WhatsAppOnboardingService('+628111111111', messenger, makePersistentStore());

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'owner-locale',
      chatJid: owner.value,
      isGroup: false,
      sender: owner,
      content: {
        interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'locale:id' }) } },
      },
      receivedAt: new Date(),
    });

    expect(messenger.sendList).toHaveBeenCalledWith(
      owner.value,
      expect.stringContaining('Sanz Botz ⚡ — OWNER'),
      expect.objectContaining({
        buttonText: 'Pilih Menu',
        sections: [
          expect.objectContaining({
            rows: expect.arrayContaining([
              expect.objectContaining({ id: 'option:BOT_PRIVATE', title: 'BOT PRIVATE' }),
              expect.objectContaining({ id: 'option:BOT_GRUP', title: '🌐 BOT GRUP' }),
              expect.objectContaining({ id: 'option:OWN_BOT', title: 'OWN BOT' }),
              expect.objectContaining({ id: 'option:CHAT_OWNER', title: 'CHAT OWNER 👑' }),
            ]),
          }),
        ],
      }),
    );
    expect(messenger.sendText).not.toHaveBeenCalled();
  });

  it('opens the configured Owner WhatsApp chat link when CHAT OWNER is selected', async () => {
    const messenger = makeSender();
    const user: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628333333333@s.whatsapp.net' };
    const service = new WhatsAppOnboardingService('+628111111111', messenger, makePersistentStore());

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'chat-owner-locale',
      chatJid: user.value,
      isGroup: false,
      sender: user,
      content: {
        interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'locale:id' }) } },
      },
      receivedAt: new Date(),
    });

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'chat-owner-select',
      chatJid: user.value,
      isGroup: false,
      sender: user,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'option:CHAT_OWNER' }) },
        },
      },
      receivedAt: new Date(),
    });

    expect(messenger.sendText).toHaveBeenCalledWith(
      user.value,
      expect.stringContaining('https://wa.me/628111111111'),
    );
  });

  it('routes a native-flow BOT PRIVATE selection without requiring typed command text', async () => {
    const messenger = makeSender();
    const owner: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628111111111@s.whatsapp.net' };
    const store = makePersistentStore();
    const service = new WhatsAppOnboardingService('+628111111111', messenger, store);

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'owner-locale',
      chatJid: owner.value,
      isGroup: false,
      sender: owner,
      content: {
        interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'locale:id' }) } },
      },
      receivedAt: new Date(),
    });
    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'owner-private',
      chatJid: owner.value,
      isGroup: false,
      sender: owner,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'option:BOT_PRIVATE' }) },
        },
      },
      receivedAt: new Date(),
    });

    expect(messenger.sendList).toHaveBeenCalledTimes(2);
    expect(messenger.sendList).toHaveBeenLastCalledWith(
      owner.value,
      'Pilih Image Tools',
      expect.objectContaining({ buttonText: 'Pilih Image Tools' }),
    );
  });

  it('returns an explicit outcome for an inbound media type outside the current processing scope', async () => {
    const messenger = makeSender();
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628333@s.whatsapp.net' };
    const service = new WhatsAppOnboardingService('+628111111111', messenger, makePersistentStore());

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'unsupported-audio-1',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: { audioMessage: { mimetype: 'audio/ogg' } },
      receivedAt: new Date(),
    });

    expect(messenger.sendText).toHaveBeenCalledWith(
      sender.value,
      'Received audio message; processing this type is not enabled in the current test scope.',
    );
  });

  it('drops unregistered group messages before persistence and authorizes registered commands', async () => {
    const store = makePersistentStore();
    const findByIdentity = vi.spyOn(store, 'findByIdentity');
    const messenger = makeSender();
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628333@s.whatsapp.net' };
    const groupJid = '120363000@g.us';
    const setGroupMessagingMode = vi.fn().mockResolvedValue(undefined);
    const getGroupParticipants = vi.fn().mockResolvedValue([{ identity: sender, isAdmin: true }]);
    const authorization = new GroupAuthorizationService({ getGroupParticipants });
    const service = new WhatsAppOnboardingService('+628111111111', messenger, store, undefined, authorization, {
      setGroupMessagingMode,
    });

    const sendGroupMessage = (providerMessageId: string, text: string) =>
      service.handle({
        botId: 'master-bot',
        providerMessageId,
        chatJid: groupJid,
        isGroup: true,
        sender,
        participantIdentity: sender,
        content: { conversation: text },
        receivedAt: new Date(),
      });

    await sendGroupMessage('group-no-prefix', 'gc close');
    await sendGroupMessage('group-chatter', 'hello everyone');
    await sendGroupMessage('group-unregistered', '.gc reset');
    await sendGroupMessage('group-extra-argument', '.gc close now');

    expect(findByIdentity).not.toHaveBeenCalled();
    expect(getGroupParticipants).not.toHaveBeenCalled();
    expect(setGroupMessagingMode).not.toHaveBeenCalled();

    await sendGroupMessage('group-valid', '.gc close');

    expect(findByIdentity).not.toHaveBeenCalled();
    expect(getGroupParticipants).toHaveBeenCalledTimes(1);
    expect(getGroupParticipants).toHaveBeenCalledWith('master-bot', groupJid);
    expect(setGroupMessagingMode).toHaveBeenCalledTimes(1);
    expect(setGroupMessagingMode).toHaveBeenCalledWith(groupJid, 'CLOSED');
    expect(messenger.sendText).not.toHaveBeenCalled();
  });

  it('runs registered group commands for an OWN BOT using that bot identity and permissions', async () => {
    const store = makePersistentStore();
    const messenger = makeSender('own-bot-1');
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'lid', value: '555666@lid' };
    const groupJid = '120363001@g.us';
    const getGroupParticipants = vi.fn().mockResolvedValue([{ identity: sender, isAdmin: true }]);
    const setGroupMessagingMode = vi.fn().mockResolvedValue(undefined);
    const authorization = new GroupAuthorizationService({ getGroupParticipants });
    const service = new WhatsAppOnboardingService('+628111111111', messenger, store, undefined, authorization, {
      setGroupMessagingMode,
    });

    await service.handle({
      botId: 'own-bot-1',
      providerMessageId: 'own-group-valid',
      chatJid: groupJid,
      isGroup: true,
      sender,
      participantIdentity: sender,
      content: { conversation: '.gc open' },
      receivedAt: new Date(),
    });

    expect(getGroupParticipants).toHaveBeenCalledWith('own-bot-1', groupJid);
    expect(setGroupMessagingMode).toHaveBeenCalledWith(groupJid, 'OPEN');
  });

  it('denies a registered command when the sender is not a group administrator', async () => {
    const store = makePersistentStore();
    const findByIdentity = vi.spyOn(store, 'findByIdentity');
    const messenger = makeSender();
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628444@s.whatsapp.net' };
    const groupJid = '120363002@g.us';
    const getGroupParticipants = vi.fn().mockResolvedValue([{ identity: sender, isAdmin: false }]);
    const setGroupMessagingMode = vi.fn().mockResolvedValue(undefined);
    const authorization = new GroupAuthorizationService({ getGroupParticipants });
    const service = new WhatsAppOnboardingService('+628111111111', messenger, store, undefined, authorization, {
      setGroupMessagingMode,
    });

    await expect(
      service.handle({
        botId: 'master-bot',
        providerMessageId: 'group-member-command',
        chatJid: groupJid,
        isGroup: true,
        sender,
        participantIdentity: sender,
        content: { conversation: '.gc open' },
        receivedAt: new Date(),
      }),
    ).resolves.toBeUndefined();

    expect(findByIdentity).not.toHaveBeenCalled();
    expect(setGroupMessagingMode).not.toHaveBeenCalled();
    expect(messenger.sendText).not.toHaveBeenCalled();
  });

  it('processes a newly received OWN BOT message through the onboarding flow', async () => {
    const store = makePersistentStore();
    const messenger = makeSender('own-bot-1');
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628444@s.whatsapp.net' };
    const service = new WhatsAppOnboardingService('+628111111111', messenger, store);

    await service.handle({
      botId: 'own-bot-1',
      providerMessageId: 'own-locale',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'locale:id' }) } },
      },
      receivedAt: new Date(),
    });
    await service.handle({
      botId: 'own-bot-1',
      providerMessageId: 'own-menu',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'option:BOT_PRIVATE' }) },
        },
      },
      receivedAt: new Date(),
    });

    expect(messenger.sendList).toHaveBeenCalledWith(
      sender.value,
      'Hi, mau di mulai dimana ?',
      expect.objectContaining({ buttonText: 'Pilih Menu' }),
    );
  });
});
