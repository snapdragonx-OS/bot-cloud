import type { ProviderIdentity } from '@bot-cloud/contracts';

export type OwnedBotConnectionStatus = 'PAIRING' | 'CONNECTED' | 'DISCONNECTED';
export type SharedBotCapability = 'SHARED_PRIVATE' | 'SHARED_GRUP';

export interface OwnedBotRecord {
  readonly id: string;
  readonly userAccountId: string;
  readonly phoneNumber: string;
  readonly status: OwnedBotConnectionStatus;
  readonly providerIdentity?: ProviderIdentity;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly disconnectedAt?: Date;
}

/**
 * Production repositories must enforce active phone-number uniqueness and
 * one-record-per-user constraints atomically (for example with PostgreSQL
 * unique indexes/transactions). The service-level checks are not a substitute
 * for database concurrency control.
 */
export interface OwnedBotRepository {
  findByUserAccountId(userAccountId: string): Promise<OwnedBotRecord | undefined>;
  findActiveByPhoneNumber(phoneNumber: string): Promise<OwnedBotRecord | undefined>;
  insert(record: OwnedBotRecord): Promise<void>;
  update(record: OwnedBotRecord): Promise<void>;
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
 * Own Bot lifecycle domain service.
 *
 * Pairing itself is performed by the WhatsApp transport adapter. The adapter
 * may call markConnected only after it has confirmed a successful, user-
 * authorized linked-device pairing. A phone number supplied in chat is not
 * proof of ownership and must never be sufficient to connect a session.
 */
export class OwnedBotService {
  constructor(private readonly options: OwnedBotServiceOptions) {}

  async requestPairing(input: {
    readonly userAccountId: string;
    readonly phoneNumber: string;
    readonly now?: Date;
  }): Promise<OwnedBotRecord> {
    const userAccountId = input.userAccountId.trim();
    if (!userAccountId) throw new Error('User account ID is required.');

    const phoneNumber = input.phoneNumber.trim();
    if (!/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
      throw new Error('Phone number must use E.164 format.');
    }

    const existing = await this.options.repository.findByUserAccountId(userAccountId);
    if (existing) {
      if (existing.phoneNumber !== phoneNumber) {
        throw new Error('A user may have only one OWN BOT number in the initial release.');
      }
      if (existing.status !== 'DISCONNECTED') {
        throw new Error('This user already has an OWN BOT connection or pairing request.');
      }
    }

    const numberOwner = await this.options.repository.findActiveByPhoneNumber(phoneNumber);
    if (numberOwner && numberOwner.userAccountId !== userAccountId) {
      throw new Error('This WhatsApp number is already assigned to another user.');
    }

    const now = input.now ?? new Date();
    const record: OwnedBotRecord = {
      id: existing?.id ?? this.options.idGenerator.generate(),
      userAccountId,
      phoneNumber,
      status: 'PAIRING',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    if (existing) await this.options.repository.update(record);
    else await this.options.repository.insert(record);

    return record;
  }

  async markConnected(input: {
    readonly userAccountId: string;
    readonly providerIdentity: ProviderIdentity;
    /** Phone number resolved and verified by the completed WhatsApp pairing flow. */
    readonly verifiedPhoneNumber: string;
    readonly now?: Date;
  }): Promise<OwnedBotRecord> {
    const existing = await this.requireOwnedBot(input.userAccountId);
    if (existing.status !== 'PAIRING') {
      throw new Error('OWN BOT must be in PAIRING state before it can connect.');
    }
    if (input.providerIdentity.provider !== 'baileys' || !input.providerIdentity.value.trim()) {
      throw new Error('A valid Baileys provider identity is required.');
    }
    if (input.verifiedPhoneNumber !== existing.phoneNumber) {
      throw new Error('The paired WhatsApp number does not match the requested OWN BOT number.');
    }

    const record: OwnedBotRecord = {
      id: existing.id,
      userAccountId: existing.userAccountId,
      phoneNumber: existing.phoneNumber,
      status: 'CONNECTED',
      providerIdentity: input.providerIdentity,
      createdAt: existing.createdAt,
      updatedAt: input.now ?? new Date(),
    };
    await this.options.repository.update(record);
    return record;
  }

  async disconnect(input: { readonly userAccountId: string; readonly now?: Date }): Promise<OwnedBotRecord> {
    const existing = await this.requireOwnedBot(input.userAccountId);
    const now = input.now ?? new Date();
    if (existing.status === 'DISCONNECTED') return existing;

    const record: OwnedBotRecord = {
      id: existing.id,
      userAccountId: existing.userAccountId,
      phoneNumber: existing.phoneNumber,
      status: 'DISCONNECTED',
      createdAt: existing.createdAt,
      updatedAt: now,
      disconnectedAt: now,
    };
    await this.options.repository.update(record);
    return record;
  }

  private async requireOwnedBot(userAccountId: string): Promise<OwnedBotRecord> {
    const normalizedId = userAccountId.trim();
    if (!normalizedId) throw new Error('User account ID is required.');
    const record = await this.options.repository.findByUserAccountId(normalizedId);
    if (!record) throw new Error('OWN BOT was not found for this user.');
    return record;
  }
}
