import { describe, expect, it, vi } from 'vitest';
import { extractWhatsAppInviteCode, GroupJoinService, type GroupInviteClient } from './group-join.service.js';

function createMockClient(botId: string, overrides: Partial<GroupInviteClient> = {}): GroupInviteClient {
  return {
    botId,
    isConnected: () => true,
    getGroupInviteInfo: vi.fn().mockResolvedValue({ id: '120363000000000000@g.us', joinApprovalMode: false }),
    acceptGroupInvite: vi.fn().mockResolvedValue('120363000000000000@g.us'),
    ...overrides,
  };
}

describe('GroupJoinService', () => {
  it('validates and extracts WhatsApp group invite codes', () => {
    expect(extractWhatsAppInviteCode('https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv')).toBe(
      'AbCdEfGhIjKlMnOpQrStUv',
    );
    expect(extractWhatsAppInviteCode('https://evil.example.com/AbCdEfGhIjKlMnOpQrStUv')).toBeUndefined();
    expect(extractWhatsAppInviteCode('not a url')).toBeUndefined();
    expect(extractWhatsAppInviteCode('https://chat.whatsapp.com/short')).toBeUndefined();
  });

  it('handles BOT GRUP join, expired, revoked, invalid, already member, pending approval, and disconnected states', async () => {
    const service = new GroupJoinService();
    const masterClient = createMockClient('master-bot');

    const ok = await service.joinGroup({
      userId: 'u-1',
      botIdentity: 'master-bot',
      targetSessionId: 'master-bot',
      chatId: 'u-1@s.whatsapp.net',
      messageId: 'm-1',
      rawInviteLink: 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv',
      receivedAt: new Date(),
      client: masterClient,
    });
    expect(ok.status).toBe('JOINED');
    expect(ok.message).toBe('Bot berhasil bergabung');

    const invalid = await service.joinGroup({
      userId: 'u-1',
      botIdentity: 'master-bot',
      targetSessionId: 'master-bot',
      chatId: 'u-1@s.whatsapp.net',
      messageId: 'm-2',
      rawInviteLink: 'https://example.com/invalid',
      receivedAt: new Date(),
      client: masterClient,
    });
    expect(invalid.status).toBe('INVALID_LINK');

    const expired = await service.joinGroup({
      userId: 'u-1',
      botIdentity: 'master-bot',
      targetSessionId: 'master-bot',
      chatId: 'u-1@s.whatsapp.net',
      messageId: 'm-3',
      rawInviteLink: 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv',
      receivedAt: new Date(),
      client: createMockClient('master-bot', {
        getGroupInviteInfo: vi.fn().mockRejectedValue(Object.assign(new Error('not-found'), { statusCode: 404 })),
      }),
    });
    expect(expired.status).toBe('EXPIRED_LINK');

    const revoked = await service.joinGroup({
      userId: 'u-1',
      botIdentity: 'master-bot',
      targetSessionId: 'master-bot',
      chatId: 'u-1@s.whatsapp.net',
      messageId: 'm-4',
      rawInviteLink: 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv',
      receivedAt: new Date(),
      client: createMockClient('master-bot', {
        getGroupInviteInfo: vi.fn().mockRejectedValue(Object.assign(new Error('gone'), { statusCode: 410 })),
      }),
    });
    expect(revoked.status).toBe('REVOKED_LINK');

    const already = await service.joinGroup({
      userId: 'u-2',
      botIdentity: 'master-bot',
      targetSessionId: 'master-bot',
      chatId: 'u-2@s.whatsapp.net',
      messageId: 'm-5',
      rawInviteLink: 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv',
      receivedAt: new Date(),
      client: createMockClient('master-bot', {
        acceptGroupInvite: vi.fn().mockRejectedValue(Object.assign(new Error('conflict'), { statusCode: 409 })),
      }),
    });
    expect(already.status).toBe('ALREADY_MEMBER');

    const pending = await service.joinGroup({
      userId: 'u-2',
      botIdentity: 'master-bot',
      targetSessionId: 'master-bot',
      chatId: 'u-2@s.whatsapp.net',
      messageId: 'm-6',
      rawInviteLink: 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv',
      receivedAt: new Date(),
      client: createMockClient('master-bot', {
        getGroupInviteInfo: vi.fn().mockResolvedValue({ id: '120363000000000000@g.us', joinApprovalMode: true }),
        acceptGroupInvite: vi.fn().mockResolvedValue(undefined),
      }),
    });
    expect(pending.status).toBe('PENDING_APPROVAL');

    const disconnected = await service.joinGroup({
      userId: 'u-2',
      botIdentity: 'master-bot',
      targetSessionId: 'master-bot',
      chatId: 'u-2@s.whatsapp.net',
      messageId: 'm-7',
      rawInviteLink: 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv',
      receivedAt: new Date(),
      client: createMockClient('master-bot', { isConnected: () => false }),
    });
    expect(disconnected.status).toBe('DISCONNECTED');
  });

  it('isolates concurrent JOIN requests across users and OWN BOTs without touching Master Bot session', async () => {
    const service = new GroupJoinService();
    const masterClient = createMockClient('master-bot');
    const ownBotAClient = createMockClient('own-bot-a', {
      acceptGroupInvite: vi.fn(async (code) => {
        await new Promise((r) => setTimeout(r, 15));
        return `group-for-${code}@g.us`;
      }),
    });
    const ownBotBClient = createMockClient('own-bot-b', {
      acceptGroupInvite: vi.fn(async (code) => {
        await new Promise((r) => setTimeout(r, 5));
        return `group-for-${code}@g.us`;
      }),
    });

    const [resA, resB] = await Promise.all([
      service.joinGroup({
        userId: 'user-a',
        botIdentity: 'own-bot',
        ownBotId: 'own-bot-a',
        targetSessionId: 'own-bot-a',
        chatId: 'user-a@s.whatsapp.net',
        messageId: 'm-a',
        rawInviteLink: 'https://chat.whatsapp.com/InviteCodeForBotA123',
        receivedAt: new Date(),
        client: ownBotAClient,
      }),
      service.joinGroup({
        userId: 'user-b',
        botIdentity: 'own-bot',
        ownBotId: 'own-bot-b',
        targetSessionId: 'own-bot-b',
        chatId: 'user-b@s.whatsapp.net',
        messageId: 'm-b',
        rawInviteLink: 'https://chat.whatsapp.com/InviteCodeForBotB456',
        receivedAt: new Date(),
        client: ownBotBClient,
      }),
    ]);

    expect(resA.status).toBe('JOINED');
    expect(resA.groupJid).toBe('group-for-InviteCodeForBotA123@g.us');
    expect(resB.status).toBe('JOINED');
    expect(resB.groupJid).toBe('group-for-InviteCodeForBotB456@g.us');
    expect(resA.requestId).not.toBe(resB.requestId);
    expect(masterClient.acceptGroupInvite).not.toHaveBeenCalled();
    expect(ownBotAClient.acceptGroupInvite).toHaveBeenCalledWith('InviteCodeForBotA123');
    expect(ownBotBClient.acceptGroupInvite).toHaveBeenCalledWith('InviteCodeForBotB456');
  });
  it('keeps the per-bot lock after caller timeout until the underlying join settles', async () => {
    let resolveInviteInfo!: (value: { id: string; joinApprovalMode: boolean }) => void;
    const pendingInviteInfo = new Promise<{ id: string; joinApprovalMode: boolean }>((resolve) => {
      resolveInviteInfo = resolve;
    });
    const client = createMockClient('master-bot', {
      getGroupInviteInfo: vi.fn(() => pendingInviteInfo),
    });
    const service = new GroupJoinService(10);
    const input = {
      userId: 'timeout-user',
      botIdentity: 'master-bot' as const,
      targetSessionId: 'master-bot',
      chatId: 'timeout-user@s.whatsapp.net',
      messageId: 'timeout-1',
      rawInviteLink: 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv',
      receivedAt: new Date(),
      client,
    };

    const first = service.joinGroup(input);
    await new Promise((resolve) => setTimeout(resolve, 20));
    await expect(first).resolves.toMatchObject({ status: 'TIMEOUT' });

    const second = await service.joinGroup({ ...input, userId: 'second-user', messageId: 'timeout-2' });
    expect(second.status).toBe('FAILED');
    expect(client.getGroupInviteInfo).toHaveBeenCalledTimes(1);

    resolveInviteInfo({ id: '120363000000000000@g.us', joinApprovalMode: false });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const third = await service.joinGroup({ ...input, userId: 'third-user', messageId: 'timeout-3' });
    expect(third.status).toBe('JOINED');
    expect(client.getGroupInviteInfo).toHaveBeenCalledTimes(2);
  });

  it('clears the timeout timer when the join completes before the deadline', async () => {
    vi.useFakeTimers();
    try {
      const service = new GroupJoinService(30_000);
      const result = await service.joinGroup({
        userId: 'fast-user',
        botIdentity: 'master-bot',
        targetSessionId: 'master-bot',
        chatId: 'fast-user@s.whatsapp.net',
        messageId: 'fast-1',
        rawInviteLink: 'https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv',
        receivedAt: new Date(),
        client: createMockClient('master-bot'),
      });
      expect(result.status).toBe('JOINED');
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

});
