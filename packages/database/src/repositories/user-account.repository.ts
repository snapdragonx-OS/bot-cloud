import { and, eq } from 'drizzle-orm';
import type { BotCloudRole, ProviderIdentity, SupportedLocale } from '@bot-cloud/contracts';

import { userAccounts, userIdentities } from '../schema/user-account.js';
import type { DatabaseClient } from './types.js';

export interface UserAccountRecord {
  readonly id: string;
  readonly role: BotCloudRole;
  readonly locale?: SupportedLocale;
  readonly enrolledAt?: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

function toUserAccount(row: typeof userAccounts.$inferSelect): UserAccountRecord {
  return {
    id: row.id,
    role: row.role,
    ...(row.locale ? { locale: row.locale } : {}),
    ...(row.enrolledAt ? { enrolledAt: row.enrolledAt } : {}),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleUserAccountRepository {
  constructor(private readonly db: DatabaseClient) {}

  async findByIdentity(identity: ProviderIdentity): Promise<UserAccountRecord | undefined> {
    const rows = await this.db
      .select({ account: userAccounts })
      .from(userIdentities)
      .innerJoin(userAccounts, eq(userIdentities.userAccountId, userAccounts.id))
      .where(
        and(
          eq(userIdentities.provider, identity.provider),
          eq(userIdentities.kind, identity.kind),
          eq(userIdentities.value, identity.value),
        ),
      )
      .limit(1);

    return rows[0] ? toUserAccount(rows[0].account) : undefined;
  }

  async createWithIdentity(input: {
    readonly id: string;
    readonly identityId: string;
    readonly identity: ProviderIdentity;
    readonly role?: BotCloudRole;
    readonly locale?: SupportedLocale;
    readonly now?: Date;
  }): Promise<UserAccountRecord> {
    const now = input.now ?? new Date();
    const role = input.role ?? 'USER';

    await this.db.transaction(async (tx) => {
      await tx.insert(userAccounts).values({
        id: input.id,
        role,
        locale: input.locale ?? null,
        enrolledAt: null,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(userIdentities).values({
        id: input.identityId,
        userAccountId: input.id,
        provider: input.identity.provider,
        kind: input.identity.kind,
        value: input.identity.value,
        createdAt: now,
      });
    });

    return {
      id: input.id,
      role,
      ...(input.locale ? { locale: input.locale } : {}),
      createdAt: now,
      updatedAt: now,
    };
  }

  async updateLocale(userAccountId: string, locale: SupportedLocale, now: Date = new Date()): Promise<void> {
    await this.db.update(userAccounts).set({ locale, updatedAt: now }).where(eq(userAccounts.id, userAccountId));
  }

  /**
   * Permanently deletes the account and all FK-cascaded identities/bot data.
   * The caller must stop and revoke any active OWN BOT runtime before invoking.
   */
  async deleteById(userAccountId: string): Promise<void> {
    await this.db.delete(userAccounts).where(eq(userAccounts.id, userAccountId));
  }

  async markEnrolled(userAccountId: string, now: Date = new Date()): Promise<void> {
    await this.db
      .update(userAccounts)
      .set({ enrolledAt: now, updatedAt: now })
      .where(eq(userAccounts.id, userAccountId));
  }
}
