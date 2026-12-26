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
}

export interface ManagedBotSession {
  readonly botId: string;
  readonly status: BotSessionStatus;
  readonly sender?: BotOutboundSender;
}

export interface BotSessionAdapter {
  startSession(botId: string): Promise<BotOutboundSender>;
  stopSession(botId: string): Promise<void>;
  startPairing(botId: string, method: PairingMethod, phoneNumber?: string): Promise<void>;
  cancelPairing(botId: string): Promise<void>;
}

/**
 * Manages independent per-botId WhatsApp sessions and dual-method pairing lifecycles.
 * Transport-agnostic: delegates socket operations to BotSessionAdapter.
 */
export class OwnedBotSessionManager {
  private readonly sessions = new Map<string, ManagedBotSession>();
  private readonly pairings = new Map<string, PairingSessionRecord>();
  private readonly pendingOperations = new Set<string>();

  constructor(private readonly adapter: BotSessionAdapter) {}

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
      this.sessions.set(botId, { botId, status: 'CONNECTED', sender });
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

  async handleAuthFailure(botId: string): Promise<void> {
    await this.adapter.stopSession(botId);
    this.sessions.set(botId, { botId, status: 'AUTH_FAILED' });
  }

  async startPairing(input: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly method: PairingMethod;
    readonly phoneNumber?: string;
    readonly expiresAt: Date;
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
    };
    this.pairings.set(input.botId, record);

    try {
      await this.adapter.startPairing(input.botId, input.method, input.phoneNumber);
      return record;
    } catch (error) {
      this.pairings.set(input.botId, { ...record, status: 'FAILED' });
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
      throw new Error(`Pairing session for bot "${botId}" has expired.`);
    }
    const completed: PairingSessionRecord = { ...existing, status: 'COMPLETED' };
    this.pairings.set(botId, completed);
    return completed;
  }

  async cancelPairing(botId: string): Promise<PairingSessionRecord> {
    const existing = this.pairings.get(botId);
    if (!existing || existing.status !== 'PENDING') {
      throw new Error(`No pending pairing session for bot "${botId}".`);
    }
    await this.adapter.cancelPairing(botId);
    const cancelled: PairingSessionRecord = { ...existing, status: 'CANCELLED' };
    this.pairings.set(botId, cancelled);
    return cancelled;
  }
}
