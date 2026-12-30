import { and, eq } from 'drizzle-orm';

import { pendingOwnBotInteractions } from '../schema/pending-own-bot-interaction.js';
import type { DatabaseClient } from './types.js';

export type PendingOwnBotInteractionAction = 'PAIRING_CODE' | 'REVOKE_CONFIRM';

export interface PendingOwnBotInteractionRecord {
  readonly botId: string;
  readonly userAccountId: string;
  readonly action: PendingOwnBotInteractionAction;
  readonly targetBotId?: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class DrizzlePendingOwnBotInteractionRepository {
  constructor(private readonly db: DatabaseClient) {}

  async findPending(botId: string, userAccountId: string): Promise<PendingOwnBotInteractionRecord | undefined> {
    const rows = await this.db
      .select()
      .from(pendingOwnBotInteractions)
      .where(
        and(
          eq(pendingOwnBotInteractions.botId, botId),
          eq(pendingOwnBotInteractions.userAccountId, userAccountId),
        ),
      )
      .limit(1);
    const row = rows[0];
    if (!row) return undefined;
    if (row.action !== 'PAIRING_CODE' && row.action !== 'REVOKE_CONFIRM') {
      throw new Error('Pending OWN BOT interaction contains an unsupported action.');
    }
    return {
      botId: row.botId,
      userAccountId: row.userAccountId,
      action: row.action,
      ...(row.targetBotId ? { targetBotId: row.targetBotId } : {}),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async upsertPending(input: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly action: PendingOwnBotInteractionAction;
    readonly targetBotId?: string;
    readonly now?: Date;
  }): Promise<void> {
    const now = input.now ?? new Date();
    await this.db
      .insert(pendingOwnBotInteractions)
      .values({
        botId: input.botId,
        userAccountId: input.userAccountId,
        action: input.action,
        targetBotId: input.targetBotId ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [pendingOwnBotInteractions.botId, pendingOwnBotInteractions.userAccountId],
        set: { action: input.action, targetBotId: input.targetBotId ?? null, updatedAt: now },
      });
  }

  async deletePending(botId: string, userAccountId: string): Promise<void> {
    await this.db
      .delete(pendingOwnBotInteractions)
      .where(
        and(
          eq(pendingOwnBotInteractions.botId, botId),
          eq(pendingOwnBotInteractions.userAccountId, userAccountId),
        ),
      );
  }

  async deleteByBotId(botId: string): Promise<void> {
    await this.db.delete(pendingOwnBotInteractions).where(eq(pendingOwnBotInteractions.botId, botId));
  }
}
