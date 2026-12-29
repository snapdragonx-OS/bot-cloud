import { describe, expect, it, vi } from 'vitest';
import type { BotOutboundSender, ProviderIdentity } from '@bot-cloud/contracts';
import type { UserAccountRecord } from '@bot-cloud/database';

import { WhatsAppOnboardingService, type OnboardingUserAccountRepository } from './onboarding.service.js';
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
  it('routes option:OWN_BOT through QR_CODE, PAIRING_CODE, cancel, and disconnect', async () => {
    const sender: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628123@s.whatsapp.net' };
    const messenger = makeSender();
    const requestDualPairing = vi.fn().mockResolvedValue({ botId: 'own-1', expiresAt: new Date() });
    const findByUserAccountId = vi.fn().mockResolvedValue({ id: 'own-1', userAccountId: 'user-1' });
    const cancelPairing = vi.fn().mockResolvedValue(undefined);
    const disconnectBot = vi.fn().mockResolvedValue(undefined);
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
      disconnectBot,
      getBotStatus,
      recoverBot,
    } as unknown as OwnedBotRuntimeService;

    const service = new WhatsAppOnboardingService('+628999999999', messenger, makeUserRepo(sender), ownBotRuntime);

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'm1',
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
    expect(messenger.sendList).toHaveBeenCalledWith(
      sender.value,
      'OWN BOT — pilih tindakan:',
      expect.objectContaining({ buttonText: 'Choose Action' }),
    );

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'm-status',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'own-bot:status' }) },
        },
      },
      receivedAt: new Date(),
    });
    expect(getBotStatus).toHaveBeenCalledWith('user-1', 'own-1');

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'm2',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: { nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'own-bot:qr' }) } },
      },
      receivedAt: new Date(),
    });
    expect(requestDualPairing).toHaveBeenCalledWith({
      userAccountId: 'user-1',
      method: 'QR_CODE',
    });

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'm4',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'own-bot:cancel' }) },
        },
      },
      receivedAt: new Date(),
    });
    expect(cancelPairing).toHaveBeenCalledWith('user-1', 'own-1');

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'm5',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'own-bot:disconnect' }) },
        },
      },
      receivedAt: new Date(),
    });
    expect(disconnectBot).toHaveBeenCalledWith('user-1', 'own-1');

    await service.handle({
      botId: 'master-bot',
      providerMessageId: 'm-recovery',
      chatJid: sender.value,
      isGroup: false,
      sender,
      content: {
        interactiveResponseMessage: {
          nativeFlowResponseMessage: { paramsJson: JSON.stringify({ id: 'own-bot:recovery' }) },
        },
      },
      receivedAt: new Date(),
    });
    expect(recoverBot).toHaveBeenCalledWith('user-1', 'own-1');
  });
});
