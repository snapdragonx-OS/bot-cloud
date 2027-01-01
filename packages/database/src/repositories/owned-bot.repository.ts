import { and, eq, sql } from 'drizzle-orm';
import type { ProviderIdentityKind } from '@bot-cloud/contracts';

import { botIdentities } from '../schema/bot-identity.js';
import { ownedBotConnection } from '../schema/owned-bot.js';
import type { DatabaseClient } from './types.js';

export interface OwnedBotRow {
  readonly id: string;
  readonly userAccountId: string;
  readonly phoneNumber?: string;
  readonly status: 'PAIRING' | 'CONNECTED';
  readonly lifecycleVersion?: number;
  readonly providerIdentity?: {
    readonly provider: 'baileys';
    readonly kind: ProviderIdentityKind;
    readonly value: string;
  };
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export type OwnedBotLifecycleConflictReason = 'VERSION_MISMATCH' | 'STATUS_MISMATCH' | 'NOT_FOUND';

export class OwnedBotLifecycleConflictError extends Error {
  readonly reason: OwnedBotLifecycleConflictReason;

  constructor(reason: OwnedBotLifecycleConflictReason, botId: string) {
    super(`OWN BOT lifecycle conflict (${reason}) for "${botId}".`);
    this.name = 'OwnedBotLifecycleConflictError';
    this.reason = reason;
  }
}

export function isOwnedBotLifecycleConflict(error: unknown): error is OwnedBotLifecycleConflictError {
  return error instanceof OwnedBotLifecycleConflictError;
}

function toRecord(row: typeof ownedBotConnection.$inferSelect): OwnedBotRow {
  return {
    id: row.id,
    userAccountId: row.userAccountId,
    ...(row.phoneNumber ? { phoneNumber: row.phoneNumber } : {}),
    status: row.status,
    lifecycleVersion: row.lifecycleVersion,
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
      .where(eq(ownedBotConnection.phoneNumber, phoneNumber))
      .limit(1);
    return rows[0] ? toRecord(rows[0]) : undefined;
  }

  async listByStatus(status: 'PAIRING' | 'CONNECTED'): Promise<readonly OwnedBotRow[]> {
    const rows = await this.db.select().from(ownedBotConnection).where(eq(ownedBotConnection.status, status));
    return rows.map(toRecord);
  }

  async claimLifecycleVersion(botId: string): Promise<number> {
    const rows = await this.db
      .update(ownedBotConnection)
      .set({ lifecycleVersion: sql`${ownedBotConnection.lifecycleVersion} + 1` })
      .where(eq(ownedBotConnection.id, botId))
      .returning({ lifecycleVersion: ownedBotConnection.lifecycleVersion });
    const lifecycleVersion = rows[0]?.lifecycleVersion;
    if (lifecycleVersion === undefined) throw new OwnedBotLifecycleConflictError('NOT_FOUND', botId);
    return lifecycleVersion;
  }

  async insert(record: OwnedBotRow): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(botIdentities).values({
        id: record.id,
        kind: 'OWN',
        ownerUserAccountId: record.userAccountId,
        createdAt: record.createdAt,
      });
      await tx.insert(ownedBotConnection).values({
        id: record.id,
        userAccountId: record.userAccountId,
        phoneNumber: record.phoneNumber ?? null,
        status: record.status,
        lifecycleVersion: record.lifecycleVersion ?? 0,
        providerIdentityProvider: record.providerIdentity?.provider ?? null,
        providerIdentityKind: record.providerIdentity?.kind ?? null,
        providerIdentityValue: record.providerIdentity?.value ?? null,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      });
    });
  }

  /**
   * Owner-scoped deletion for request paths. The account ownership predicate is
   * part of the DELETE itself, so a stale lookup cannot authorize another
   * tenant's bot deletion.
   */
  async deleteByUserAccountId(userAccountId: string, botId: string): Promise<boolean> {
    const rows = await this.db
      .delete(botIdentities)
      .where(and(eq(botIdentities.id, botId), eq(botIdentities.ownerUserAccountId, userAccountId)))
      .returning({ id: botIdentities.id });
    return rows.length > 0;
  }

  /**
   * Deletes a canonical OWN BOT identity. Request paths must supply the owning
   * account so ownership is enforced by the DELETE predicate itself. Omitting
   * userAccountId is reserved for trusted internal lifecycle cleanup.
   */
  async deleteByBotId(botId: string, userAccountId?: string): Promise<void> {
    if (userAccountId !== undefined) {
      await this.deleteByUserAccountId(userAccountId, botId);
      return;
    }
    await this.db.delete(botIdentities).where(eq(botIdentities.id, botId));
  }

  async update(
    record: OwnedBotRow,
    expectedLifecycleVersion = record.lifecycleVersion ?? 0,
    expectedStatus = record.status,
  ): Promise<void> {
    const rows = await this.db
      .update(ownedBotConnection)
      .set({
        phoneNumber: record.phoneNumber ?? null,
        status: record.status,
        lifecycleVersion: record.lifecycleVersion ?? expectedLifecycleVersion,
        providerIdentityProvider: record.providerIdentity?.provider ?? null,
        providerIdentityKind: record.providerIdentity?.kind ?? null,
        providerIdentityValue: record.providerIdentity?.value ?? null,
        updatedAt: record.updatedAt,
      })
      .where(
        and(
          eq(ownedBotConnection.id, record.id),
          eq(ownedBotConnection.userAccountId, record.userAccountId),
          eq(ownedBotConnection.lifecycleVersion, expectedLifecycleVersion),
          eq(ownedBotConnection.status, expectedStatus),
        ),
      )
      .returning({ id: ownedBotConnection.id });
    if (rows.length === 0) {
      const current = await this.db
        .select({ lifecycleVersion: ownedBotConnection.lifecycleVersion, status: ownedBotConnection.status })
        .from(ownedBotConnection)
        .where(eq(ownedBotConnection.id, record.id))
        .limit(1);
      if (!current[0]) throw new OwnedBotLifecycleConflictError('NOT_FOUND', record.id);
      if (current[0].lifecycleVersion !== expectedLifecycleVersion) {
        throw new OwnedBotLifecycleConflictError('VERSION_MISMATCH', record.id);
      }
      throw new OwnedBotLifecycleConflictError('STATUS_MISMATCH', record.id);
    }
  }
}
