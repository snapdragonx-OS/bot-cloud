import type { BotOutboundSender } from '@bot-cloud/contracts';

export type PairingMethod = 'QR_CODE' | 'PAIRING_CODE';
export type PairingSessionStatus = 'PENDING' | 'COMPLETED' | 'EXPIRED' | 'CANCELLED' | 'FAILED';
export type BotSessionStatus = 'STARTING' | 'CONNECTED' | 'DISCONNECTED' | 'STOPPED' | 'AUTH_FAILED';

export interface PairingSessionRecord {
  readonly botId: string;
  readonly userAccountId: string;
  readonly method: PairingMethod;
  readonly status: PairingSessionStatus;
  readonly expiresAt: Date;
  readonly lifecycleVersion?: number;
}

export interface ManagedBotSession {
  readonly botId: string;
  readonly status: BotSessionStatus;
  readonly sender?: BotOutboundSender;
}

export interface BotSessionAdapter {
  startSession(botId: string): Promise<BotOutboundSender>;
  stopSession(botId: string): Promise<void>;
  /** Permanently clears adapter-owned generation/cache state for a deleted bot identity. */
  disposeSession?(botId: string): Promise<void>;
  startPairing(botId: string, method: PairingMethod, phoneNumber?: string): Promise<void>;
  cancelPairing(botId: string): Promise<void>;
}

export interface PairingLifecycleHooks {
  readonly onExpired?: (pairing: PairingSessionRecord) => Promise<void>;
  readonly onError?: (error: unknown, pairing: PairingSessionRecord) => void;
}

/**
 * Manages independent per-botId WhatsApp sessions and dual-method pairing lifecycles.
 * Transport-agnostic: delegates socket operations to BotSessionAdapter.
 */
export class OwnedBotSessionManager {
  private readonly sessions = new Map<string, ManagedBotSession>();
  private readonly pairings = new Map<string, PairingSessionRecord>();
  private readonly pendingOperations = new Set<string>();
  private readonly expiryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly pairingGenerations = new Map<string, number>();

  constructor(
    private readonly adapter: BotSessionAdapter,
    private readonly pairingHooks: PairingLifecycleHooks = {},
  ) {}

  getSession(botId: string): ManagedBotSession | undefined {
    return this.sessions.get(botId);
  }

  getSender(botId: string): BotOutboundSender | undefined {
    return this.sessions.get(botId)?.sender;
  }

  getPairing(botId: string): PairingSessionRecord | undefined {
    return this.pairings.get(botId);
  }

  async startSession(botId: string): Promise<BotOutboundSender> {
    if (!botId.trim()) throw new Error('botId is required.');
    if (this.pendingOperations.has(botId)) {
      throw new Error(`Session operation already in progress for bot "${botId}".`);
    }

    const existing = this.sessions.get(botId);
    if (existing && (existing.status === 'STARTING' || existing.status === 'CONNECTED')) {
      throw new Error(`Bot "${botId}" already has an active session.`);
    }

    this.pendingOperations.add(botId);
    this.sessions.set(botId, { botId, status: 'STARTING' });
    try {
      const sender = await this.adapter.startSession(botId);
      if (sender.botId !== botId) {
        throw new Error(`Cross-bot sender mismatch: expected "${botId}", got "${sender.botId}".`);
      }
      this.sessions.set(botId, { botId, status: 'STARTING', sender });
      return sender;
    } catch (error) {
      this.sessions.set(botId, { botId, status: 'DISCONNECTED' });
      throw error;
    } finally {
      this.pendingOperations.delete(botId);
    }
  }

  async stopSession(botId: string): Promise<void> {
    if (this.pendingOperations.has(botId)) {
      throw new Error(`Session operation already in progress for bot "${botId}".`);
    }
    this.pendingOperations.add(botId);
    try {
      await this.adapter.stopSession(botId);
      this.sessions.set(botId, { botId, status: 'STOPPED' });
    } finally {
      this.pendingOperations.delete(botId);
    }
  }

  async reconnectSession(botId: string): Promise<BotOutboundSender> {
    await this.stopSession(botId);
    return this.startSession(botId);
  }

  /** Permanently disposes in-memory session/pairing state after revocation or abandoned pairing. */
  async disposeSession(botId: string): Promise<void> {
    if (this.pendingOperations.has(botId)) {
      throw new Error(`Session operation already in progress for bot "${botId}".`);
    }
    this.pendingOperations.add(botId);
    try {
      if (this.adapter.disposeSession) await this.adapter.disposeSession(botId);
      else await this.adapter.stopSession(botId);

      // Only remove logical session/pairing state after the adapter confirms
      // transport disposal. A close failure must remain retryable and must not
      // be represented as a completed revocation.
      this.sessions.delete(botId);
      this.pairings.delete(botId);
      this.clearExpiry(botId);
      this.pairingGenerations.delete(botId);
    } finally {
      this.pendingOperations.delete(botId);
    }
  }

  async handleAuthFailure(botId: string): Promise<void> {
    if (this.pendingOperations.has(botId)) {
      throw new Error(`Session operation already in progress for bot "${botId}".`);
    }
    this.pendingOperations.add(botId);
    try {
      await this.adapter.stopSession(botId);
      this.sessions.set(botId, { botId, status: 'AUTH_FAILED' });
      this.clearExpiry(botId);
    } finally {
      this.pendingOperations.delete(botId);
    }
  }

  async startPairing(input: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly method: PairingMethod;
    readonly phoneNumber?: string;
    readonly expiresAt: Date;
    readonly lifecycleVersion?: number;
  }): Promise<PairingSessionRecord> {
    const existing = this.pairings.get(input.botId);
    if (existing && existing.status === 'PENDING') {
      throw new Error(`Pairing already in progress for bot "${input.botId}".`);
    }
    if (input.method === 'PAIRING_CODE' && !input.phoneNumber?.trim()) {
      throw new Error('Phone number is required for PAIRING_CODE method.');
    }

    const record: PairingSessionRecord = {
      botId: input.botId,
      userAccountId: input.userAccountId,
      method: input.method,
      status: 'PENDING',
      expiresAt: input.expiresAt,
      ...(input.lifecycleVersion !== undefined ? { lifecycleVersion: input.lifecycleVersion } : {}),
    };
    this.pairings.set(input.botId, record);
    const generation = (this.pairingGenerations.get(input.botId) ?? 0) + 1;
    this.pairingGenerations.set(input.botId, generation);
    this.expiryTimers.set(
      input.botId,
      setTimeout(
        () => {
          if (this.pairingGenerations.get(input.botId) !== generation) return;
          const current = this.pairings.get(input.botId);
          if (current?.status !== 'PENDING') return;
          const expired = { ...current, status: 'EXPIRED' as const };
          this.pairings.set(input.botId, expired);
          this.clearExpiry(input.botId);
          void this.adapter.cancelPairing(input.botId).catch((error) => this.pairingHooks.onError?.(error, expired));
          const expiryOperation = this.pairingHooks.onExpired?.(expired);
          if (expiryOperation) void expiryOperation.catch((error) => this.pairingHooks.onError?.(error, expired));
        },
        Math.max(0, input.expiresAt.getTime() - Date.now()),
      ),
    );

    try {
      await this.adapter.startPairing(input.botId, input.method, ...(input.phoneNumber ? [input.phoneNumber] : []));
      const current = this.pairings.get(input.botId);
      if (!current || current.status !== 'PENDING') {
        throw new Error(`Pairing session for bot "${input.botId}" is no longer active.`);
      }
      return record;
    } catch (error) {
      if (this.pairings.get(input.botId)?.status === 'PENDING') {
        this.pairings.set(input.botId, { ...record, status: 'FAILED' });
        this.clearExpiry(input.botId);
      }
      throw error;
    }
  }

  completePairing(botId: string, now: Date = new Date()): PairingSessionRecord {
    const existing = this.pairings.get(botId);
    if (!existing || existing.status !== 'PENDING') {
      throw new Error(`No pending pairing session for bot "${botId}".`);
    }
    if (existing.expiresAt.getTime() <= now.getTime()) {
      const expired: PairingSessionRecord = { ...existing, status: 'EXPIRED' };
      this.pairings.set(botId, expired);
      this.clearExpiry(botId);
      throw new Error(`Pairing session for bot "${botId}" has expired.`);
    }
    const completed: PairingSessionRecord = { ...existing, status: 'COMPLETED' };
    this.pairings.set(botId, completed);
    this.clearExpiry(botId);
    return completed;
  }

  setPairingLifecycleVersion(botId: string, lifecycleVersion: number): void {
    const existing = this.pairings.get(botId);
    if (!existing || existing.status !== 'PENDING') return;
    this.pairings.set(botId, { ...existing, lifecycleVersion });
  }

  async cancelPairing(botId: string): Promise<PairingSessionRecord> {
    const existing = this.pairings.get(botId);
    if (!existing || existing.status !== 'PENDING') {
      throw new Error(`No pending pairing session for bot "${botId}".`);
    }
    await this.adapter.cancelPairing(botId);
    const cancelled: PairingSessionRecord = { ...existing, status: 'CANCELLED' };
    this.pairings.set(botId, cancelled);
    this.clearExpiry(botId);
    return cancelled;
  }

  failPairing(botId: string): PairingSessionRecord | undefined {
    const existing = this.pairings.get(botId);
    if (!existing || existing.status !== 'PENDING') return existing;
    const failed: PairingSessionRecord = { ...existing, status: 'FAILED' };
    this.pairings.set(botId, failed);
    this.clearExpiry(botId);
    return failed;
  }

  markConnected(botId: string, sender?: BotOutboundSender): void {
    const existing = this.sessions.get(botId);
    const actualSender = sender ?? existing?.sender;
    if (!actualSender || actualSender.botId !== botId) throw new Error(`No valid session sender for "${botId}".`);
    if (existing?.status === 'CONNECTED') return;
    this.sessions.set(botId, { botId, status: 'CONNECTED', sender: actualSender });
  }

  markDisconnected(botId: string): void {
    const existing = this.sessions.get(botId);
    this.sessions.set(botId, {
      botId,
      status: 'DISCONNECTED',
      ...(existing?.sender ? { sender: existing.sender } : {}),
    });
  }

  private clearExpiry(botId: string): void {
    const timer = this.expiryTimers.get(botId);
    if (timer) clearTimeout(timer);
    this.expiryTimers.delete(botId);
    this.pairingGenerations.set(botId, (this.pairingGenerations.get(botId) ?? 0) + 1);
  }
}
