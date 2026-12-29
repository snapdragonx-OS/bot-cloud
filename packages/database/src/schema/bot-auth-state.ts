import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';\n\nimport { botIdentities } from './bot-identity.js';

/**
 * Stores AES-256-GCM EncryptedStateEnvelope JSON strings for Baileys creds and keys.
 * Plaintext credentials or keys must never be persisted.
 */
export const botAuthStates = pgTable('bot_auth_states', {
  botId: text('bot_id').primaryKey().references(() => botIdentities.id, { onDelete: 'cascade' }),
  encryptedCreds: text('encrypted_creds').notNull(),
  encryptedKeys: text('encrypted_keys').notNull(),
  keyVersion: integer('key_version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
});
