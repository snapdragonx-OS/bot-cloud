import { describe, expect, it, vi } from 'vitest';
import {
  detectMasterBotGroupMention,
  fetchSafeLinkSummary,
  isPrivateOrReservedHostname,
  MasterBotAiService,
  MAX_LINK_BYTES,
} from './master-bot-ai.service.js';

describe('MasterBotAiService', () => {
  it('enforces strict WhatsApp JID mention in groups and rejects literal @bot text', () => {
    expect(
      detectMasterBotGroupMention({ conversation: '@bot udah ngopi belum?' }, '@bot udah ngopi belum?', [
        '628111111111',
      ]).mentioned,
    ).toBe(false);

    const byJid = detectMasterBotGroupMention(
      {
        extendedTextMessage: {
          text: '@628111111111 jelaskan ini',
          contextInfo: { mentionedJid: ['628111111111@s.whatsapp.net'] },
        },
      },
      '@628111111111 jelaskan ini',
      ['628111111111'],
    );
    expect(byJid.mentioned).toBe(true);
    expect(byJid.mentionedByJid).toBe(true);
    expect(byJid.cleanedText).toBe('jelaskan ini');
  });

  it('processes Private Chat messages without requiring mention metadata', async () => {
    const runMasterChat = vi.fn().mockResolvedValue('Udah dong! 😂');
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat });

    const reply = await service.handleMention({
      botId: 'master-bot',
      chatId: '628222222222@s.whatsapp.net',
      chatType: 'private',
      messageId: 'm-priv-1',
      senderId: '628222222222@s.whatsapp.net',
      receivedAt: new Date(),
      text: 'udah ngopi belum?',
      mentionMetadata: { mentionedByJid: false },
    });

    expect(reply).toBe('Udah dong! 😂');
    expect(runMasterChat).toHaveBeenCalledTimes(1);
    expect(service.activeRequestCount).toBe(0);
  });

  it('denies AI access for OWN BOTs', async () => {
    const runMasterChat = vi.fn().mockResolvedValue('ok');
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat });

    await expect(
      service.handleMention({
        botId: 'own-bot-123',
        chatId: '120363000000000000@g.us',
        chatType: 'group',
        messageId: 'm-1',
        senderId: '628222222222@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'halo',
        mentionMetadata: { mentionedByJid: true },
      }),
    ).rejects.toThrow('AI capability is restricted to Master Bot.');
    expect(runMasterChat).not.toHaveBeenCalled();
  });

  it('aborts in-flight provider requests on timeout via AbortSignal and cleans up RAM context', async () => {
    let observedAbort = false;
    const runMasterChat = vi.fn(
      (_input: string, _correlationId: string, _images?: unknown, signal?: AbortSignal) =>
        new Promise<string>((_resolve, reject) => {
          signal?.addEventListener('abort', () => {
            observedAbort = true;
            reject(signal.reason ?? new Error('aborted'));
          });
        }),
    );
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat }, { requestTimeoutMs: 25 });

    await expect(
      service.handleMention({
        botId: 'master-bot',
        chatId: '628222222222@s.whatsapp.net',
        chatType: 'private',
        messageId: 'm-timeout',
        senderId: '628222222222@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'halo',
        mentionMetadata: { mentionedByJid: false },
      }),
    ).rejects.toThrow('AI request timed out.');

    expect(observedAbort).toBe(true);
    expect(service.activeRequestCount).toBe(0);
  });

  it('isolates concurrent requests across different groups and different users', async () => {
    const runMasterChat = vi.fn(async (input: string, correlationId: string) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return `${correlationId}:${input}`;
    });
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat });

    const [groupAUser1, groupAUser2, groupB] = await Promise.all([
      service.handleMention({
        botId: 'master-bot',
        chatId: 'group-a@g.us',
        chatType: 'group',
        messageId: 'm-a1',
        senderId: 'user-1@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'jelaskan foto ini',
        mentionMetadata: { mentionedByJid: true },
        downloadImage: async () => Buffer.from('img-a1'),
        imageMimeType: 'image/png',
      }),
      service.handleMention({
        botId: 'master-bot',
        chatId: 'group-a@g.us',
        chatType: 'group',
        messageId: 'm-a2',
        senderId: 'user-2@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'sudah makan belum?',
        mentionMetadata: { mentionedByJid: true },
      }),
      service.handleMention({
        botId: 'master-bot',
        chatId: 'group-b@g.us',
        chatType: 'group',
        messageId: 'm-b1',
        senderId: 'user-3@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'apa itu AI?',
        mentionMetadata: { mentionedByJid: true },
      }),
    ]);

    expect(groupAUser1).toContain('jelaskan foto ini');
    expect(groupAUser2).toContain('sudah makan belum?');
    expect(groupB).toContain('apa itu AI?');
    expect(runMasterChat).toHaveBeenCalledTimes(3);
    expect(service.activeRequestCount).toBe(0);
  });

  it('blocks private/SSRF IPs, DNS rebinding, redirects, and enforces 256 KB streaming limit', async () => {
    expect(isPrivateOrReservedHostname('localhost')).toBe(true);
    expect(isPrivateOrReservedHostname('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedHostname('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedHostname('::1')).toBe(true);
    expect(isPrivateOrReservedHostname('fc00::1')).toBe(true);
    expect(isPrivateOrReservedHostname('::ffff:127.0.0.1')).toBe(true);

    const dnsRebindResult = await fetchSafeLinkSummary('https://rebind.example.com/secret', {
      dnsLookup: async () => [{ address: '127.0.0.1', family: 4 }],
    });
    expect(dnsRebindResult).toContain('proteksi SSRF/DNS');

    const redirectFetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } }));
    const redirectResult = await fetchSafeLinkSummary('https://example.com/redir', {
      dnsLookup: async () => [{ address: '93.184.216.34', family: 4 }],
      fetchImpl: redirectFetch as unknown as typeof fetch,
    });
    expect(redirectResult).toContain('redirect tidak diizinkan');

    let cancelled = false;
    const oversizedStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_LINK_BYTES + 1));
      },
      cancel() {
        cancelled = true;
      },
    });
    const oversizedFetch = vi.fn().mockResolvedValue(
      new Response(oversizedStream, {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
    );
    const oversizedResult = await fetchSafeLinkSummary('https://example.com/huge', {
      dnsLookup: async () => [{ address: '93.184.216.34', family: 4 }],
      fetchImpl: oversizedFetch as unknown as typeof fetch,
    });
    expect(cancelled).toBe(true);
    expect(oversizedResult).toContain('melebihi batas ukuran maksimum');
  });
});
