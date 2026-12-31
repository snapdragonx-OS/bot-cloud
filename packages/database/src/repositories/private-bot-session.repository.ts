import { and, eq } from 'drizzle-orm';

import { privateBotSessions } from '../schema/private-bot-session.js';
import type { DatabaseClient } from './types.js';

export interface PrivateBotSessionRecord {
  readonly botId: string;
  readonly userAccountId: string;
  readonly selectedTool: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class DrizzlePrivateBotSessionRepository {
  constructor(private readonly db: DatabaseClient) {}

  async findActive(botId: string, userAccountId: string): Promise<PrivateBotSessionRecord | undefined> {
    const rows = await this.db
      .select()
      .from(privateBotSessions)
      .where(and(eq(privateBotSessions.botId, botId), eq(privateBotSessions.userAccountId, userAccountId)))
      .limit(1);
    return rows[0];
  }

  async upsertActive(input: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly selectedTool: string;
    readonly now?: Date;
  }): Promise<void> {
    const now = input.now ?? new Date();
    await this.db
      .insert(privateBotSessions)
      .values({
        botId: input.botId,
        userAccountId: input.userAccountId,
        selectedTool: input.selectedTool,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [privateBotSessions.botId, privateBotSessions.userAccountId],
        set: { selectedTool: input.selectedTool, updatedAt: now },
      });
  }

  async deleteActive(botId: string, userAccountId: string): Promise<void> {
    await this.db
      .delete(privateBotSessions)
      .where(and(eq(privateBotSessions.botId, botId), eq(privateBotSessions.userAccountId, userAccountId)));
  }

  async deleteByBotId(botId: string): Promise<void> {
    await this.db.delete(privateBotSessions).where(eq(privateBotSessions.botId, botId));
  }
}
