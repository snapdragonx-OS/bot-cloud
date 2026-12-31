import { sql } from 'drizzle-orm';
import { check, foreignKey, index, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

import { botIdentities } from './bot-identity.js';
import { userAccounts } from './user-account.js';

export const privateBotSessions = pgTable(
  'private_bot_sessions',
  {
    botId: text('bot_id').notNull(),
    userAccountId: text('user_account_id').notNull(),
    selectedTool: text('selected_tool').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    check(
      'private_bot_sessions_selected_tool_ck',
      sql`${table.selectedTool} IN ('background-remover', 'enhancer', 'upscaler', 'compressor', 'sticker', 'cartoonizer', 'colorizer', 'pdf', 'generator', 'collage')`,
    ),
    primaryKey({ name: 'private_bot_sessions_pk', columns: [table.botId, table.userAccountId] }),
    foreignKey({
      name: 'private_bot_sessions_bot_identity_fk',
      columns: [table.botId],
      foreignColumns: [botIdentities.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'private_bot_sessions_user_account_fk',
      columns: [table.userAccountId],
      foreignColumns: [userAccounts.id],
    }).onDelete('cascade'),
    index('private_bot_sessions_user_account_idx').on(table.userAccountId),
  ],
);
