import { describe, expect, it, vi } from 'vitest';
import type { BotOutboundSender, ProviderIdentity } from '@bot-cloud/contracts';
import type { UserAccountRecord } from '@bot-cloud/database';

import {
  WhatsAppOnboardingService,
  type OnboardingUserAccountRepository,
  type OwnBotInteractionStore,
} from './onboarding.service.js';
import type { OwnedBotRuntimeService } from '../runtime/owned-bot-runtime.service.js';

function makeSender(): BotOutboundSender {
  return {
    botId: 'master-bot',
    sendText: vi.fn().mockResolvedValue(undefined),
    sendButtons: vi.fn().mockResolvedValue(undefined),
    sendList: vi.fn().mockResolvedValue(undefined),
    sendImage: vi.fn().mockResolvedValue(undefined),
    sendDocument: vi.fn().mockResolvedValue(undefined),
  };
}

function makeUserRepo(sender: ProviderIdentity): OnboardingUserAccountRepository {
  const account: UserAccountRecord = {
    id: 'user-1',
    role: 'USER',
    locale: 'en',
    enrolledAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  return {
    findByIdentity: async (id) => (id.value === sender.value ? account : undefined),
    createWithIdentity: async () => account,
    updateLocale: async () => undefined,
    markEnrolled: async () => undefined,
  };
}

describe('Phase 5 OWN_BOT Onboarding & Pairing Entry Points', () => {
  it('offers OWN BOT recovery only when the existing session requires recovery', async () => {
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628123@s.whatsapp.net' };
    const ownBot = { id: 'own-1', userAccountId: 'user-1', status: 'CONNECTED' as const };

    async function openMenu(sessionStatus: string) {
      const messenger = makeSender();
      const getBotStatus = vi.fn().mockResolvedValue({
        recordStatus: 'CONNECTED',
        sessionStatus,
        pairingStatus: 'COMPLETED',
      });
      const ownBotRuntime = {
        findByUserAccountId: vi.fn().mockResolvedValue(ownBot),
        getBotStatus,
      } as unknown as OwnedBotRuntimeService;
      const service = new WhatsAppOnboardingService('+628999999999', messenger, makeUserRepo(sender), ownBotRuntime);
      await service.handle({
        botId: 'master-bot',
        providerMessageId: 'own-bot-menu',
        chatJid: sender.value,
        isGroup: false,
        sender,
        content: {
          interactiveResponseMessage: {
            nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'option:OWN_BOT' }) },
          },
        },
        receivedAt: new Date(),
      });
      const list = vi.mocked(messenger.sendList).mock.calls[0]?.[2];
      if (!list) throw new Error('Expected OWN BOT action menu.');
      return list.sections.flatMap((section) => section.rows).map((row) => row.id);
    }

    expect(await openMenu('CONNECTED')).not.toContain('own-bot:recovery');
    expect(await openMenu('RECONNECTING')).not.toContain('own-bot:recovery');
    expect(await openMenu('RECOVERY_REQUIRED')).toContain('own-bot:recovery');
    expect(await openMenu('NOT_RUNNING')).toContain('own-bot:recovery');
  });

  it('handles Group Bot menu instructions and back navigation', async () => {
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628123@s.whatsapp.net' };
    const messenger = makeSender();
    const service = new WhatsAppOnboardingService('+628999999999', messenger, makeUserRepo(sender));

    const select = async (providerMessageId: string, id: string): Promise<void> => {
      await service.handle({
        botId: 'master-bot',
        providerMessageId,
        chatJid: sender.value,
        isGroup: false,
        sender,
        content: {
          interactiveResponseMessage: {
            nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id }) },
          },
        },
        receivedAt: new Date(),
      });
    };

    await select('group-menu', 'option:BOT_GRUP');
    await select('group-instructions', 'group:messaging-mode');
    expect(messenger.sendText).toHaveBeenLastCalledWith(
      sender.value,
      [
        'Messaging settings are controlled inside the group. A group admin can',
        'send .gc close to restrict messages to admins, or .gc open to allow',
        'all members. Sanz Botz ⚡ must also be a group admin.',
      ].join(' '),
    );

    await select('group-back', 'group:back');
    expect(messenger.sendList).toHaveBeenCalledTimes(2);
  });

  it('keeps pairing-code input active after an invalid phone number', async () => {
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628123@s.whatsapp.net' };
    const messenger = makeSender();
    const requestDualPairing = vi.fn().mockResolvedValue({ botId: 'own-1', expiresAt: new Date() });
    const ownBotRuntime = { requestDualPairing } as unknown as OwnedBotRuntimeService;
    const service = new WhatsAppOnboardingService('+628999999999', messenger, makeUserRepo(sender), ownBotRuntime);

    const send = async (providerMessageId: string, text: string): Promise<void> => {
      await service.handle({
        botId: 'master-bot',
        providerMessageId,
        chatJid: sender.value,
        isGroup: false,
        sender,
        content: { conversation: text },
        receivedAt: new Date(),
      });
    };

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'pairing-menu',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'own-bot:pairing-code' }) },
        },
      },
      receivedAt: new Date(),
    });
    await send('invalid-phone', '08123');
    expect(requestDualPairing).not.toHaveBeenCalled();
    expect(messenger.sendText).toHaveBeenLastCalledWith(
      sender.value,
      'The number must use E.164 format, for example +628123456789. Please try again.',
    );

    await send('valid-phone', '+628123456789');
    expect(requestDualPairing).toHaveBeenCalledWith({
      userAccountId: 'user-1',
      method: 'PAIRING_CODE',
      phoneNumber: '+628123456789',
    });
  });

  it('restores the pending OWN BOT pairing-code step after a service restart', async () => {
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628123@s.whatsapp.net' };
    const pending = new Map<string, { action: 'PAIRING_CODE' | 'REVOKE_CONFIRM'; targetBotId?: string }>();
    const store: OwnBotInteractionStore = {
      findPending: async (botId, userAccountId) => pending.get(JSON.stringify([botId, userAccountId])),
      upsertPending: async (input) => {
        pending.set(JSON.stringify([input.botId, input.userAccountId]), {
          action: input.action,
          ...(input.targetBotId ? { targetBotId: input.targetBotId } : {}),
        });
      },
      deletePending: async (botId, userAccountId) => {
        pending.delete(JSON.stringify([botId, userAccountId]));
      },
    };
    const messenger = makeSender();
    const requestDualPairing = vi.fn().mockResolvedValue({ botId: 'own-1', expiresAt: new Date() });
    const ownBotRuntime = { requestDualPairing } as unknown as OwnedBotRuntimeService;
    const firstProcess = new WhatsAppOnboardingService(
      '+628999999999',
      messenger,
      makeUserRepo(sender),
      ownBotRuntime,
      undefined,
      undefined,
      undefined,
      store,
    );

    await firstProcess.handle({
      botId: 'master-bot',
      providerMessageId: 'pairing-code-choice',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'own-bot:pairing-code' }) },
        },
      },
      receivedAt: new Date(),
    });
    expect(pending.get(JSON.stringify(['master-bot', 'user-1']))?.action).toBe('PAIRING_CODE');

    const restartedProcess = new WhatsAppOnboardingService(
      '+628999999999',
      makeSender(),
      makeUserRepo(sender),
      ownBotRuntime,
      undefined,
      undefined,
      undefined,
      store,
    );
    await restartedProcess.handle({
      botId: 'master-bot',
      providerMessageId: 'pairing-code-number',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: { conversation: '+628123456789' },
      receivedAt: new Date(),
    });

    expect(requestDualPairing).toHaveBeenCalledWith({
      userAccountId: 'user-1',
      method: 'PAIRING_CODE',
      phoneNumber: '+628123456789',
    });
    expect(pending.has(JSON.stringify(['master-bot', 'user-1']))).toBe(false);
  });

  it('restores permanent OWN BOT revocation confirmation after a service restart', async () => {
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628123@s.whatsapp.net' };
    const pending = new Map<string, { action: 'PAIRING_CODE' | 'REVOKE_CONFIRM'; targetBotId?: string }>();
    const store: OwnBotInteractionStore = {
      findPending: async (botId, userAccountId) => pending.get(JSON.stringify([botId, userAccountId])),
      upsertPending: async (input) => {
        pending.set(JSON.stringify([input.botId, input.userAccountId]), {
          action: input.action,
          ...(input.targetBotId ? { targetBotId: input.targetBotId } : {}),
        });
      },
      deletePending: async (botId, userAccountId) => {
        pending.delete(JSON.stringify([botId, userAccountId]));
      },
    };
    const ownBot = { id: 'own-1', userAccountId: 'user-1', status: 'CONNECTED' as const };
    const revokeBot = vi.fn().mockResolvedValue(undefined);
    const ownBotRuntime = {
      findByUserAccountId: vi.fn().mockResolvedValue(ownBot),
      revokeBot,
    } as unknown as OwnedBotRuntimeService;
    const firstProcess = new WhatsAppOnboardingService(
      '+628999999999',
      makeSender(),
      makeUserRepo(sender),
      ownBotRuntime,
      undefined,
      undefined,
      undefined,
      store,
    );

    await firstProcess.handle({
      botId: 'master-bot',
      providerMessageId: 'revoke-choice',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'own-bot:revoke' }) },
        },
      },
      receivedAt: new Date(),
    });
    expect(pending.get(JSON.stringify(['master-bot', 'user-1']))).toMatchObject({
      action: 'REVOKE_CONFIRM',
      targetBotId: 'own-1',
    });

    const restartedProcess = new WhatsAppOnboardingService(
      '+628999999999',
      makeSender(),
      makeUserRepo(sender),
      ownBotRuntime,
      undefined,
      undefined,
      undefined,
      store,
    );
    await restartedProcess.handle({
      botId: 'master-bot',
      providerMessageId: 'revoke-confirm',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'own-bot:revoke:confirm' }) },
        },
      },
      receivedAt: new Date(),
    });

    expect(revokeBot).toHaveBeenCalledWith('user-1', 'own-1');
    expect(pending.has(JSON.stringify(['master-bot', 'user-1']))).toBe(false);
  });

  it('offers pairing only for a new bot and requires confirmation before permanent revocation', async () => {
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628123@s.whatsapp.net' };
    const messenger = makeSender();
    const connectedBot = { id: 'own-1', userAccountId: 'user-1', status: 'CONNECTED' as const };
    const pairingBot = { id: 'own-1', userAccountId: 'user-1', status: 'PAIRING' as const };
    const requestDualPairing = vi.fn().mockResolvedValue({ botId: 'own-1', expiresAt: new Date() });
    const findByUserAccountId = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(connectedBot)
      .mockResolvedValueOnce(pairingBot)
      .mockResolvedValueOnce(connectedBot)
      .mockResolvedValueOnce(connectedBot);
    const cancelPairing = vi.fn().mockResolvedValue(undefined);
    const revokeBot = vi.fn().mockResolvedValue(undefined);
    const getBotStatus = vi.fn().mockResolvedValue({
      recordStatus: 'CONNECTED',
      sessionStatus: 'CONNECTED',
      pairingStatus: 'COMPLETED',
    });
    const recoverBot = vi.fn().mockResolvedValue(undefined);

    const ownBotRuntime = {
      requestDualPairing,
      findByUserAccountId,
      cancelPairing,
      revokeBot,
      getBotStatus,
      recoverBot,
    } as unknown as OwnedBotRuntimeService;

    const service = new WhatsAppOnboardingService('+628999999999', messenger, makeUserRepo(sender), ownBotRuntime);

    const send = async (id: string, providerMessageId: string): Promise<void> => {
      await service.handle({
        botId: 'master-bot',
        providerMessageId,
        chatJid: sender.value,
        isGroup: false,
        sender,
        content: {
          interactiveResponseMessage: {
            nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id }) },
          },
        },
        receivedAt: new Date(),
      });
    };

    await send('option:OWN_BOT', 'm-menu');
    expect(messenger.sendList).toHaveBeenCalledWith(
      sender.value,
      'OWN BOT — choose an action:',
      expect.objectContaining({
        buttonText: 'Choose Action',
        sections: [
          expect.objectContaining({
            rows: expect.arrayContaining([
              expect.objectContaining({ id: 'own-bot:qr' }),
              expect.objectContaining({ id: 'own-bot:pairing-code' }),
            ]),
          }),
        ],
      }),
    );

    await send('own-bot:status', 'm-status');
    expect(getBotStatus).toHaveBeenCalledWith('user-1', 'own-1');

    await send('own-bot:qr', 'm-qr');
    expect(requestDualPairing).toHaveBeenCalledWith({ userAccountId: 'user-1', method: 'QR_CODE' });

    await send('own-bot:cancel', 'm-cancel');
    expect(cancelPairing).toHaveBeenCalledWith('user-1', 'own-1');

    await send('own-bot:recovery', 'm-recovery');
    expect(recoverBot).toHaveBeenCalledWith('user-1', 'own-1');

    await send('own-bot:revoke', 'm-revoke');
    expect(messenger.sendList).toHaveBeenLastCalledWith(
      sender.value,
      expect.stringContaining('REVOKED is permanent'),
      expect.objectContaining({
        sections: [
          expect.objectContaining({
            rows: expect.arrayContaining([
              expect.objectContaining({ id: 'own-bot:revoke:confirm' }),
              expect.objectContaining({ id: 'own-bot:revoke:cancel' }),
            ]),
          }),
        ],
      }),
    );

    await send('own-bot:revoke:confirm', 'm-revoke-confirm');
    expect(revokeBot).toHaveBeenCalledWith('user-1', 'own-1');
  });
});
