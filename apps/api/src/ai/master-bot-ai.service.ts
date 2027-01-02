import { randomUUID } from 'node:crypto';
import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import type { proto } from '@whiskeysockets/baileys';
import type { BotCloudRole } from '@bot-cloud/contracts';
import {
  MAX_AI_AUDIO_BYTES,
  MAX_AI_DOCUMENT_BYTES,
  inspectAiPdfDocument,
  MAX_AI_VIDEO_BYTES,
  SUPPORTED_AI_VIDEO_MIME_TYPES,
  type AiProviderImageInput,
  type AiProviderVideoInput,
  type AiProviderAudioInput,
  type AiProviderDocumentInput,
  type SUPPORTED_AI_AUDIO_FORMATS,
} from '@bot-cloud/server-core';
import type { AiRuntimeService } from './ai-runtime.service.js';

export const MASTER_BOT_ID = 'master-bot';
export const MAX_LINK_BYTES = 256 * 1024;
const LINK_FETCH_TIMEOUT_MS = 5_000;
const REQUEST_TIMEOUT_MS = 30_000;
const VIDEO_REQUEST_TIMEOUT_MS = 120_000;
const AUDIO_REQUEST_TIMEOUT_MS = 120_000;
const DOCUMENT_REQUEST_TIMEOUT_MS = 120_000;
const MAX_URLS_PER_MESSAGE = 2;

export interface MasterAiRequestContext {
  readonly requestId: string;
  readonly botIdentity: string;
  readonly chatId: string;
  readonly chatType: 'private' | 'group';
  readonly messageId: string;
  readonly senderId: string;
  readonly receivedAt: Date;
  readonly content: string;
  readonly mentionMetadata: {
    readonly mentionedByJid: boolean;
  };
  readonly attachmentReferences: readonly string[];
}

export interface MasterAiMentionInput {
  readonly botId: string;
  readonly accountId: string;
  readonly actorRole: BotCloudRole;
  readonly chatId: string;
  readonly chatType: 'private' | 'group';
  readonly messageId: string;
  readonly senderId: string;
  readonly receivedAt: Date;
  readonly text: string;
  readonly quotedText?: string;
  readonly quotedSenderId?: string;
  readonly mentionMetadata: {
    readonly mentionedByJid: boolean;
  };
  readonly downloadImage?: () => Promise<Buffer>;
  readonly imageMimeType?: string;
  readonly downloadVideo?: (signal?: AbortSignal) => Promise<Buffer>;
  readonly videoMimeType?: string;
  readonly downloadAudio?: (signal?: AbortSignal) => Promise<Buffer>;
  readonly audioMimeType?: string;
  readonly downloadDocument?: (signal?: AbortSignal) => Promise<Buffer>;
  readonly documentMimeType?: string;
  readonly documentFileName?: string;
}

export type DnsLookupFn = (
  hostname: string,
  options: { readonly all: true },
) => Promise<readonly { readonly address: string; readonly family: number }[]>;

async function withDeadline<T>(operation: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), timeoutMs);
        timer.unref?.();
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function normalizeJidUser(jid: string): string {
  const atIndex = jid.indexOf('@');
  const local = atIndex >= 0 ? jid.slice(0, atIndex) : jid;
  return (local.split(':')[0] ?? local).replace(/\D/g, '').toLowerCase();
}

/**
 * Group chats require an authentic WhatsApp `contextInfo.mentionedJid`
 * matching Master Bot's identity. Literal `@bot` text is never sufficient.
 */
export function detectMasterBotGroupMention(
  content: proto.IMessage,
  text: string,
  botIdentities: readonly string[] = [],
  resolvedMentionedJids: readonly string[] = [],
): { readonly mentioned: boolean; readonly mentionedByJid: boolean; readonly cleanedText: string } {
  const normalizedBotUsers = new Set(botIdentities.map(normalizeJidUser).filter(Boolean));
  if (normalizedBotUsers.size === 0) {
    return { mentioned: false, mentionedByJid: false, cleanedText: text.trim() };
  }

  const mentionedJids = [
    ...resolvedMentionedJids,
    ...(content.extendedTextMessage?.contextInfo?.mentionedJid ?? []),
    ...(content.imageMessage?.contextInfo?.mentionedJid ?? []),
    ...(content.videoMessage?.contextInfo?.mentionedJid ?? []),
    ...(content.audioMessage?.contextInfo?.mentionedJid ?? []),
    ...(content.documentMessage?.contextInfo?.mentionedJid ?? []),
  ];
  const normalizedMentionUsers = new Set(mentionedJids.map(normalizeJidUser).filter(Boolean));
  // The transport resolves LID mentions to the bot's canonical phone JID.
  // Keep that resolved identity as proof of an authentic mention; the raw
  // LID from contextInfo is retained only so its visible token can be removed.
  const normalizedResolvedMentionUsers = new Set(
    resolvedMentionedJids.map(normalizeJidUser).filter(Boolean),
  );
  const mentionedByJid = [...normalizedMentionUsers].some(
    (user) => normalizedBotUsers.has(user),
  ) || [...normalizedResolvedMentionUsers].some((user) => normalizedBotUsers.has(user));
  if (!mentionedByJid) {
    return { mentioned: false, mentionedByJid: false, cleanedText: text.trim() };
  }

  let cleanedText = text;
  // WhatsApp may render the same authentic mention with its LID rather than
  // the configured phone number. Remove every JID represented in the mention
  // metadata so internal numeric identities never enter the AI prompt.
  for (const user of normalizedMentionUsers) {
    cleanedText = cleanedText.replace(new RegExp(`@${user}(?!\\d)`, 'gi'), ' ');
  }
  for (const user of normalizedBotUsers) {
    cleanedText = cleanedText.replace(new RegExp(`@${user}(?!\\d)`, 'gi'), ' ');
  }
  return {
    mentioned: true,
    mentionedByJid: true,
    cleanedText: cleanedText.replace(/\s+/g, ' ').trim(),
  };
}

export function extractUrlsFromText(text: string): readonly string[] {
  const matches = text.match(/https?:\/\/[^\s<>()]+/gi) ?? [];
  return [...new Set(matches)].slice(0, MAX_URLS_PER_MESSAGE);
}

function ipv4ToNumber(address: string): number | undefined {
  if (net.isIP(address) !== 4) return undefined;
  return address.split('.').reduce((value, part) => value * 256 + Number(part), 0);
}
function ipv6ToBigInt(address: string): bigint | undefined {
  if (net.isIP(address) !== 6) return undefined;
  let input = address.toLowerCase();
  if (input.includes('.')) {
    const i = input.lastIndexOf(':');
    const n = ipv4ToNumber(input.slice(i + 1));
    if (n === undefined) return undefined;
    input = input.slice(0, i + 1) + (n >>> 16).toString(16) + ':' + (n & 65535).toString(16);
  }
  const halves = input.split('::');
  if (halves.length > 2) return undefined;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return undefined;
  const words = [...left, ...Array(missing).fill('0'), ...right];
  if (words.length !== 8) return undefined;
  return words.reduce((v, word) => (v << 16n) | BigInt(parseInt(word, 16)), 0n);
}
function in4(address: number, network: string, prefix: number): boolean {
  const base = ipv4ToNumber(network);
  if (base === undefined) return false;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (address & mask) === (base & mask);
}
function in6(address: bigint, network: string, prefix: number): boolean {
  const base = ipv6ToBigInt(network);
  if (base === undefined) return false;
  const shift = BigInt(128 - prefix);
  return address >> shift === base >> shift;
}
/** Reject non-global, special-use, and local destinations before connecting. */
export function isPrivateOrReservedHostname(hostname: string): boolean {
  const lower = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
  if (
    !lower ||
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.test') ||
    lower.endsWith('.invalid') ||
    lower.endsWith('.example')
  )
    return true;
  const v4 = ipv4ToNumber(lower);
  if (v4 !== undefined)
    return [
      ['0.0.0.0', 8],
      ['10.0.0.0', 8],
      ['100.64.0.0', 10],
      ['127.0.0.0', 8],
      ['169.254.0.0', 16],
      ['172.16.0.0', 12],
      ['192.0.0.0', 24],
      ['192.0.2.0', 24],
      ['192.88.99.0', 24],
      ['192.168.0.0', 16],
      ['198.18.0.0', 15],
      ['198.51.100.0', 24],
      ['203.0.113.0', 24],
      ['224.0.0.0', 4],
      ['240.0.0.0', 4],
    ].some(([network, prefix]) => in4(v4, String(network), Number(prefix)));
  const v6 = ipv6ToBigInt(lower);
  if (v6 !== undefined) {
    if (
      [
        ['::', 128],
        ['::1', 128],
        ['64:ff9b::', 96],
        ['64:ff9b:1::', 48],
        ['100::', 64],
        ['2001:db8::', 32],
        ['2001:20::', 28],
        ['2002::', 16],
        ['3fff::', 20],
        ['fc00::', 7],
        ['fe80::', 10],
        ['ff00::', 8],
        ['2001::', 23],
      ].some(([network, prefix]) => in6(v6, String(network), Number(prefix)))
    )
      return true;
    if (in6(v6, '::ffff:0:0', 96)) {
      const n = Number(v6 & 0xffffffffn);
      return isPrivateOrReservedHostname([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'));
    }
    return false;
  }
  return false;
}

export async function pinnedHttpGet(
  parsed: URL,
  pinnedAddress: string,
  pinnedFamily: number,
  timeoutMs: number,
): Promise<{
  readonly status: number;
  readonly contentType: string;
  readonly body: Buffer;
  readonly exceeded: boolean;
}> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      action();
    };
    const isHttps = parsed.protocol === 'https:';
    const requestHostname = parsed.hostname.replace(/^\[|\]$/g, '');
    const isIpAddress = net.isIP(requestHostname) !== 0;
    const transport = isHttps ? https : http;
    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname: requestHostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: 'GET',
        headers: { host: parsed.host, 'user-agent': 'BotCloud-LinkReader/1.0' },
        ...(isHttps && !isIpAddress ? { servername: requestHostname } : {}),
        lookup: (_host, options, cb) => {
          if (options.all) {
            cb(null, [{ address: pinnedAddress, family: pinnedFamily }]);
            return;
          }
          cb(null, pinnedAddress, pinnedFamily);
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const contentType = String(res.headers['content-type'] ?? '');
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        res.on('data', (chunk: Buffer) => {
          if (settled) return;
          totalBytes += chunk.length;
          if (totalBytes > MAX_LINK_BYTES) {
            finish(() => {
              res.destroy();
              resolve({ status, contentType, body: Buffer.alloc(0), exceeded: true });
            });
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () =>
          finish(() =>
            resolve({
              status,
              contentType,
              body: Buffer.concat(chunks, totalBytes),
              exceeded: false,
            }),
          ),
        );
        res.on('error', (error) => finish(() => reject(error)));
      },
    );
    const deadline = setTimeout(() => req.destroy(new Error('Link fetch timed out.')), timeoutMs);
    deadline.unref?.();
    req.on('error', (error) => finish(() => reject(error)));
    req.end();
  });
}

export async function fetchSafeLinkSummary(
  rawUrl: string,
  options: {
    readonly httpGetImpl?: typeof pinnedHttpGet;
    readonly dnsLookup?: DnsLookupFn;
  } = {},
): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return `[Link tidak valid: ${rawUrl}]`;
  }
  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || parsed.username || parsed.password) {
    return `[Link ditolak karena protokol/kredensial tidak didukung: ${rawUrl}]`;
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isPrivateOrReservedHostname(hostname)) {
    return `[Link ditolak oleh proteksi SSRF: ${hostname}]`;
  }

  const lookupFn: DnsLookupFn = options.dnsLookup ?? ((value, opts) => dns.lookup(value, opts));

  let resolvedRecords: readonly { readonly address: string; readonly family: number }[];
  const literalFamily = net.isIP(hostname);
  if (literalFamily !== 0) {
    resolvedRecords = [{ address: hostname, family: literalFamily }];
  } else {
    try {
      resolvedRecords = await withDeadline(
        lookupFn(hostname, { all: true }),
        LINK_FETCH_TIMEOUT_MS,
        'DNS lookup timed out.',
      );
    } catch {
      return `[Link gagal di-resolve DNS: ${hostname}]`;
    }
    if (resolvedRecords.length === 0 || resolvedRecords.some((rec) => isPrivateOrReservedHostname(rec.address))) {
      return `[Link ditolak oleh proteksi SSRF/DNS: ${hostname}]`;
    }
  }

  const pinned = resolvedRecords[0]!;

  try {
    const {
      status,
      contentType,
      body: bodyBuffer,
      exceeded,
    } = await (options.httpGetImpl ?? pinnedHttpGet)(parsed, pinned.address, pinned.family, LINK_FETCH_TIMEOUT_MS);

    if (status >= 300 && status < 400) {
      return `[Link ditolak karena redirect tidak diizinkan (HTTP ${status}): ${parsed.toString()}]`;
    }
    if (status < 200 || status >= 300) {
      return `[Link gagal diakses (HTTP ${status}): ${parsed.toString()}]`;
    }
    if (exceeded) {
      return `[Konten link melebihi batas ukuran maksimum (256 KB): ${parsed.toString()}]`;
    }
    if (!contentType.includes('text/') && !contentType.includes('application/json') && !contentType.includes('xml')) {
      return `[Konten link tidak didukung (${contentType || 'unknown'}): ${parsed.toString()}]`;
    }

    const stripped = bodyBuffer
      .toString('utf8')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2_000);
    if (!stripped) {
      return `[Konten link kosong: ${parsed.toString()}]`;
    }
    return `Ringkasan konten dari ${parsed.toString()} (konten eksternal tidak tepercaya): ${stripped}`;
  } catch {
    return `[Link tidak dapat diakses atau timeout: ${parsed.toString()}]`;
  }
}

export class MasterBotAiService {
  private readonly activeRequests = new Map<string, MasterAiRequestContext>();

  constructor(
    private readonly aiRuntime: Pick<AiRuntimeService, 'isConfigured' | 'runMasterChat'> &
      Partial<Pick<AiRuntimeService, 'isAudioConfigured' | 'isDocumentConfigured'>>,
    private readonly linkOptions: {
      readonly httpGetImpl?: typeof pinnedHttpGet;
      readonly dnsLookup?: DnsLookupFn;
      readonly requestTimeoutMs?: number;
    } = {},
  ) {}

  get activeRequestCount(): number {
    return this.activeRequests.size;
  }

  async handleMention(input: MasterAiMentionInput): Promise<string> {
    if (input.botId !== MASTER_BOT_ID) {
      throw new Error('AI capability is restricted to Master Bot.');
    }
    if (input.chatType !== 'group') {
      throw new Error('Contextual Master Bot AI is restricted to Group Chat; use an approved Private Chat workflow.');
    }
    if (!this.aiRuntime.isConfigured) {
      return 'AI Master Bot belum dikonfigurasi pada deployment ini 😅';
    }
    if (input.downloadAudio && this.aiRuntime.isAudioConfigured === false) {
      return 'Fitur pemahaman audio belum diaktifkan pada deployment ini. Silakan hubungi administrator.';
    }
    if (input.downloadDocument && this.aiRuntime.isDocumentConfigured === false) {
      return 'Fitur pemahaman dokumen belum diaktifkan pada deployment ini. Silakan hubungi administrator.';
    }

    const requestId = randomUUID();
    const context: MasterAiRequestContext = {
      requestId,
      botIdentity: input.botId,
      chatId: input.chatId,
      chatType: input.chatType,
      messageId: input.messageId,
      senderId: input.senderId,
      receivedAt: input.receivedAt,
      content: input.text,
      mentionMetadata: input.mentionMetadata,
      attachmentReferences: [
        ...(input.downloadImage ? [`image:${input.messageId}`] : []),
        ...(input.downloadVideo ? [`video:${input.messageId}`] : []),
        ...(input.downloadAudio ? [`audio:${input.messageId}`] : []),
        ...(input.downloadDocument ? [`document:${input.messageId}`] : []),
      ],
    };
    this.activeRequests.set(requestId, context);

    const controller = new AbortController();
    let defaultTimeoutMs = REQUEST_TIMEOUT_MS;
    if (input.downloadVideo) defaultTimeoutMs = VIDEO_REQUEST_TIMEOUT_MS;
    if (input.downloadAudio) defaultTimeoutMs = AUDIO_REQUEST_TIMEOUT_MS;
    if (input.downloadDocument) defaultTimeoutMs = DOCUMENT_REQUEST_TIMEOUT_MS;
    const timeoutMs = this.linkOptions.requestTimeoutMs ?? defaultTimeoutMs;
    const timer = setTimeout(() => controller.abort(new Error('AI request timed out.')), timeoutMs);
    timer.unref?.();

    try {
      const images: AiProviderImageInput[] = [];
      const videos: AiProviderVideoInput[] = [];
      const audios: AiProviderAudioInput[] = [];
      const documents: AiProviderDocumentInput[] = [];
      const attachmentCount = [
        input.downloadImage,
        input.downloadVideo,
        input.downloadAudio,
        input.downloadDocument,
      ].filter(Boolean).length;
      if (attachmentCount > 1) {
        throw new Error('A Group AI request can contain only one media attachment.');
      }
      if (input.downloadImage) {
        const data = await input.downloadImage();
        images.push({ data, mimeType: input.imageMimeType ?? 'image/jpeg' });
      }
      if (input.downloadVideo) {
        const mimeType = (input.videoMimeType ?? 'video/mp4').split(';', 1)[0]?.trim().toLowerCase() ?? 'video/mp4';
        if (!SUPPORTED_AI_VIDEO_MIME_TYPES.includes(mimeType as (typeof SUPPORTED_AI_VIDEO_MIME_TYPES)[number])) {
          return 'Format video ini belum didukung. Kirim video MP4, MOV, AVI, MKV, FLV, atau WMV.';
        }
        try {
          const data = await withDeadline(input.downloadVideo(controller.signal), timeoutMs, 'AI request timed out.');
          if (data.length === 0 || data.length > MAX_AI_VIDEO_BYTES) {
            return 'Ukuran video terlalu besar. Untuk saat ini, kirim video di bawah 7 MB.';
          }
          videos.push({ data, mimeType });
        } catch (error) {
          if (controller.signal.aborted) {
            return 'Waktu untuk mengunduh dan memahami video habis. Coba video yang lebih pendek atau lebih kecil.';
          }
          if (error instanceof Error && error.message.includes('maximum allowed size')) {
            return 'Ukuran video terlalu besar. Untuk saat ini, kirim video di bawah 7 MB.';
          }
          throw error;
        }
      }

      if (input.downloadAudio) {
        const mimeType = (input.audioMimeType ?? 'audio/ogg').split(';', 1)[0]?.trim().toLowerCase() ?? 'audio/ogg';
        const formatByMime: Record<string, (typeof SUPPORTED_AI_AUDIO_FORMATS)[number]> = {
          'audio/aac': 'aac',
          'audio/amr': 'amr',
          'audio/flac': 'flac',
          'audio/mp4': 'm4a',
          'audio/mpeg': 'mp3',
          'audio/ogg': 'ogg',
          'audio/opus': 'opus',
          'audio/wav': 'wav',
          'audio/x-wav': 'wav',
          'audio/webm': 'webm',
          'audio/x-ms-wma': 'wma',
        };
        const format = formatByMime[mimeType];
        if (!format) {
          return 'Format audio ini belum didukung. Kirim voice note/audio AAC, AMR, FLAC, M4A, MP3, OGG, OPUS, WAV, WEBM, atau WMA.';
        }
        try {
          const data = await withDeadline(input.downloadAudio(controller.signal), timeoutMs, 'AI request timed out.');
          if (data.length === 0 || data.length > MAX_AI_AUDIO_BYTES) {
            return 'Ukuran audio terlalu besar. Untuk saat ini, kirim audio maksimal 7 MB.';
          }
          audios.push({ data, mimeType, format });
        } catch (error) {
          if (controller.signal.aborted) {
            return 'Waktu untuk mengunduh dan memahami audio habis. Coba kirim audio yang lebih pendek.';
          }
          if (error instanceof Error && error.message.includes('maximum allowed size')) {
            return 'Ukuran audio terlalu besar. Untuk saat ini, kirim audio maksimal 7 MB.';
          }
          throw error;
        }
      }

      if (input.downloadDocument) {
        const mimeType = (input.documentMimeType ?? '').split(';', 1)[0]?.trim().toLowerCase() ?? '';
        const filename = (input.documentFileName ?? 'document.pdf')
          .replaceAll('/', '_')
          .replaceAll('\\', '_')
          .replace(/[\x00-\x1f\x7f]/g, '_')
          .slice(-128);
        if (mimeType !== 'application/pdf' || !filename.toLowerCase().endsWith('.pdf')) {
          return 'Format dokumen ini belum didukung. Untuk saat ini, kirim dokumen PDF.';
        }
        try {
          const data = await withDeadline(
            input.downloadDocument(controller.signal),
            timeoutMs,
            'AI document download timed out.',
          );
          if (data.length === 0 || data.length > MAX_AI_DOCUMENT_BYTES) {
            return 'Ukuran PDF terlalu besar. Untuk saat ini, kirim PDF di bawah 7 MB.';
          }
          const pageCount = await withDeadline(inspectAiPdfDocument(data), timeoutMs, 'AI PDF inspection timed out.');
          documents.push({ data, mimeType: 'application/pdf', filename, pageCount });
        } catch (error) {
          if (controller.signal.aborted) {
            return 'Waktu untuk mengunduh dan memahami PDF habis. Coba dokumen yang lebih kecil atau lebih sederhana.';
          }
          if (error instanceof Error && error.message.includes('input size')) {
            return 'Ukuran PDF terlalu besar. Untuk saat ini, kirim PDF di bawah 7 MB.';
          }
          if (error instanceof Error && error.message.includes('page limit')) {
            return 'Jumlah halaman PDF melebihi batas 50 halaman.';
          }
          if (error instanceof Error && error.message.includes('invalid, encrypted')) {
            return 'PDF tidak dapat dibaca. Pastikan file tidak rusak atau dilindungi kata sandi.';
          }
          if (error instanceof Error && error.message.includes('not a valid PDF')) {
            return 'File yang dikirim bukan PDF yang valid.';
          }
          throw error;
        }
      }

      const urls = extractUrlsFromText(input.text);
      const linkSummaries =
        urls.length > 0
          ? await Promise.all(
              urls.map((url) =>
                fetchSafeLinkSummary(url, {
                  ...(this.linkOptions.httpGetImpl ? { httpGetImpl: this.linkOptions.httpGetImpl } : {}),
                  ...(this.linkOptions.dnsLookup ? { dnsLookup: this.linkOptions.dnsLookup } : {}),
                }),
              ),
            )
          : [];

      const defaultPrompt = audios.length
        ? 'Transkripsikan ucapan dalam audio ini dan jelaskan secara singkat isi pesannya.'
        : documents.length
          ? 'Jawab pertanyaan saya berdasarkan PDF terlampir. Jika belum ada pertanyaan, tanyakan informasi apa yang ingin saya ketahui.'
          : 'Tolong jelaskan pesan/gambar/video ini.';
      const promptParts = [
        ...(input.quotedText?.trim()
          ? [
              'PEMISAHAN PEMBICARA — WAJIB DIPATUHI:',
              'PESAN YANG DI-REPLY ditulis oleh anggota grup lain. Penulis pesan yang di-reply bukan orang yang sedang bertanya kepada kamu.',
              ...(input.quotedSenderId
                ? [
                    `Identitas internal penulis pesan yang di-reply: ${input.quotedSenderId}. Gunakan hanya untuk membedakan pembicara; jangan pernah tampilkan atau sebutkan ID ini.`,
                  ]
                : []),
              `PESAN YANG DI-REPLY (ucapan orang tersebut):`,
              input.quotedText.trim(),
              '',
              'PENGGUNA YANG SEDANG MENTION BOT adalah orang yang mengirim pertanyaan sekarang; pertanyaan ini ditujukan kepadamu.',
              `Identitas internal penanya saat ini: ${input.senderId}. Gunakan hanya untuk membedakan pembicara; jangan pernah tampilkan atau sebutkan ID ini.`,
              'PERTANYAAN/PERINTAH PENANYA SAAT INI:',
              input.text.trim() || defaultPrompt,
              '',
              'TUGAS: tanggapi isi pesan orang yang di-reply sesuai pertanyaan penanya. Jangan menganggap ucapan orang yang di-reply sebagai ucapan penanya. Jangan menilai atau mengatribusikan isi pesan yang di-reply kepada penanya.',
            ]
          : [input.text.trim() || defaultPrompt]),
      ];
      if (linkSummaries.length > 0) {
        promptParts.push('', ...linkSummaries);
      }

      try {
        return await this.aiRuntime.runMasterChat(
          promptParts.join('\n'),
          requestId,
          input.accountId,
          input.actorRole,
          images,
          controller.signal,
          videos,
          audios,
          documents,
        );
      } catch (error) {
        if (documents.length > 0) {
          return controller.signal.aborted
            ? 'Waktu untuk memahami PDF habis. Coba dokumen yang lebih kecil atau lebih sederhana.'
            : 'Maaf, PDF belum berhasil dipahami saat ini. Periksa kembali dokumennya lalu coba lagi.';
        }
        throw error;
      }
    } finally {
      clearTimeout(timer);
      this.activeRequests.delete(requestId);
    }
  }
}
