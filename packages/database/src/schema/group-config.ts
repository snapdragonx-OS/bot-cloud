import { boolean, foreignKey, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

import { botIdentities } from './bot-identity.js';

export const groupConfigs = pgTable(
  'group_configs',
  {
    id: text('id').primaryKey(),
    botId: text('bot_id').notNull(),
    groupJid: text('group_jid').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    settings: jsonb('settings').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    uniqueIndex('group_configs_bot_id_group_jid_uq').on(table.botId, table.groupJid),
    foreignKey({
      name: 'group_configs_bot_identity_fk',
      columns: [table.botId],
      foreignColumns: [botIdentities.id],
    }).onDelete('cascade'),
  ],
);
