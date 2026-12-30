import { describe, expect, it, vi } from 'vitest';
import type {
  BotOutboundSender,
  GroupAdministration,
  GroupMetadataProvider,
  ProviderIdentity,
} from '@bot-cloud/contracts';
import { GroupAuthorizationService } from '@bot-cloud/server-core';

import { WhatsAppOnboardingService, type OnboardingUserAccountRepository } from './onboarding.service.js';

describe('WhatsAppOnboardingService Group Bot duplicate suppression', () => {
  it('does not execute the same group command twice within the active process', async () => {
    const admin: ProviderIdentity = {
      provider: 'baileys',
      kind: 'jid',
      value: '628111111111@s.whatsapp.net',
    };
    const messenger: BotOutboundSender = {
      botId: 'master-bot',
      sendText: vi.fn().mockResolvedValue(undefined),
      sendButtons: vi.fn().mockResolvedValue(undefined),
      sendList: vi.fn().mockResolvedValue(undefined),
      sendImage: vi.fn().mockResolvedValue(undefined),
      sendDocument: vi.fn().mockResolvedValue(undefined),
    };
    const userRepository: OnboardingUserAccountRepository = {
      findByIdentity: async () => undefined,
      createWithIdentity: async () => {
        throw new Error('Group command must not enroll a user.');
      },
      updateLocale: async () => undefined,
      markEnrolled: async () => undefined,
    };
    const metadata: GroupMetadataProvider = {
      getGroupParticipants: async () => [{ identity: admin, isAdmin: true }],
    };
    const setGroupMessagingMode = vi.fn().mockResolvedValue(undefined);
    const administration: GroupAdministration = { setGroupMessagingMode };
    const service = new WhatsAppOnboardingService(
      '+628999999999',
      messenger,
      userRepository,
      undefined,
      new GroupAuthorizationService(metadata),
      administration,
    );
    const message = {
      botId: 'master-bot',
      providerMessageId: 'group-command-1',
      chatJid: '120363000@g.us',
      isGroup: true,
      sender: admin,
      participantIdentity: admin,
      content: { conversation: '.gc close' },
      receivedAt: new Date(),
    };

    await service.handle(message);
    await service.handle(message);

    expect(setGroupMessagingMode).toHaveBeenCalledOnce();
    expect(setGroupMessagingMode).toHaveBeenCalledWith('120363000@g.us', 'CLOSED');
    expect(messenger.sendText).not.toHaveBeenCalled();
  });

  it('does not replay a group command after an operational failure', async () => {
    const admin: ProviderIdentity = {
      provider: 'baileys',
      kind: 'jid',
      value: '628111111111@s.whatsapp.net',
    };
    const messenger: BotOutboundSender = {
      botId: 'master-bot',
      sendText: vi.fn().mockResolvedValue(undefined),
      sendButtons: vi.fn().mockResolvedValue(undefined),
      sendList: vi.fn().mockResolvedValue(undefined),
      sendImage: vi.fn().mockResolvedValue(undefined),
      sendDocument: vi.fn().mockResolvedValue(undefined),
    };
    const userRepository: OnboardingUserAccountRepository = {
      findByIdentity: async () => undefined,
      createWithIdentity: async () => {
        throw new Error('Group command must not enroll a user.');
      },
      updateLocale: async () => undefined,
      markEnrolled: async () => undefined,
    };
    const metadata: GroupMetadataProvider = {
      getGroupParticipants: async () => [{ identity: admin, isAdmin: true }],
    };
    const setGroupMessagingMode = vi.fn().mockRejectedValue(new Error('WhatsApp group update failed'));
    const service = new WhatsAppOnboardingService(
      '+628999999999',
      messenger,
      userRepository,
      undefined,
      new GroupAuthorizationService(metadata),
      { setGroupMessagingMode },
    );
    const message = {
      botId: 'master-bot',
      providerMessageId: 'group-command-2',
      chatJid: '120363000@g.us',
      isGroup: true,
      sender: admin,
      participantIdentity: admin,
      content: { conversation: '.gc close' },
      receivedAt: new Date(),
    };

    await expect(service.handle(message)).rejects.toThrow('WhatsApp group update failed');
    await expect(service.handle(message)).resolves.toBeUndefined();
    expect(setGroupMessagingMode).toHaveBeenCalledOnce();
    expect(messenger.sendText).not.toHaveBeenCalled();
  });
});
