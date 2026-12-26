import { and, eq, ne } from 'drizzle-orm';
import type { ProviderIdentityKind } from '@bot-cloud/contracts';

import { ownedBotConnection } from '../schema/owned-bot.js';
import type { DatabaseClient } from './types.js';

export interface OwnedBotRow {
  readonly id: string;
  readonly userAccountId: string;
  readonly phoneNumber: string;
  readonly status: 'PAIRING' | 'CONNECTED' | 'DISCONNECTED';
  readonly providerIdentity?: {
    readonly provider: 'baileys';
    readonly kind: ProviderIdentityKind;
    readonly value: string;
  };
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly disconnectedAt?: Date;
}

function toRecord(row: typeof ownedBotConnection.$inferSelect): OwnedBotRow {
  return {
    id: row.id,
    userAccountId: row.userAccountId,
    phoneNumber: row.phoneNumber,
    status: row.status,
    ...(row.providerIdentityProvider && row.providerIdentityKind && row.providerIdentityValue
      ? {
          providerIdentity: {
            provider: 'baileys',
            kind: row.providerIdentityKind as ProviderIdentityKind,
            value: row.providerIdentityValue,
          },
        }
      : {}),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...(row.disconnectedAt ? { disconnectedAt: row.disconnectedAt } : {}),
  };
}

export class DrizzleOwnedBotRepository {
  constructor(private readonly db: DatabaseClient) {}

  async findByUserAccountId(userAccountId: string): Promise<OwnedBotRow | undefined> {
    const rows = await this.db
      .select()
      .from(ownedBotConnection)
      .where(eq(ownedBotConnection.userAccountId, userAccountId))
      .limit(1);
    return rows[0] ? toRecord(rows[0]) : undefined;
  }

  async findActiveByPhoneNumber(phoneNumber: string): Promise<OwnedBotRow | undefined> {
    const rows = await this.db
      .select()
      .from(ownedBotConnection)
      .where(and(eq(ownedBotConnection.phoneNumber, phoneNumber), ne(ownedBotConnection.status, 'DISCONNECTED')))
      .limit(1);
    return rows[0] ? toRecord(rows[0]) : undefined;
  }

  async insert(record: OwnedBotRow): Promise<void> {
    await this.db.insert(ownedBotConnection).values({
      id: record.id,
      userAccountId: record.userAccountId,
      phoneNumber: record.phoneNumber,
      status: record.status,
      providerIdentityProvider: record.providerIdentity?.provider ?? null,
      providerIdentityKind: record.providerIdentity?.kind ?? null,
      providerIdentityValue: record.providerIdentity?.value ?? null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      disconnectedAt: record.disconnectedAt ?? null,
    });
  }

  async update(record: OwnedBotRow): Promise<void> {
    await this.db
      .update(ownedBotConnection)
      .set({
        phoneNumber: record.phoneNumber,
        status: record.status,
        providerIdentityProvider: record.providerIdentity?.provider ?? null,
        providerIdentityKind: record.providerIdentity?.kind ?? null,
        providerIdentityValue: record.providerIdentity?.value ?? null,
        updatedAt: record.updatedAt,
        disconnectedAt: record.disconnectedAt ?? null,
      })
      .where(eq(ownedBotConnection.id, record.id));
  }
}
