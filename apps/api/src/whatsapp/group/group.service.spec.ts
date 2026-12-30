import { describe, expect, it, vi } from 'vitest';
import type {
  BotOutboundSender,
  GroupAdministration,
  GroupMetadataProvider,
  ProviderIdentity,
} from '@bot-cloud/contracts';
import { createBotExecutionContext, GroupAuthorizationService } from '@bot-cloud/server-core';

import { OnboardingGroupService } from './group.service.js';

const admin: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '628111111111@s.whatsapp.net' };
const member: ProviderIdentity = { provider: 'baileys', kind: 'lid', value: '123456@lid' };

function makeContext(sender: ProviderIdentity) {
  const outboundSender: BotOutboundSender = {
    botId: 'owned-bot-1',
    sendText: vi.fn().mockResolvedValue(undefined),
    sendButtons: vi.fn().mockResolvedValue(undefined),
    sendList: vi.fn().mockResolvedValue(undefined),
    sendImage: vi.fn().mockResolvedValue(undefined),
    sendDocument: vi.fn().mockResolvedValue(undefined),
  };
  return createBotExecutionContext({
    botId: 'owned-bot-1',
    botKind: 'OWN_BOT',
    chatJid: '120363000@g.us',
    isGroup: true,
    sender,
    participantIdentity: sender,
    outboundSender,
  });
}

describe('OnboardingGroupService silent response contract', () => {
  const command = {
    command: '.gc close',
    accessPolicy: 'ADMIN_ONLY' as const,
    action: { type: 'SET_MESSAGING_MODE' as const, mode: 'CLOSED' as const },
  };

  function makeService() {
    const metadata: GroupMetadataProvider = {
      getGroupParticipants: async () => [
        { identity: admin, isAdmin: true },
        { identity: member, isAdmin: false },
      ],
    };
    const setGroupMessagingMode = vi.fn().mockResolvedValue(undefined);
    const messenger: BotOutboundSender = {
      botId: 'owned-bot-1',
      sendText: vi.fn().mockResolvedValue(undefined),
      sendButtons: vi.fn().mockResolvedValue(undefined),
      sendList: vi.fn().mockResolvedValue(undefined),
      sendImage: vi.fn().mockResolvedValue(undefined),
      sendDocument: vi.fn().mockResolvedValue(undefined),
    };
    const administration: GroupAdministration = { setGroupMessagingMode };
    return {
      service: new OnboardingGroupService(messenger, new GroupAuthorizationService(metadata), administration),
      messenger,
      setGroupMessagingMode,
    };
  }

  it('executes an authorized command without sending a group success reply', async () => {
    const { service, messenger, setGroupMessagingMode } = makeService();
    await service.handleCommand(makeContext(admin), command);
    expect(setGroupMessagingMode).toHaveBeenCalledWith('120363000@g.us', 'CLOSED');
    expect(messenger.sendText).not.toHaveBeenCalled();
  });

  it('surfaces an authorization denial to internal diagnostics without replying to the group', async () => {
    const { service, messenger, setGroupMessagingMode } = makeService();
    await expect(service.handleCommand(makeContext(member), command)).rejects.toThrow(
      'This feature is restricted to WhatsApp group administrators.',
    );
    expect(setGroupMessagingMode).not.toHaveBeenCalled();
    expect(messenger.sendText).not.toHaveBeenCalled();
  });

  it('propagates operational errors for internal diagnostics without replying to the group', async () => {
    const { service, messenger, setGroupMessagingMode } = makeService();
    setGroupMessagingMode.mockRejectedValueOnce(new Error('WhatsApp API unavailable'));
    await expect(service.handleCommand(makeContext(admin), command)).rejects.toThrow('WhatsApp API unavailable');
    expect(messenger.sendText).not.toHaveBeenCalled();
  });

  it('propagates group metadata outages for internal diagnostics without replying to the group', async () => {
    const metadata: GroupMetadataProvider = {
      getGroupParticipants: async () => {
        throw new Error('WhatsApp group metadata request failed');
      },
    };
    const messenger: BotOutboundSender = {
      botId: 'owned-bot-1',
      sendText: vi.fn().mockResolvedValue(undefined),
      sendButtons: vi.fn().mockResolvedValue(undefined),
      sendList: vi.fn().mockResolvedValue(undefined),
      sendImage: vi.fn().mockResolvedValue(undefined),
      sendDocument: vi.fn().mockResolvedValue(undefined),
    };
    const administration: GroupAdministration = {
      setGroupMessagingMode: vi.fn().mockResolvedValue(undefined),
    };
    const service = new OnboardingGroupService(messenger, new GroupAuthorizationService(metadata), administration);

    await expect(service.handleCommand(makeContext(admin), command)).rejects.toThrow('Group metadata is unavailable.');
    expect(messenger.sendText).not.toHaveBeenCalled();
  });
});
