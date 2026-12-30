import { randomUUID } from 'node:crypto';
import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import type { proto } from '@whiskeysockets/baileys';
import type { AiProviderImageInput } from '@bot-cloud/server-core';
import type { AiRuntimeService } from './ai-runtime.service.js';

export const MASTER_BOT_ID = 'master-bot';
export const MAX_LINK_BYTES = 256 * 1024;
const LINK_FETCH_TIMEOUT_MS = 5_000;
const REQUEST_TIMEOUT_MS = 30_000;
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
  readonly chatId: string;
  readonly chatType: 'private' | 'group';
  readonly messageId: string;
  readonly senderId: string;
  readonly receivedAt: Date;
  readonly text: string;
  readonly mentionMetadata: {
    readonly mentionedByJid: boolean;
  };
  readonly downloadImage?: () => Promise<Buffer>;
  readonly imageMimeType?: string;
}

export type DnsLookupFn = (
  hostname: string,
  options: { readonly all: true },
) => Promise<readonly { readonly address: string; readonly family: number }[]>;

function normalizeJidUser(jid: string): string {
  const atIndex = jid.indexOf('@');
  const local = atIndex >= 0 ? jid.slice(0, atIndex) : jid;
  return (local.split(':')[0] ?? local).toLowerCase();
}

/**
 * Group chats require an authentic WhatsApp `contextInfo.mentionedJid`
 * matching Master Bot's identity. Literal `@bot` text is never sufficient.
 */
export function detectMasterBotGroupMention(
  content: proto.IMessage,
  text: string,
  botIdentities: readonly string[] = [],
): { readonly mentioned: boolean; readonly mentionedByJid: boolean; readonly cleanedText: string } {
  const normalizedBotUsers = new Set(botIdentities.map(normalizeJidUser).filter(Boolean));
  if (normalizedBotUsers.size === 0) {
    return { mentioned: false, mentionedByJid: false, cleanedText: text.trim() };
  }

  const mentionedJids = [
    ...(content.extendedTextMessage?.contextInfo?.mentionedJid ?? []),
    ...(content.imageMessage?.contextInfo?.mentionedJid ?? []),
    ...(content.videoMessage?.contextInfo?.mentionedJid ?? []),
    ...(content.documentMessage?.contextInfo?.mentionedJid ?? []),
  ];
  const mentionedByJid = mentionedJids.some((jid) => normalizedBotUsers.has(normalizeJidUser(jid)));
  if (!mentionedByJid) {
    return { mentioned: false, mentionedByJid: false, cleanedText: text.trim() };
  }

  let cleanedText = text;
  for (const user of normalizedBotUsers) {
    cleanedText = cleanedText.replace(new RegExp(`(?:^|\\s)@${user}\\b`, 'gi'), ' ');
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

export function isPrivateOrReservedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (lower === 'localhost' || lower.endsWith('.local') || lower.endsWith('.internal')) return true;
  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
    const [a, b] = parts as [number, number, number, number];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (ipVersion === 6) {
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80:') || lower.startsWith('ff')) {
      return true;
    }
    if (lower.startsWith('::ffff:')) {
      return isPrivateOrReservedHostname(lower.slice('::ffff:'.length));
    }
    return false;
  }
  return false;
}

async function readStreamWithLimit(
  body: ReadableStream<Uint8Array>,
  maxBytes: number,
): Promise<{ readonly buffer: Buffer; readonly exceeded: boolean }> {
  const reader = body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { buffer: Buffer.alloc(0), exceeded: true };
      }
      chunks.push(Buffer.from(value));
    }
    return { buffer: Buffer.concat(chunks, totalBytes), exceeded: false };
  } finally {
    reader.releaseLock();
  }
}

async function pinnedHttpGet(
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
    const isHttps = parsed.protocol === 'https:';
    const transport = isHttps ? https : http;
    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: 'GET',
        headers: {
          host: parsed.host,
          'user-agent': 'BotCloud-LinkReader/1.0',
        },
        ...(isHttps ? { servername: parsed.hostname } : {}),
        lookup: (_host, _opts, cb) => cb(null, pinnedAddress, pinnedFamily),
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const contentType = String(res.headers['content-type'] ?? '');
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        let settled = false;

        res.on('data', (chunk: Buffer) => {
          if (settled) return;
          totalBytes += chunk.length;
          if (totalBytes > MAX_LINK_BYTES) {
            settled = true;
            res.destroy();
            resolve({ status, contentType, body: Buffer.alloc(0), exceeded: true });
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          if (settled) return;
          settled = true;
          resolve({ status, contentType, body: Buffer.concat(chunks, totalBytes), exceeded: false });
        });
        res.on('error', (err) => {
          if (settled) return;
          settled = true;
          reject(err);
        });
      },
    );
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('Link fetch timed out.'));
    });
    req.on('error', reject);
    req.end();
  });
}

export async function fetchSafeLinkSummary(
  rawUrl: string,
  options: {
    readonly fetchImpl?: typeof fetch;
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
  if (isPrivateOrReservedHostname(parsed.hostname)) {
    return `[Link ditolak oleh proteksi SSRF: ${parsed.hostname}]`;
  }

  const lookupFn: DnsLookupFn = options.dnsLookup ?? ((hostname, opts) => dns.lookup(hostname, opts));

  let resolvedRecords: readonly { readonly address: string; readonly family: number }[];
  if (net.isIP(parsed.hostname) !== 0) {
    resolvedRecords = [{ address: parsed.hostname, family: net.isIP(parsed.hostname) }];
  } else {
    try {
      resolvedRecords = await lookupFn(parsed.hostname, { all: true });
    } catch {
      return `[Link gagal di-resolve DNS: ${parsed.hostname}]`;
    }
    if (resolvedRecords.length === 0 || resolvedRecords.some((rec) => isPrivateOrReservedHostname(rec.address))) {
      return `[Link ditolak oleh proteksi SSRF/DNS: ${parsed.hostname}]`;
    }
  }

  const pinned = resolvedRecords[0]!;

  try {
    let status: number;
    let contentType: string;
    let bodyBuffer: Buffer;
    let exceeded: boolean;

    if (options.fetchImpl) {
      const response = await options.fetchImpl(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(LINK_FETCH_TIMEOUT_MS),
        headers: { 'user-agent': 'BotCloud-LinkReader/1.0' },
      });
      status = response.status;
      contentType = response.headers.get('content-type') ?? '';
      if (status >= 300 && status < 400) {
        return `[Link ditolak karena redirect tidak diizinkan (HTTP ${status}): ${parsed.toString()}]`;
      }
      if (!response.body) {
        bodyBuffer = Buffer.alloc(0);
        exceeded = false;
      } else {
        const streamed = await readStreamWithLimit(response.body, MAX_LINK_BYTES);
        bodyBuffer = streamed.buffer;
        exceeded = streamed.exceeded;
      }
    } else {
      const result = await pinnedHttpGet(parsed, pinned.address, pinned.family, LINK_FETCH_TIMEOUT_MS);
      status = result.status;
      contentType = result.contentType;
      bodyBuffer = result.body;
      exceeded = result.exceeded;
    }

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
    private readonly aiRuntime: Pick<AiRuntimeService, 'isConfigured' | 'runMasterChat'>,
    private readonly linkOptions: {
      readonly fetchImpl?: typeof fetch;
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
    if (!this.aiRuntime.isConfigured) {
      return 'AI Master Bot belum dikonfigurasi pada deployment ini 😅';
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
      attachmentReferences: input.downloadImage ? [`image:${input.messageId}`] : [],
    };
    this.activeRequests.set(requestId, context);

    const controller = new AbortController();
    const timeoutMs = this.linkOptions.requestTimeoutMs ?? REQUEST_TIMEOUT_MS;
    const timer = setTimeout(() => controller.abort(new Error('AI request timed out.')), timeoutMs);
    timer.unref?.();

    try {
      const images: AiProviderImageInput[] = [];
      if (input.downloadImage) {
        const data = await input.downloadImage();
        images.push({ data, mimeType: input.imageMimeType ?? 'image/jpeg' });
      }

      const urls = extractUrlsFromText(input.text);
      const linkSummaries =
        urls.length > 0
          ? await Promise.all(
              urls.map((url) =>
                fetchSafeLinkSummary(url, {
                  ...(this.linkOptions.fetchImpl ? { fetchImpl: this.linkOptions.fetchImpl } : {}),
                  ...(this.linkOptions.dnsLookup ? { dnsLookup: this.linkOptions.dnsLookup } : {}),
                }),
              ),
            )
          : [];

      const promptParts = [input.text.trim() || 'Tolong jelaskan pesan/gambar ini.'];
      if (linkSummaries.length > 0) {
        promptParts.push('', ...linkSummaries);
      }

      return await this.aiRuntime.runMasterChat(promptParts.join('\n'), requestId, images, controller.signal);
    } finally {
      clearTimeout(timer);
      this.activeRequests.delete(requestId);
    }
  }
}
