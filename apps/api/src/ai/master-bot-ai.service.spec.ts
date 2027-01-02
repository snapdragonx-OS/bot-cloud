import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import {
  detectMasterBotGroupMention,
  fetchSafeLinkSummary,
  isPrivateOrReservedHostname,
  MasterBotAiService,
  pinnedHttpGet,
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

  it('removes the LID token from visible mention text so internal WhatsApp IDs do not reach the AI prompt', () => {
    const detection = detectMasterBotGroupMention(
      {
        extendedTextMessage: {
          text: '@23545497301209 apah iyah?',
          contextInfo: { mentionedJid: ['23545497301209@lid'] },
        },
      },
      '@23545497301209 apah iyah?',
      ['+62 811-1111-1111'],
      ['+6281111111111@s.whatsapp.net'],
    );
    expect(detection.mentioned).toBe(true);
    expect(detection.cleanedText).toBe('apah iyah?');
  });

  it('matches a resolved LID mention when the configured phone number contains formatting characters', () => {
    const detection = detectMasterBotGroupMention(
      {
        extendedTextMessage: {
          text: '@6281111111111 halo',
          contextInfo: { mentionedJid: ['123456789012345@lid'] },
        },
      },
      '@6281111111111 halo',
      ['+62 811-1111-1111'],
      ['+6281111111111@s.whatsapp.net'],
    );

    expect(detection.mentioned).toBe(true);
    expect(detection.cleanedText).toBe('halo');
  });

  it('recognizes authentic Master Bot mentions on video messages and forwards the visual payload', async () => {
    const detection = detectMasterBotGroupMention(
      {
        videoMessage: {
          caption: '@628111111111 apa yang terlihat di video ini?',
          contextInfo: { mentionedJid: ['628111111111@s.whatsapp.net'] },
        },
      },
      '@628111111111 apa yang terlihat di video ini?',
      ['628111111111'],
    );
    expect(detection.mentioned).toBe(true);
    expect(detection.cleanedText).toBe('apa yang terlihat di video ini?');

    const runMasterChat = vi.fn().mockResolvedValue('Seseorang sedang berjalan.');
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat });
    const video = Buffer.from('temporary-video-bytes');

    await expect(
      service.handleMention({
        botId: 'master-bot',
        accountId: 'account-1',
        actorRole: 'USER',
        chatId: 'group-a@g.us',
        chatType: 'group',
        messageId: 'm-video-1',
        senderId: 'user-1@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'apa yang terlihat di video ini?',
        mentionMetadata: { mentionedByJid: true },
        downloadVideo: async () => video,
        videoMimeType: 'video/mp4',
      }),
    ).resolves.toBe('Seseorang sedang berjalan.');

    expect(runMasterChat).toHaveBeenCalledOnce();
    expect(runMasterChat.mock.calls[0]?.[0]).toBe('apa yang terlihat di video ini?');
    expect(runMasterChat.mock.calls[0]?.[6]).toEqual([{ data: video, mimeType: 'video/mp4' }]);
    expect(service.activeRequestCount).toBe(0);
  });

  it('recognizes authentic Master Bot mentions on PDF documents and forwards the transient PDF', async () => {
    const bytes = Buffer.from(
      'JVBERi0xLjMKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSCj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9CYXNlRm9udCAvSGVsdmV0aWNhIC9FbmNvZGluZyAvV2luQW5zaUVuY29kaW5nIC9OYW1lIC9GMSAvU3VidHlwZSAvVHlwZTEgL1R5cGUgL0ZvbnQKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL0NvbnRlbnRzIDcgMCBSIC9NZWRpYUJveCBbIDAgMCAxMDAgMTAwIF0gL1BhcmVudCA2IDAgUiAvUmVzb3VyY2VzIDw8Ci9Gb250IDEgMCBSIC9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+IC9Sb3RhdGUgMCAvVHJhbnMgPDwKCj4+IAogIC9UeXBlIC9QYWdlCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9QYWdlTW9kZSAvVXNlTm9uZSAvUGFnZXMgNiAwIFIgL1R5cGUgL0NhdGFsb2cKPj4KZW5kb2JqCjUgMCBvYmoKPDwKL0F1dGhvciAoYW5vbnltb3VzKSAvQ3JlYXRpb25EYXRlIChEOjIwMjcwMTAyMDQzOTIwKzAwJzAwJykgL0NyZWF0b3IgKGFub255bW91cykgL0tleXdvcmRzICgpIC9Nb2REYXRlIChEOjIwMjcwMTAyMDQzOTIwKzAwJzAwJykgL1Byb2R1Y2VyIChSZXBvcnRMYWIgUERGIExpYnJhcnkgLSBcKG9wZW5zb3VyY2VcKSkgCiAgL1N1YmplY3QgKHVuc3BlY2lmaWVkKSAvVGl0bGUgKHVudGl0bGVkKSAvVHJhcHBlZCAvRmFsc2UKPj4KZW5kb2JqCjYgMCBvYmoKPDwKL0NvdW50IDEgL0tpZHMgWyAzIDAgUiBdIC9UeXBlIC9QYWdlcwo+PgplbmRvYmoKNyAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCA5OQo+PgpzdHJlYW0KR2FwUWgwRT1GLDBVXEgzVFxwTllUXlFLaz90Yz5JUCw7VyNVMV4yM2loUEVNXz9DVzRLSVNpOTpiWGInI2ckKW4jXU9jXi1xUSFDZDhVQ247QChZT1dEaF5WITQ9cCRCYH4+ZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgOAowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwNjEgMDAwMDAgbiAKMDAwMDAwMDA5MiAwMDAwMCBuIAowMDAwMDAwMTk5IDAwMDAwIG4gCjAwMDAwMDAzOTIgMDAwMDAgbiAKMDAwMDAwMDQ2MCAwMDAwMCBuIAowMDAwMDAwNzIxIDAwMDAwIG4gCjAwMDAwMDA3ODAgMDAwMDAgbiAKdHJhaWxlcgo8PAovSUQgCls8YmFjZDdjYjZmN2YxZmE4NGRiNmM4ZmM2NmU0NGUwMWY+PGJhY2Q3Y2I2ZjdmMWZhODRkYjZjOGZjNjZlNDRlMDFmPl0KJSBSZXBvcnRMYWIgZ2VuZXJhdGVkIFBERiBkb2N1bWVudCAtLSBkaWdlc3QgKG9wZW5zb3VyY2UpCgovSW5mbyA1IDAgUgovUm9vdCA0IDAgUgovU2l6ZSA4Cj4+CnN0YXJ0eHJlZgo5NjgKJSVFT0YK',
      'base64',
    );
    const detection = detectMasterBotGroupMention(
      {
        documentMessage: {
          mimetype: 'application/pdf',
          fileName: 'report.pdf',
          contextInfo: { mentionedJid: ['628111111111@s.whatsapp.net'] },
        },
      },
      '',
      ['628111111111'],
    );
    expect(detection.mentioned).toBe(true);

    const runMasterChat = vi.fn().mockResolvedValue('Tanggal laporan adalah 2 Januari 2027.');
    const service = new MasterBotAiService({
      isConfigured: true,
      isDocumentConfigured: true,
      runMasterChat,
    });

    await expect(
      service.handleMention({
        botId: 'master-bot',
        accountId: 'account-1',
        actorRole: 'USER',
        chatId: 'group-a@g.us',
        chatType: 'group',
        messageId: 'm-document-1',
        senderId: 'user-1@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'Kapan tanggal laporan?',
        mentionMetadata: { mentionedByJid: true },
        downloadDocument: async () => bytes,
        documentMimeType: 'application/pdf',
        documentFileName: 'report.pdf',
      }),
    ).resolves.toBe('Tanggal laporan adalah 2 Januari 2027.');

    expect(runMasterChat).toHaveBeenCalledOnce();
    expect(runMasterChat.mock.calls[0]?.[0]).toBe('Kapan tanggal laporan?');
    expect(runMasterChat.mock.calls[0]?.[8]).toEqual([
      { data: bytes, mimeType: 'application/pdf', filename: 'report.pdf', pageCount: 1 },
    ]);
    expect(service.activeRequestCount).toBe(0);

    const failingService = new MasterBotAiService({
      isConfigured: true,
      isDocumentConfigured: true,
      runMasterChat: vi.fn().mockRejectedValue(new Error('provider response body must not leak')),
    });
    await expect(
      failingService.handleMention({
        botId: 'master-bot',
        accountId: 'account-1',
        actorRole: 'USER',
        chatId: 'group-a@g.us',
        chatType: 'group',
        messageId: 'm-document-provider-failure',
        senderId: 'user-1@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'Kapan tanggal laporan?',
        mentionMetadata: { mentionedByJid: true },
        downloadDocument: async () => bytes,
        documentMimeType: 'application/pdf',
        documentFileName: 'report.pdf',
      }),
    ).resolves.toBe('Maaf, PDF belum berhasil dipahami saat ini. Periksa kembali dokumennya lalu coba lagi.');
    expect(failingService.activeRequestCount).toBe(0);
  });

  it('rejects unsupported, oversized, and unreadable documents before AI processing', async () => {
    const runMasterChat = vi.fn().mockResolvedValue('not expected');
    const service = new MasterBotAiService({
      isConfigured: true,
      isDocumentConfigured: true,
      runMasterChat,
    });
    const base = {
      botId: 'master-bot',
      accountId: 'account-1',
      actorRole: 'USER' as const,
      chatId: 'group-a@g.us',
      chatType: 'group' as const,
      messageId: 'm-document-2',
      senderId: 'user-1@s.whatsapp.net',
      receivedAt: new Date(),
      text: 'Apa isi dokumen ini?',
      mentionMetadata: { mentionedByJid: true },
    };

    await expect(
      service.handleMention({
        ...base,
        downloadDocument: async () => Buffer.from('not a pdf'),
        documentMimeType: 'application/pdf',
        documentFileName: 'file.pdf',
      }),
    ).resolves.toContain('bukan PDF yang valid');
    await expect(
      service.handleMention({
        ...base,
        messageId: 'm-document-3',
        downloadDocument: async () => Buffer.alloc(7_000_000),
        documentMimeType: 'application/pdf',
        documentFileName: 'file.pdf',
      }),
    ).resolves.toContain('di bawah 7 MB');
    await expect(
      service.handleMention({
        ...base,
        messageId: 'm-document-4',
        downloadDocument: async () => Buffer.from('%PDF-1.7\\ninvalid'),
        documentMimeType: 'application/pdf',
        documentFileName: 'file.pdf',
      }),
    ).resolves.toContain('tidak dapat dibaca');
    await expect(
      service.handleMention({
        ...base,
        messageId: 'm-document-5',
        downloadDocument: async () => Buffer.from('%PDF-1.7\\nvalid'),
        documentMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        documentFileName: 'file.docx',
      }),
    ).resolves.toContain('PDF');

    expect(runMasterChat).not.toHaveBeenCalled();
    expect(service.activeRequestCount).toBe(0);
  });

  it('recognizes authentic Master Bot mentions on voice notes and forwards transient audio', async () => {
    const detection = detectMasterBotGroupMention(
      {
        audioMessage: {
          ptt: true,
          contextInfo: { mentionedJid: ['628111111111@s.whatsapp.net'] },
        },
      },
      '',
      ['628111111111'],
    );
    expect(detection.mentioned).toBe(true);
    expect(detection.cleanedText).toBe('');

    const runMasterChat = vi.fn().mockResolvedValue('Voice note tersebut mengatakan Hallo.');
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat });
    const audio = Buffer.from('temporary-audio-bytes');

    await expect(
      service.handleMention({
        botId: 'master-bot',
        accountId: 'account-1',
        actorRole: 'USER',
        chatId: 'group-a@g.us',
        chatType: 'group',
        messageId: 'm-audio-1',
        senderId: 'user-1@s.whatsapp.net',
        receivedAt: new Date(),
        text: '',
        mentionMetadata: { mentionedByJid: true },
        downloadAudio: async () => audio,
        audioMimeType: 'audio/ogg; codecs=opus',
      }),
    ).resolves.toBe('Voice note tersebut mengatakan Hallo.');

    expect(runMasterChat).toHaveBeenCalledOnce();
    expect(runMasterChat.mock.calls[0]?.[0]).toContain('Transkripsikan ucapan');
    expect(runMasterChat.mock.calls[0]?.[7]).toEqual([{ data: audio, mimeType: 'audio/ogg', format: 'ogg' }]);
    expect(service.activeRequestCount).toBe(0);
  });

  it('rejects unsupported and oversized audio before AI processing', async () => {
    const runMasterChat = vi.fn().mockResolvedValue('not expected');
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat });
    const base = {
      botId: 'master-bot',
      accountId: 'account-1',
      actorRole: 'USER' as const,
      chatId: 'group-a@g.us',
      chatType: 'group' as const,
      messageId: 'm-audio-2',
      senderId: 'user-1@s.whatsapp.net',
      receivedAt: new Date(),
      text: 'Transkripsikan audio ini.',
      mentionMetadata: { mentionedByJid: true },
    };

    await expect(
      service.handleMention({
        ...base,
        downloadAudio: async () => Buffer.from('audio'),
        audioMimeType: 'audio/unsupported',
      }),
    ).resolves.toContain('Format audio ini belum didukung');
    await expect(
      service.handleMention({
        ...base,
        messageId: 'm-audio-3',
        downloadAudio: async () => Buffer.alloc(7_000_001),
        audioMimeType: 'audio/ogg',
      }),
    ).resolves.toContain('maksimal 7 MB');

    expect(runMasterChat).not.toHaveBeenCalled();
    expect(service.activeRequestCount).toBe(0);
  });

  it('rejects unsupported video types and oversized video before AI processing', async () => {
    const runMasterChat = vi.fn().mockResolvedValue('not expected');
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat });
    const base = {
      botId: 'master-bot',
      accountId: 'account-1',
      actorRole: 'USER' as const,
      chatId: 'group-a@g.us',
      chatType: 'group' as const,
      messageId: 'm-video-2',
      senderId: 'user-1@s.whatsapp.net',
      receivedAt: new Date(),
      text: 'Jelaskan video ini.',
      mentionMetadata: { mentionedByJid: true },
    };

    await expect(
      service.handleMention({
        ...base,
        downloadVideo: async () => Buffer.from('video'),
        videoMimeType: 'video/unsupported',
      }),
    ).resolves.toContain('Format video ini belum didukung');
    await expect(
      service.handleMention({
        ...base,
        messageId: 'm-video-3',
        downloadVideo: async () => Buffer.alloc(7 * 1024 * 1024),
        videoMimeType: 'video/mp4',
      }),
    ).resolves.toContain('di bawah 7 MB');

    expect(runMasterChat).not.toHaveBeenCalled();
    expect(service.activeRequestCount).toBe(0);
  });

  it('aborts and discards an in-flight video download when the Group AI deadline expires', async () => {
    let observedAbort = false;
    const service = new MasterBotAiService(
      { isConfigured: true, runMasterChat: vi.fn().mockResolvedValue('not expected') },
      { requestTimeoutMs: 25 },
    );

    await expect(
      service.handleMention({
        botId: 'master-bot',
        accountId: 'account-1',
        actorRole: 'USER',
        chatId: 'group-a@g.us',
        chatType: 'group',
        messageId: 'm-video-timeout',
        senderId: 'user-1@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'Jelaskan video ini.',
        mentionMetadata: { mentionedByJid: true },
        videoMimeType: 'video/mp4',
        downloadVideo: (signal) =>
          new Promise<Buffer>((_resolve, reject) => {
            signal?.addEventListener(
              'abort',
              () => {
                observedAbort = true;
                reject(signal.reason ?? new Error('aborted'));
              },
              { once: true },
            );
          }),
      }),
    ).resolves.toContain('Waktu untuk mengunduh');

    expect(observedAbort).toBe(true);
    expect(service.activeRequestCount).toBe(0);
  });

  it('rejects generic Private Chat requests; private AI must use approved platform workflows', async () => {
    const runMasterChat = vi.fn().mockResolvedValue('not expected');
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat });

    await expect(
      service.handleMention({
        botId: 'master-bot',
        accountId: 'account-1',
        actorRole: 'USER',
        chatId: '628222222222@s.whatsapp.net',
        chatType: 'private',
        messageId: 'm-priv-1',
        senderId: '628222222222@s.whatsapp.net',
        receivedAt: new Date(),
        text: 'udah ngopi belum?',
        mentionMetadata: { mentionedByJid: false },
      }),
    ).rejects.toThrow('restricted to Group Chat');
    expect(runMasterChat).not.toHaveBeenCalled();
    expect(service.activeRequestCount).toBe(0);
  });

  it('denies AI access for OWN BOTs', async () => {
    const runMasterChat = vi.fn().mockResolvedValue('ok');
    const service = new MasterBotAiService({ isConfigured: true, runMasterChat });

    await expect(
      service.handleMention({
        botId: 'own-bot-123',
        accountId: 'account-denied',
        actorRole: 'USER',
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
      (
        _input: string,
        _correlationId: string,
        _accountId: string,
        _actorRole: string,
        _images?: unknown,
        signal?: AbortSignal,
      ) =>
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
        accountId: 'account-1',
        actorRole: 'USER',
        chatId: '628222222222@s.whatsapp.net',
        chatType: 'group',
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
        accountId: 'account-1',
        actorRole: 'USER',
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
        accountId: 'account-2',
        actorRole: 'USER',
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
        accountId: 'account-3',
        actorRole: 'USER',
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

  it('blocks special-use IPv4/IPv6 destinations and IPv4-mapped IPv6 forms', () => {
    for (const address of [
      '0.1.2.3',
      '10.0.0.1',
      '100.64.0.1',
      '127.0.0.1',
      '169.254.1.1',
      '172.16.0.1',
      '192.0.2.1',
      '192.88.99.1',
      '192.168.1.1',
      '198.18.0.1',
      '198.51.100.1',
      '203.0.113.1',
      '224.0.0.1',
      '240.0.0.1',
      '::',
      '::1',
      '64:ff9b::a00:1',
      '64:ff9b:1::1',
      '2001:20::1',
      '2002:7f00:1::',
      '3fff::1',
      'fc00::1',
      'fe80::1',
      'ff02::1',
      '2001:db8::1',
      '::ffff:7f00:1',
      '::ffff:127.0.0.1',
    ])
      expect(isPrivateOrReservedHostname(address), address).toBe(true);
    expect(isPrivateOrReservedHostname('93.184.216.34')).toBe(false);
    expect(isPrivateOrReservedHostname('2606:4700:4700::1111')).toBe(false);
    expect(isPrivateOrReservedHostname('2001:4860:4860::8888')).toBe(false);
  });

  it('rejects mixed public/private DNS answers and never calls the transport', async () => {
    const httpGetImpl = vi.fn();
    const result = await fetchSafeLinkSummary('https://mixed.example.com/', {
      dnsLookup: async () => [
        { address: '93.184.216.34', family: 4 },
        { address: '10.0.0.2', family: 4 },
      ],
      httpGetImpl,
    });
    expect(result).toContain('proteksi SSRF/DNS');
    expect(httpGetImpl).not.toHaveBeenCalled();
  });

  it('passes only the validated DNS address to the pinned transport', async () => {
    const httpGetImpl = vi.fn().mockResolvedValue({
      status: 200,
      contentType: 'text/plain',
      body: Buffer.from('safe content'),
      exceeded: false,
    });
    const result = await fetchSafeLinkSummary('https://safe.example.com/', {
      dnsLookup: async () => [{ address: '93.184.216.34', family: 4 }],
      httpGetImpl,
    });
    expect(result).toContain('safe content');
    expect(httpGetImpl).toHaveBeenCalledWith(new URL('https://safe.example.com/'), '93.184.216.34', 4, 5_000);
  });

  it('normalizes bracketed public IPv6 literals before pinned transport', async () => {
    const dnsLookup = vi.fn();
    const httpGetImpl = vi.fn().mockResolvedValue({
      status: 200,
      contentType: 'text/plain',
      body: Buffer.from('ipv6 content'),
      exceeded: false,
    });
    const result = await fetchSafeLinkSummary('https://[2606:4700:4700::1111]/', { dnsLookup, httpGetImpl });
    expect(result).toContain('ipv6 content');
    expect(dnsLookup).not.toHaveBeenCalled();
    expect(httpGetImpl).toHaveBeenCalledWith(
      new URL('https://[2606:4700:4700::1111]/'),
      '2606:4700:4700::1111',
      6,
      5_000,
    );
  });

  it('does not follow redirects and enforces the transport byte limit', async () => {
    const redirectTransport = vi.fn().mockResolvedValue({
      status: 302,
      contentType: 'text/html',
      body: Buffer.alloc(0),
      exceeded: false,
    });
    const redirectResult = await fetchSafeLinkSummary('https://example.com/redir', {
      dnsLookup: async () => [{ address: '93.184.216.34', family: 4 }],
      httpGetImpl: redirectTransport,
    });
    expect(redirectResult).toContain('redirect tidak diizinkan');

    const oversizedTransport = vi.fn().mockResolvedValue({
      status: 200,
      contentType: 'text/html',
      body: Buffer.alloc(0),
      exceeded: true,
    });
    const oversizedResult = await fetchSafeLinkSummary('https://example.com/huge', {
      dnsLookup: async () => [{ address: '93.184.216.34', family: 4 }],
      httpGetImpl: oversizedTransport,
    });
    expect(oversizedResult).toContain('melebihi batas ukuran maksimum');
  });

  it('bounds DNS resolution by the link-fetch deadline', async () => {
    const result = await fetchSafeLinkSummary('https://slow-dns.example.com/', {
      dnsLookup: () => new Promise(() => undefined),
    });
    expect(result).toContain('gagal di-resolve DNS');
  }, 6_000);

  it('bounds the actual pinned HTTP socket by an absolute deadline under slow-drip responses', async () => {
    let interval: ReturnType<typeof setInterval> | undefined;
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/plain' });
      response.write('x');
      interval = setInterval(() => response.write('x'), 5);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address() as AddressInfo;

    try {
      await expect(
        pinnedHttpGet(new URL(`http://link-reader.test:${address.port}/slow`), '127.0.0.1', 4, 60),
      ).rejects.toThrow('Link fetch timed out.');
    } finally {
      if (interval) clearInterval(interval);
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 2_000);

  it('rejects URL credentials and non-HTTP protocols before DNS or transport', async () => {
    const dnsLookup = vi.fn(async () => [{ address: '93.184.216.34', family: 4 }]);
    const httpGetImpl = vi.fn();
    await expect(fetchSafeLinkSummary('file:///etc/passwd', { dnsLookup, httpGetImpl })).resolves.toContain(
      'protokol/kredensial',
    );
    await expect(fetchSafeLinkSummary('https://user:pass@example.com/', { dnsLookup, httpGetImpl })).resolves.toContain(
      'protokol/kredensial',
    );
    expect(dnsLookup).not.toHaveBeenCalled();
    expect(httpGetImpl).not.toHaveBeenCalled();
  });
});
