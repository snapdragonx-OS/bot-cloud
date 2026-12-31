import { sql } from 'drizzle-orm';
import { check, foreignKey, index, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

import { botIdentities } from './bot-identity.js';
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
    check(
      'pending_own_bot_interactions_action_ck',
      sql`${table.action} IN ('PAIRING_CODE', 'REVOKE_CONFIRM')`,
    ),
    check(
      'pending_own_bot_interactions_target_ck',
      sql`(${table.action} = 'PAIRING_CODE' AND ${table.targetBotId} IS NULL) OR
          (${table.action} = 'REVOKE_CONFIRM' AND ${table.targetBotId} IS NOT NULL)`,
    ),
    primaryKey({ name: 'pending_own_bot_interactions_pk', columns: [table.botId, table.userAccountId] }),
    foreignKey({
      name: 'pending_own_bot_interactions_bot_identity_fk',
      columns: [table.botId],
      foreignColumns: [botIdentities.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'pending_own_bot_interactions_target_owned_bot_fk',
      columns: [table.targetBotId, table.userAccountId],
      foreignColumns: [botIdentities.id, botIdentities.ownerUserAccountId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'pending_own_bot_interactions_user_account_fk',
      columns: [table.userAccountId],
      foreignColumns: [userAccounts.id],
    }).onDelete('cascade'),
    index('pending_own_bot_interactions_user_account_idx').on(table.userAccountId),
    index('pending_own_bot_interactions_target_bot_user_idx')
      .on(table.targetBotId, table.userAccountId)
      .where(sql`${table.targetBotId} IS NOT NULL`),
  ],
);
