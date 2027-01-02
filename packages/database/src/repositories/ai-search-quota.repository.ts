import { lt, sql } from 'drizzle-orm';

import { aiSearchQuotas } from '../schema/ai-search-quota.js';
import type { DatabaseClient } from './types.js';

export const MAX_POSTGRES_SEARCH_PER_UTC_DAY = 10;

export interface PostgresSearchQuotaResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly utcDay: string;
}

export class DrizzleAiSearchQuotaRepository {
  constructor(
    private readonly db: DatabaseClient,
    private readonly maxPerDay: number = MAX_POSTGRES_SEARCH_PER_UTC_DAY,
  ) {}

  async tryConsume(groupId: string, now: Date = new Date()): Promise<PostgresSearchQuotaResult> {
    const normalizedGroupId = groupId.trim();
    if (!normalizedGroupId) {
      throw new Error('Group ID is required for search quota accounting.');
    }
    const utcDay = now.toISOString().slice(0, 10);

    const rows = await this.db
      .insert(aiSearchQuotas)
      .values({
        groupId: normalizedGroupId,
        utcDay,
        count: 1,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [aiSearchQuotas.groupId, aiSearchQuotas.utcDay],
        set: {
          count: sql`${aiSearchQuotas.count} + 1`,
          updatedAt: now,
        },
        where: lt(aiSearchQuotas.count, this.maxPerDay),
      })
      .returning({ count: aiSearchQuotas.count });

    const updated = rows[0];
    if (!updated) {
      return { allowed: false, remaining: 0, utcDay };
    }
    return {
      allowed: true,
      remaining: Math.max(0, this.maxPerDay - updated.count),
      utcDay,
    };
  }
}
