import type { ProviderIdentity } from '@bot-cloud/contracts';

export type OwnedBotConnectionStatus = 'PAIRING' | 'CONNECTED';
export type SharedBotCapability = 'SHARED_PRIVATE' | 'SHARED_GRUP';

export interface OwnedBotRecord {
  readonly id: string;
  readonly userAccountId: string;
  readonly phoneNumber?: string;
  readonly status: OwnedBotConnectionStatus;
  readonly lifecycleVersion?: number;
  readonly providerIdentity?: ProviderIdentity;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Repositories enforce one canonical identity per bot, one OWN BOT per USER,
 * and cascading deletion of every bot-scoped database record.
 */
export interface OwnedBotRepository {
  findByUserAccountId(userAccountId: string): Promise<OwnedBotRecord | undefined>;
  findActiveByPhoneNumber(phoneNumber: string): Promise<OwnedBotRecord | undefined>;
  insert(record: OwnedBotRecord): Promise<void>;
  update(
    record: OwnedBotRecord,
    expectedLifecycleVersion?: number,
    expectedStatus?: OwnedBotConnectionStatus,
  ): Promise<void>;
  /**
   * Supply userAccountId for request-scoped deletion. Omit it only for trusted
   * internal lifecycle cleanup that already holds canonical bot ownership.
   */
  deleteByBotId(botId: string, userAccountId?: string): Promise<void>;
}

export interface OwnedBotIdGenerator {
  generate(): string;
}

export interface OwnedBotServiceOptions {
  readonly repository: OwnedBotRepository;
  readonly idGenerator: OwnedBotIdGenerator;
}

/**
 * The catalog is intentionally broader than the initial rollout.
 * SHARED_PRIVATE is modeled now but remains unavailable until separately enabled.
 */
export class SharedCapabilityCatalog {
  private readonly enabledCapabilities: ReadonlySet<SharedBotCapability>;

  constructor(enabledCapabilities: readonly SharedBotCapability[] = ['SHARED_GRUP']) {
    this.enabledCapabilities = new Set(enabledCapabilities);
  }

  isEnabled(capability: SharedBotCapability): boolean {
    return this.enabledCapabilities.has(capability);
  }

  listEnabled(): readonly SharedBotCapability[] {
    return [...this.enabledCapabilities];
  }

  assertEnabled(capability: SharedBotCapability): void {
    if (!this.isEnabled(capability)) {
      throw new Error(`Shared capability "${capability}" is not enabled.`);
    }
  }
}

/**
 * OWN BOT logical lifecycle. Transport interruption is deliberately not a
 * persisted lifecycle transition; only permanent revocation deletes the bot.
 */
export class OwnedBotService {
  constructor(private readonly options: OwnedBotServiceOptions) {}

  async requestPairing(input: {
    readonly userAccountId: string;
    readonly phoneNumber?: string;
    readonly now?: Date;
  }): Promise<OwnedBotRecord> {
    const userAccountId = input.userAccountId.trim();
    if (!userAccountId) throw new Error('User account ID is required.');

    const phoneNumber = input.phoneNumber?.trim();
    if (phoneNumber !== undefined && !/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
      throw new Error('Phone number must use E.164 format.');
    }

    const existing = await this.options.repository.findByUserAccountId(userAccountId);
    if (existing) {
      throw new Error('This user already has an OWN BOT. Revoke it before creating a new lifecycle.');
    }

    const numberOwner = phoneNumber ? await this.options.repository.findActiveByPhoneNumber(phoneNumber) : undefined;
    if (numberOwner) throw new Error('This WhatsApp number is already assigned to another OWN BOT.');

    const now = input.now ?? new Date();
    const record: OwnedBotRecord = {
      id: this.options.idGenerator.generate(),
      userAccountId,
      ...(phoneNumber !== undefined ? { phoneNumber } : {}),
      status: 'PAIRING',
      lifecycleVersion: 0,
      createdAt: now,
      updatedAt: now,
    };
    await this.options.repository.insert(record);
    return record;
  }

  async markConnected(input: {
    readonly botId?: string;
    readonly userAccountId: string;
    readonly providerIdentity: ProviderIdentity;
    /** Phone number resolved and verified by the completed WhatsApp pairing flow. */
    readonly verifiedPhoneNumber: string;
    readonly expectedLifecycleVersion?: number;
    readonly now?: Date;
  }): Promise<OwnedBotRecord> {
    const existing = await this.requireOwnedBot(input.userAccountId);
    if (input.botId && existing.id !== input.botId) {
      throw new Error('OWN BOT session does not match the requested user account.');
    }
    if (existing.status === 'CONNECTED') {
      if (
        existing.providerIdentity?.provider === input.providerIdentity.provider &&
        existing.providerIdentity?.kind === input.providerIdentity.kind &&
        existing.providerIdentity?.value === input.providerIdentity.value &&
        existing.phoneNumber === input.verifiedPhoneNumber
      )
        return existing;
      throw new Error('OWN BOT is already connected to a different provider identity.');
    }
    if (existing.status !== 'PAIRING') {
      throw new Error('OWN BOT must be in PAIRING state before it can connect.');
    }
    if (input.providerIdentity.provider !== 'baileys' || !input.providerIdentity.value.trim()) {
      throw new Error('A valid Baileys provider identity is required.');
    }
    if (existing.phoneNumber && input.verifiedPhoneNumber !== existing.phoneNumber) {
      throw new Error('The paired WhatsApp number does not match the requested OWN BOT number.');
    }

    const record: OwnedBotRecord = {
      id: existing.id,
      userAccountId: existing.userAccountId,
      phoneNumber: input.verifiedPhoneNumber,
      status: 'CONNECTED',
      ...(existing.lifecycleVersion !== undefined ? { lifecycleVersion: existing.lifecycleVersion } : {}),
      providerIdentity: input.providerIdentity,
      createdAt: existing.createdAt,
      updatedAt: input.now ?? new Date(),
    };
    await this.options.repository.update(
      record,
      input.expectedLifecycleVersion ?? existing.lifecycleVersion ?? 0,
      'PAIRING',
    );
    return record;
  }

  async abandonPairing(input: { readonly userAccountId: string; readonly botId: string }): Promise<void> {
    const existing = await this.options.repository.findByUserAccountId(input.userAccountId);
    if (!existing) return;
    if (existing.id !== input.botId) {
      throw new Error('Unauthorized: OWN BOT does not belong to this user.');
    }
    if (existing.status !== 'PAIRING') {
      throw new Error('Only an unpaired OWN BOT request may be abandoned.');
    }
    await this.options.repository.deleteByBotId(existing.id, input.userAccountId);
  }

  async revoke(input: { readonly userAccountId: string; readonly botId: string }): Promise<void> {
    const userAccountId = input.userAccountId.trim();
    if (!userAccountId) throw new Error('User account ID is required.');
    const existing = await this.options.repository.findByUserAccountId(userAccountId);
    if (!existing) return;
    if (existing.id !== input.botId) {
      throw new Error('Unauthorized: OWN BOT does not belong to this user.');
    }
    await this.options.repository.deleteByBotId(existing.id, userAccountId);
  }

  private async requireOwnedBot(userAccountId: string): Promise<OwnedBotRecord> {
    const normalizedId = userAccountId.trim();
    if (!normalizedId) throw new Error('User account ID is required.');
    const record = await this.options.repository.findByUserAccountId(normalizedId);
    if (!record) throw new Error('OWN BOT was not found for this user.');
    return record;
  }
}
