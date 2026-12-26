import { and, eq } from 'drizzle-orm';

import { groupConfigs } from '../schema/group-config.js';
import type { DatabaseClient } from './types.js';

export interface GroupConfigRecord {
  readonly id: string;
  readonly botId: string;
  readonly groupJid: string;
  readonly enabled: boolean;
  readonly settings: Record<string, unknown>;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class DrizzleGroupConfigRepository {
  constructor(private readonly db: DatabaseClient) {}

  async findByBotAndGroup(botId: string, groupJid: string): Promise<GroupConfigRecord | undefined> {
    const rows = await this.db
      .select()
      .from(groupConfigs)
      .where(and(eq(groupConfigs.botId, botId), eq(groupConfigs.groupJid, groupJid)))
      .limit(1);

    return rows[0];
  }

  async upsert(record: GroupConfigRecord): Promise<void> {
    await this.db
      .insert(groupConfigs)
      .values(record)
      .onConflictDoUpdate({
        target: [groupConfigs.botId, groupConfigs.groupJid],
        set: {
          enabled: record.enabled,
          settings: record.settings,
          updatedAt: record.updatedAt,
        },
      });
  }
}
