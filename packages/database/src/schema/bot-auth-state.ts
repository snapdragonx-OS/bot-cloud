import { foreignKey, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { botIdentities } from './bot-identity.js';

/**
 * Stores AES-256-GCM EncryptedStateEnvelope JSON strings for Baileys creds and keys.
 * Plaintext credentials or keys must never be persisted.
 */
export const botAuthStates = pgTable(
  'bot_auth_states',
  {
    botId: text('bot_id').primaryKey(),
    encryptedCreds: text('encrypted_creds').notNull(),
    encryptedKeys: text('encrypted_keys').notNull(),
    keyVersion: integer('key_version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'bot_auth_states_bot_identity_fk',
      columns: [table.botId],
      foreignColumns: [botIdentities.id],
    }).onDelete('cascade'),
  ],
);
