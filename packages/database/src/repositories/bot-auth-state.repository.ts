import { eq } from 'drizzle-orm';

import { botAuthStates } from '../schema/bot-auth-state.js';
import type { DatabaseClient } from './types.js';

export interface BotAuthStateRecord {
  readonly botId: string;
  readonly encryptedCreds: string;
  readonly encryptedKeys: string;
  readonly keyVersion: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class DrizzleBotAuthStateRepository {
  constructor(private readonly db: DatabaseClient) {}

  async findByBotId(botId: string): Promise<BotAuthStateRecord | undefined> {
    const rows = await this.db.select().from(botAuthStates).where(eq(botAuthStates.botId, botId)).limit(1);
    return rows[0];
  }

  /**
   * Atomically persists both encryptedCreds and encryptedKeys for a botId.
   * Callers must pass AES-256-GCM encrypted payloads, never plaintext.
   */
  async upsertEncrypted(record: BotAuthStateRecord): Promise<void> {
    await this.db
      .insert(botAuthStates)
      .values(record)
      .onConflictDoUpdate({
        target: botAuthStates.botId,
        set: {
          encryptedCreds: record.encryptedCreds,
          encryptedKeys: record.encryptedKeys,
          keyVersion: record.keyVersion,
          updatedAt: record.updatedAt,
        },
      });
  }

  async deleteByBotId(botId: string): Promise<void> {
    await this.db.delete(botAuthStates).where(eq(botAuthStates.botId, botId));
  }
}
