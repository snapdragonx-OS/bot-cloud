import { describe, expect, it, vi } from 'vitest';
import type { BotOutboundSender, GroupMetadataProvider, ProviderIdentity } from '@bot-cloud/contracts';

import {
  createBotExecutionContext,
  GroupAuthorizationError,
  GroupAdministrationService,
  GroupAuthorizationService,
  GroupFeatureRegistry,
  type BotExecutionContext,
} from './index.js';

function makeSender(botId = 'master-bot'): BotOutboundSender {
  return {
    botId,
    sendText: vi.fn().mockResolvedValue(undefined),
    sendButtons: vi.fn().mockResolvedValue(undefined),
    sendImage: vi.fn().mockResolvedValue(undefined),
    sendDocument: vi.fn().mockResolvedValue(undefined),
  };
}

const adminId: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '62811@s.whatsapp.net' };
const memberId: ProviderIdentity = { provider: 'baileys', kind: 'lid', value: '998877@lid' };
const unknownId: ProviderIdentity = { provider: 'baileys', kind: 'jid', value: '00000@s.whatsapp.net' };

function makeGroupContext(sender: ProviderIdentity, overrides: Partial<BotExecutionContext> = {}): BotExecutionContext {
  return createBotExecutionContext({
    botId: 'master-bot',
    botKind: 'MASTER_BOT',
    chatJid: '120363000@g.us',
    isGroup: true,
    sender,
    participantIdentity: sender,
    outboundSender: makeSender('master-bot'),
    ...overrides,
  });
}

describe('Phase 3 GroupAuthorizationService & GroupFeatureRegistry', () => {
  const metadataProvider: GroupMetadataProvider = {
    getGroupParticipants: async () => [
      { identity: adminId, isAdmin: true },
      { identity: memberId, isAdmin: false },
    ],
  };

  it('enforces the complete ADMIN_ONLY vs ALL_MEMBERS authorization matrix', async () => {
    const authService = new GroupAuthorizationService(metadataProvider);
    const registry = new GroupFeatureRegistry();

    const adminSpy = vi.fn(async (_input: unknown, ctx) => `admin-ok:${ctx.role}`);
    const memberSpy = vi.fn(async (_input: unknown, ctx) => `member-ok:${ctx.role}`);

    registry.register({ name: 'group.config.update', accessPolicy: 'ADMIN_ONLY', execute: adminSpy });
    registry.register({ name: 'group.info.view', accessPolicy: 'ALL_MEMBERS', execute: memberSpy });

    // 1. ADMIN + ADMIN_ONLY = ALLOW
    await expect(registry.execute('group.config.update', {}, makeGroupContext(adminId), authService)).resolves.toBe(
      'admin-ok:ADMIN',
    );
    // 2. MEMBER + ADMIN_ONLY = DENY (feature never executed)
    await expect(registry.execute('group.config.update', {}, makeGroupContext(memberId), authService)).rejects.toThrow(
      GroupAuthorizationError,
    );
    expect(adminSpy).toHaveBeenCalledTimes(1);

    // 3. ADMIN + ALL_MEMBERS = ALLOW
    await expect(registry.execute('group.info.view', {}, makeGroupContext(adminId), authService)).resolves.toBe(
      'member-ok:ADMIN',
    );
    // 4. MEMBER + ALL_MEMBERS = ALLOW
    await expect(registry.execute('group.info.view', {}, makeGroupContext(memberId), authService)).resolves.toBe(
      'member-ok:MEMBER',
    );
    expect(memberSpy).toHaveBeenCalledTimes(2);
  });

  it('denies unknown roles, missing participantIdentity, invalid group context, and unavailable metadata', async () => {
    const authService = new GroupAuthorizationService(metadataProvider);
    const registry = new GroupFeatureRegistry();
    const spy = vi.fn();
    registry.register({ name: 'group.config.update', accessPolicy: 'ADMIN_ONLY', execute: spy });

    // 5. Unknown role + ADMIN_ONLY = DENY
    await expect(registry.execute('group.config.update', {}, makeGroupContext(unknownId), authService)).rejects.toThrow(
      GroupAuthorizationError,
    );

    // 6. Missing participantIdentity = DENY
    const missingParticipantCtx: BotExecutionContext = {
      botId: 'master-bot',
      botKind: 'MASTER_BOT',
      chatJid: '120363000@g.us',
      isGroup: true,
      sender: adminId,
      outboundSender: makeSender('master-bot'),
    };
    await expect(registry.execute('group.config.update', {}, missingParticipantCtx, authService)).rejects.toThrow(
      GroupAuthorizationError,
    );

    // 7. Invalid group context = DENY
    await expect(
      registry.execute(
        'group.config.update',
        {},
        makeGroupContext(adminId, { isGroup: false, chatJid: '62811@s.whatsapp.net' }),
        authService,
      ),
    ).rejects.toThrow(GroupAuthorizationError);

    // 8. Metadata-provider failure remains an operational error, not an authorization denial
    const failingAuthService = new GroupAuthorizationService({
      getGroupParticipants: async () => {
        throw new Error('WhatsApp socket disconnected');
      },
    });
    await expect(
      registry.execute('group.config.update', {}, makeGroupContext(adminId), failingAuthService),
    ).rejects.toThrow('Group metadata is unavailable.');

    expect(spy).not.toHaveBeenCalled();
  });
});

describe('GroupAdministrationService', () => {
  it('executes open/close only after admin authorization', async () => {
    const metadataProvider: GroupMetadataProvider = {
      getGroupParticipants: async () => [
        { identity: adminId, isAdmin: true },
        { identity: memberId, isAdmin: false },
      ],
    };
    const setGroupMessagingMode = vi.fn().mockResolvedValue(undefined);
    const service = new GroupAdministrationService(metadataProvider, { setGroupMessagingMode });

    await service.setMessagingMode(makeGroupContext(adminId), 'CLOSED');
    expect(setGroupMessagingMode).toHaveBeenCalledWith('120363000@g.us', 'CLOSED');

    await expect(service.setMessagingMode(makeGroupContext(memberId), 'OPEN')).rejects.toThrow(GroupAuthorizationError);
    expect(setGroupMessagingMode).toHaveBeenCalledTimes(1);
  });
});
