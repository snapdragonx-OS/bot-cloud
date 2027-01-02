import { describe, expect, it, vi } from 'vitest';
import type { BotOutboundSender, GroupAdministration, GroupMetadataProvider } from '@bot-cloud/contracts';
import { GroupAuthorizationService, type BotExecutionContext } from '@bot-cloud/server-core';

import { GroupCommandRegistry } from './commands/group-command.registry.js';
import { OnboardingGroupService, resolveGroupTargetParticipant } from './group.service.js';

function createMocks() {
  const messenger = {
    sendText: vi.fn(async () => {}),
    sendButtons: vi.fn(async () => {}),
    sendList: vi.fn(async () => {}),
    sendImage: vi.fn(async () => {}),
    sendDocument: vi.fn(async () => {}),
  } as unknown as BotOutboundSender;

  const administration: GroupAdministration = {
    setGroupMessagingMode: vi.fn(async () => {}),
    leaveGroup: vi.fn(async () => {}),
    getGroupInfo: vi.fn(async (groupJid) => ({
      groupJid,
      subject: 'Bot Cloud Group',
      description: 'Official group',
      memberCount: 42,
      adminCount: 2,
    })),
    setGroupSubject: vi.fn(async () => {}),
    setGroupDescription: vi.fn(async () => {}),
    promoteParticipant: vi.fn(async () => {}),
    demoteParticipant: vi.fn(async () => {}),
    removeParticipant: vi.fn(async () => {}),
    deleteGroupMessage: vi.fn(async () => {}),
    sendGroupMentionMessage: vi.fn(async () => {}),
  };

  const metadataProvider: GroupMetadataProvider = {
    getGroupParticipants: vi.fn(async () => [
      { identity: { provider: 'whatsapp', kind: 'jid', value: 'admin@s.whatsapp.net' }, isAdmin: true },
      { identity: { provider: 'whatsapp', kind: 'jid', value: 'member@s.whatsapp.net' }, isAdmin: false },
    ]),
  };

  const auth = new GroupAuthorizationService(metadataProvider);
  const service = new OnboardingGroupService(messenger, auth, administration, metadataProvider);
  return { messenger, administration, metadataProvider, service };
}

function createContext(overrides: Partial<BotExecutionContext> = {}): BotExecutionContext {
  return {
    botId: 'bot-1',
    botKind: 'MASTER',
    accountId: 'acc-1',
    role: 'USER',
    isGroup: true,
    chatJid: '12345@g.us',
    participantIdentity: { provider: 'whatsapp', kind: 'jid', value: 'admin@s.whatsapp.net' },
    correlationId: 'corr-1',
    ...overrides,
  } as BotExecutionContext;
}

describe('Group commands & moderation', () => {
  const registry = new GroupCommandRegistry();

  it('allows .bot leave only for platform Owner, rejecting group admins', async () => {
    const { service, administration } = createMocks();
    const cmd = registry.resolve('.bot leave')!;

    await expect(service.handleCommand(createContext({ isPlatformOwner: false }), cmd)).rejects.toThrow(
      'platform Owner',
    );
    expect(administration.leaveGroup).not.toHaveBeenCalled();

    await expect(service.handleCommand(createContext({ isPlatformOwner: true }), cmd)).resolves.toBe(
      '👋 Left the group.',
    );
    expect(administration.leaveGroup).toHaveBeenCalledWith('12345@g.us');
  });

  it('rejects non-admin for admin-only commands and non-group messages', async () => {
    const { service, administration } = createMocks();
    const cmd = registry.resolve('.gc close')!;

    await expect(
      service.handleCommand(
        createContext({ participantIdentity: { provider: 'whatsapp', kind: 'jid', value: 'member@s.whatsapp.net' } }),
        cmd,
      ),
    ).rejects.toThrow('group administrators');

    const nonGroup = await service.handleCommand(
      createContext({ isGroup: false, chatJid: 'user@s.whatsapp.net' }),
      cmd,
    );
    expect(nonGroup).toBeUndefined();
    expect(administration.setGroupMessagingMode).not.toHaveBeenCalled();
  });

  it('resolves direct mention and reply targets, and rejects conflicts/missing/self targets', () => {
    expect(resolveGroupTargetParticipant({ mentionedJids: ['u1@s.whatsapp.net'] })).toEqual({
      ok: true,
      targetJid: 'u1@s.whatsapp.net',
    });
    expect(resolveGroupTargetParticipant({ quotedParticipantJid: 'u2@s.whatsapp.net' })).toEqual({
      ok: true,
      targetJid: 'u2@s.whatsapp.net',
    });
    expect(
      resolveGroupTargetParticipant({
        mentionedJids: ['u1@s.whatsapp.net'],
        quotedParticipantJid: 'u2@s.whatsapp.net',
      }).ok,
    ).toBe(false);
    expect(resolveGroupTargetParticipant({}).ok).toBe(false);
    expect(
      resolveGroupTargetParticipant({
        mentionedJids: ['bot@s.whatsapp.net'],
        botJids: ['bot@s.whatsapp.net'],
      }).ok,
    ).toBe(false);
  });

  it('executes promote, demote, kick, and ban with independent delete/remove reporting', async () => {
    const { service, administration } = createMocks();
    const ctx = createContext();

    await expect(
      service.handleCommand(ctx, registry.resolve('.promote')!, { mentionedJids: ['member@s.whatsapp.net'] }),
    ).resolves.toBe('⭐ Berhasil menjadikan anggota yang dipilih sebagai admin.');
    expect(administration.promoteParticipant).toHaveBeenCalledWith('12345@g.us', 'member@s.whatsapp.net');

    await expect(
      service.handleCommand(ctx, registry.resolve('.demote')!, { quotedParticipantJid: 'member@s.whatsapp.net' }),
    ).resolves.toBe('👤 Berhasil mencabut status admin anggota yang dipilih.');
    expect(administration.demoteParticipant).toHaveBeenCalledWith('12345@g.us', 'member@s.whatsapp.net');

    await expect(
      service.handleCommand(ctx, registry.resolve('.kick')!, { mentionedJids: ['member@s.whatsapp.net'] }),
    ).resolves.toBe('❌ Berhasil mengeluarkan anggota yang dipilih dari grup.');
    expect(administration.removeParticipant).toHaveBeenCalledWith('12345@g.us', 'member@s.whatsapp.net');

    vi.mocked(administration.deleteGroupMessage!).mockRejectedValueOnce(new Error('not allowed'));
    const banResult = await service.handleCommand(ctx, registry.resolve('.ban')!, {
      quotedParticipantJid: 'member@s.whatsapp.net',
      quotedMessageKey: { remoteJid: '12345@g.us', id: 'msg-1', participant: 'member@s.whatsapp.net' },
    });
    expect(banResult).toContain('message deletion failed (not allowed)');
    expect(banResult).toContain('participant removed');
  });

  it('handles .gc info, set name, set desc, setrules, admins, count, and .h placeholder', async () => {
    const { service, administration } = createMocks();
    const ctx = createContext();

    await service.handleCommand(ctx, registry.resolve('.gc set name New Name')!);
    expect(administration.setGroupSubject).toHaveBeenCalledWith('12345@g.us', 'New Name');

    await service.handleCommand(ctx, registry.resolve('.gc set desc New Desc')!);
    expect(administration.setGroupDescription).toHaveBeenCalledWith('12345@g.us', 'New Desc');

    await service.handleCommand(ctx, registry.resolve('.gc setrules No spam')!);
    const info = await service.handleCommand(ctx, registry.resolve('.gc info')!);
    expect(info).toContain('Rules: No spam');

    const admins = await service.handleCommand(ctx, registry.resolve('.gc admins')!);
    expect(admins).toBe('🛡️ Ditemukan 1 admin di grup.');
    expect(admins).not.toContain('@s.whatsapp.net');
    expect(admins).not.toContain('@lid');

    const count = await service.handleCommand(ctx, registry.resolve('.gc count')!);
    expect(count).toBe('🔢 This group has 2 members.');
  });

  it('executes .h hide-tag with direct text, reply copy, deduplication, and error handling', async () => {
    const { service, administration, metadataProvider } = createMocks();
    const ctx = createContext();

    // 1. Direct text
    await service.handleCommand(ctx, registry.resolve('.h Pengumuman penting!')!);
    expect(administration.sendGroupMentionMessage).toHaveBeenCalledWith('12345@g.us', 'Pengumuman penting!', [
      'admin@s.whatsapp.net',
      'member@s.whatsapp.net',
    ]);

    // 2. Reply text/caption copy
    await service.handleCommand(ctx, registry.resolve('.h')!, { quotedText: 'Caption dari pesan reply' });
    expect(administration.sendGroupMentionMessage).toHaveBeenLastCalledWith('12345@g.us', 'Caption dari pesan reply', [
      'admin@s.whatsapp.net',
      'member@s.whatsapp.net',
    ]);

    // 3. Empty input without reply -> usage error, no send
    vi.mocked(administration.sendGroupMentionMessage!).mockClear();
    const emptyRes = await service.handleCommand(ctx, registry.resolve('.h')!);
    expect(emptyRes).toContain('Usage: .h');
    expect(administration.sendGroupMentionMessage).not.toHaveBeenCalled();

    // 4. Deduplicates JIDs and ignores invalid JIDs
    vi.mocked(metadataProvider.getGroupParticipants).mockResolvedValue([
      { identity: { provider: 'whatsapp', kind: 'jid', value: 'admin@s.whatsapp.net' }, isAdmin: true },
      { identity: { provider: 'whatsapp', kind: 'jid', value: 'admin@s.whatsapp.net' }, isAdmin: true },
      { identity: { provider: 'whatsapp', kind: 'jid', value: 'invalid-jid' }, isAdmin: false },
      { identity: { provider: 'whatsapp', kind: 'lid', value: '12345@lid' }, isAdmin: false },
    ]);
    await service.handleCommand(ctx, registry.resolve('.h Test dedup')!);
    expect(administration.sendGroupMentionMessage).toHaveBeenLastCalledWith('12345@g.us', 'Test dedup', [
      'admin@s.whatsapp.net',
      '12345@lid',
    ]);

    // 5. Empty participants -> authorization fails safely
    vi.mocked(metadataProvider.getGroupParticipants).mockResolvedValue([]);
    await expect(service.handleCommand(ctx, registry.resolve('.h Test empty')!)).rejects.toThrow();

    // 6. Provider failure -> propagates error
    vi.mocked(metadataProvider.getGroupParticipants).mockResolvedValue([
      { identity: { provider: 'whatsapp', kind: 'jid', value: 'admin@s.whatsapp.net' }, isAdmin: true },
    ]);
    vi.mocked(administration.sendGroupMentionMessage!).mockRejectedValueOnce(new Error('provider rejected'));
    await expect(service.handleCommand(ctx, registry.resolve('.h Test fail')!)).rejects.toThrow('provider rejected');
  });

  it('enforces .antilink and .antisticker toggles on inbound messages and ignores unknown commands', async () => {
    const { service, administration } = createMocks();
    const ctx = createContext();
    const key = { remoteJid: '12345@g.us', id: 'm-1', participant: 'member@s.whatsapp.net' };

    expect(registry.resolve('.unknowncmd')).toBeUndefined();

    await service.handleCommand(ctx, registry.resolve('.antilink on')!);
    const linkRes = await service.enforceInboundModeration({
      botId: 'bot-1',
      groupJid: '12345@g.us',
      senderJid: 'member@s.whatsapp.net',
      text: 'check https://example.com',
      messageKey: key,
    });
    expect(linkRes).toEqual({ deleted: true, reason: 'antilink' });
    expect(administration.deleteGroupMessage).toHaveBeenCalledWith('12345@g.us', key);

    await service.handleCommand(ctx, registry.resolve('.antilink off')!);
    const linkOffRes = await service.enforceInboundModeration({
      botId: 'bot-1',
      groupJid: '12345@g.us',
      senderJid: 'member@s.whatsapp.net',
      text: 'check https://example.com',
      messageKey: key,
    });
    expect(linkOffRes).toEqual({ deleted: false });

    await service.handleCommand(ctx, registry.resolve('.antisticker on')!);
    const stickerRes = await service.enforceInboundModeration({
      botId: 'bot-1',
      groupJid: '12345@g.us',
      senderJid: 'member@s.whatsapp.net',
      hasSticker: true,
      messageKey: key,
    });
    expect(stickerRes).toEqual({ deleted: true, reason: 'antisticker' });
  });
});
