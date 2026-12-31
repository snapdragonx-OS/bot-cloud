import { randomUUID } from 'node:crypto';

export interface GroupInviteInfo {
  readonly id?: string;
  readonly subject?: string;
  readonly joinApprovalMode?: boolean;
}

export interface GroupInviteClient {
  readonly botId: string;
  isConnected(): boolean;
  getGroupInviteInfo(code: string): Promise<GroupInviteInfo>;
  acceptGroupInvite(code: string): Promise<string | undefined>;
}

export type GroupJoinStatus =
  | 'VALID_LINK'
  | 'EXPIRED_LINK'
  | 'REVOKED_LINK'
  | 'INVALID_LINK'
  | 'JOINED'
  | 'ALREADY_MEMBER'
  | 'PENDING_APPROVAL'
  | 'DISCONNECTED'
  | 'UNAUTHORIZED'
  | 'TIMEOUT'
  | 'FAILED';

export interface GroupJoinRequestContext {
  readonly requestId: string;
  readonly userId: string;
  readonly botIdentity: 'master-bot' | 'own-bot';
  readonly ownBotId?: string;
  readonly targetSessionId: string;
  readonly chatId: string;
  readonly messageId: string;
  readonly inviteCode: string;
  readonly receivedAt: Date;
  requestStatus: GroupJoinStatus | 'PENDING';
}

export interface GroupJoinResult {
  readonly status: GroupJoinStatus;
  readonly message: string;
  readonly groupJid?: string;
  readonly requestId: string;
}

const MAX_INVITE_INPUT_LENGTH = 512;
const JOIN_TIMEOUT_MS = 30_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_ATTEMPTS = 5;

export function extractWhatsAppInviteCode(rawInput: string): string | undefined {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > MAX_INVITE_INPUT_LENGTH) return undefined;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return undefined;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
  if (parsed.hostname.toLowerCase() !== 'chat.whatsapp.com') return undefined;
  if (parsed.username || parsed.password) return undefined;

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length !== 1) return undefined;

  const code = segments[0]!;
  return /^[A-Za-z0-9_-]{10,48}$/.test(code) ? code : undefined;
}

function getErrorStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate = error as {
    statusCode?: unknown;
    code?: unknown;
    output?: { statusCode?: unknown };
  };
  const raw = candidate.output?.statusCode ?? candidate.statusCode ?? candidate.code;
  const num = Number(raw);
  return Number.isInteger(num) ? num : undefined;
}

function mapJoinError(error: unknown, requestId: string): GroupJoinResult {
  const statusCode = getErrorStatusCode(error);
  const rawMessage = error instanceof Error ? error.message.toLowerCase() : '';

  if (statusCode === 410 || rawMessage.includes('gone') || rawMessage.includes('revoked')) {
    return { status: 'REVOKED_LINK', message: 'Invite link sudah dicabut', requestId };
  }
  if (statusCode === 404 || rawMessage.includes('not-found') || rawMessage.includes('expired')) {
    return { status: 'EXPIRED_LINK', message: 'Invite link kedaluwarsa', requestId };
  }
  if (statusCode === 409 || rawMessage.includes('conflict') || rawMessage.includes('already')) {
    return { status: 'ALREADY_MEMBER', message: 'Bot sudah berada di grup', requestId };
  }
  if (
    statusCode === 401 ||
    statusCode === 403 ||
    rawMessage.includes('forbidden') ||
    rawMessage.includes('unauthorized')
  ) {
    return { status: 'UNAUTHORIZED', message: 'Akses tidak diizinkan', requestId };
  }
  if (rawMessage.includes('timed out') || rawMessage.includes('timeout')) {
    return { status: 'TIMEOUT', message: 'Proses melewati batas waktu', requestId };
  }
  if (rawMessage.includes('connection') || rawMessage.includes('closed') || rawMessage.includes('disconnected')) {
    return { status: 'DISCONNECTED', message: 'Session bot terputus', requestId };
  }

  const reason = error instanceof Error && error.message.trim() ? error.message.trim().slice(0, 120) : 'Unknown error';
  return { status: 'FAILED', message: `Gagal bergabung: ${reason}`, requestId };
}

export class GroupJoinService {
  private readonly activeJoinsByBot = new Set<string>();
  private readonly rateLimitHistory = new Map<string, number[]>();

  constructor(private readonly timeoutMs: number = JOIN_TIMEOUT_MS) {}

  private checkRateLimit(userId: string, nowMs = Date.now()): boolean {
    const history = (this.rateLimitHistory.get(userId) ?? []).filter((ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS);
    if (history.length >= RATE_LIMIT_MAX_ATTEMPTS) {
      this.rateLimitHistory.set(userId, history);
      return false;
    }
    history.push(nowMs);
    this.rateLimitHistory.set(userId, history);
    return true;
  }

  async joinGroup(input: {
    readonly userId: string;
    readonly botIdentity: 'master-bot' | 'own-bot';
    readonly ownBotId?: string;
    readonly targetSessionId: string;
    readonly chatId: string;
    readonly messageId: string;
    readonly rawInviteLink: string;
    readonly receivedAt: Date;
    readonly client: GroupInviteClient;
  }): Promise<GroupJoinResult> {
    const requestId = randomUUID();
    const inviteCode = extractWhatsAppInviteCode(input.rawInviteLink);
    if (!inviteCode) {
      return { status: 'INVALID_LINK', message: 'Invite link tidak valid', requestId };
    }

    if (!this.checkRateLimit(input.userId)) {
      return {
        status: 'FAILED',
        message: 'Terlalu banyak percobaan JOIN GRUP. Silakan coba lagi sebentar.',
        requestId,
      };
    }

    if (!input.client.isConnected()) {
      return { status: 'DISCONNECTED', message: 'Session bot terputus', requestId };
    }

    const lockKey = `${input.botIdentity}:${input.targetSessionId}`;
    if (this.activeJoinsByBot.has(lockKey)) {
      return {
        status: 'FAILED',
        message: 'Bot sedang memproses permintaan JOIN GRUP lain. Silakan tunggu sebentar.',
        requestId,
      };
    }

    const context: GroupJoinRequestContext = {
      requestId,
      userId: input.userId,
      botIdentity: input.botIdentity,
      ...(input.ownBotId ? { ownBotId: input.ownBotId } : {}),
      targetSessionId: input.targetSessionId,
      chatId: input.chatId,
      messageId: input.messageId,
      inviteCode,
      receivedAt: input.receivedAt,
      requestStatus: 'PENDING',
    };

    this.activeJoinsByBot.add(lockKey);
    try {
      const execute = async (): Promise<GroupJoinResult> => {
        if (!input.client.isConnected()) {
          return { status: 'DISCONNECTED', message: 'Session bot terputus', requestId };
        }

        const info = await input.client.getGroupInviteInfo(context.inviteCode);
        if (!input.client.isConnected()) {
          return { status: 'DISCONNECTED', message: 'Session bot terputus', requestId };
        }

        const joinedJid = await input.client.acceptGroupInvite(context.inviteCode);
        if (!joinedJid) {
          if (info.joinApprovalMode) {
            return { status: 'PENDING_APPROVAL', message: 'Menunggu persetujuan admin', requestId };
          }
          return {
            status: 'FAILED',
            message: 'Gagal bergabung: tidak ada konfirmasi grup dari WhatsApp',
            requestId,
          };
        }

        return {
          status: 'JOINED',
          message: 'Bot berhasil bergabung',
          groupJid: joinedJid,
          requestId,
        };
      };

      // Keep the per-bot lock until the underlying provider operation settles.
      // The caller may receive TIMEOUT earlier, but a timed-out join must not
      // allow a second join to overlap the still-running WhatsApp operation.
      const operation = execute()
        .then((result) => {
          context.requestStatus = result.status;
          return result;
        })
        .catch((error: unknown) => {
          const mapped = mapJoinError(error, requestId);
          context.requestStatus = mapped.status;
          return mapped;
        })
        .finally(() => {
          this.activeJoinsByBot.delete(lockKey);
        });

      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<GroupJoinResult>((resolve) => {
        timer = setTimeout(() => {
          resolve({ status: 'TIMEOUT', message: 'Proses melewati batas waktu', requestId });
        }, this.timeoutMs);
        timer.unref?.();
      });

      try {
        return await Promise.race([operation, timeoutPromise]);
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    } catch (error) {
      const mapped = mapJoinError(error, requestId);
      context.requestStatus = mapped.status;
      return mapped;
    }
  }
}
