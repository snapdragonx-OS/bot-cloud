import { foreignKey, index, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

import { userAccounts } from './user-account.js';

export const pendingOwnBotInteractions = pgTable(
  'pending_own_bot_interactions',
  {
    botId: text('bot_id').notNull(),
    userAccountId: text('user_account_id').notNull(),
    action: text('action').notNull(),
    targetBotId: text('target_bot_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    primaryKey({ name: 'pending_own_bot_interactions_pk', columns: [table.botId, table.userAccountId] }),
    foreignKey({
      name: 'pending_own_bot_interactions_user_account_fk',
      columns: [table.userAccountId],
      foreignColumns: [userAccounts.id],
    }).onDelete('cascade'),
    index('pending_own_bot_interactions_user_account_idx').on(table.userAccountId),
  ],
);
