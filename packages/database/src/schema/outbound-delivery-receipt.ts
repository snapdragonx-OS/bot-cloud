import { sql } from 'drizzle-orm';
import { check, foreignKey, index, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

import { botIdentities } from './bot-identity.js';
import { userAccounts } from './user-account.js';

export const outboundDeliveryReceipts = pgTable(
  'outbound_delivery_receipts',
  {
    id: text('id').primaryKey(),
    botId: text('bot_id').notNull(),
    userAccountId: text('user_account_id'),
    messageType: text('message_type').notNull(),
    providerMessageId: text('provider_message_id'),
    status: text('status').notNull(),
    failureCode: text('failure_code'),
    failureReason: text('failure_reason'),
    attemptedAt: timestamp('attempted_at', { withTimezone: true, mode: 'date' }).notNull(),
    outcomeAt: timestamp('outcome_at', { withTimezone: true, mode: 'date' }),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    check('outbound_delivery_receipts_message_type_ck', sql`${table.messageType} IN ('TEXT', 'BUTTONS', 'LIST', 'IMAGE', 'DOCUMENT')`),
    check('outbound_delivery_receipts_status_ck', sql`${table.status} IN ('UNKNOWN', 'SERVER_ACK', 'DELIVERED', 'READ', 'PLAYED', 'FAILED')`),
    check(
      'outbound_delivery_receipts_failure_code_ck',
      sql`${table.failureCode} IS NULL OR ${table.failureCode} ~ '^[0-9]{1,8}({
      name: 'outbound_delivery_receipts_bot_identity_fk',
      columns: [table.botId],
      foreignColumns: [botIdentities.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'outbound_delivery_receipts_user_account_fk',
      columns: [table.userAccountId],
      foreignColumns: [userAccounts.id],
    }).onDelete('cascade'),
    index('outbound_delivery_receipts_user_account_idx').on(table.userAccountId),
    index('outbound_delivery_receipts_bot_id_idx').on(table.botId),
    uniqueIndex('outbound_delivery_receipts_bot_provider_message_uq')
      .on(table.botId, table.providerMessageId)
      .where(sql`${table.providerMessageId} IS NOT NULL`),
    index('outbound_delivery_receipts_attempted_at_idx').on(table.attemptedAt),
    index('outbound_delivery_receipts_status_updated_idx').on(table.status, table.updatedAt),
  ],
);
`,
    ),
    foreignKey({
      name: 'outbound_delivery_receipts_bot_identity_fk',
      columns: [table.botId],
      foreignColumns: [botIdentities.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'outbound_delivery_receipts_user_account_fk',
      columns: [table.userAccountId],
      foreignColumns: [userAccounts.id],
    }).onDelete('cascade'),
    index('outbound_delivery_receipts_user_account_idx').on(table.userAccountId),
    index('outbound_delivery_receipts_bot_id_idx').on(table.botId),
    uniqueIndex('outbound_delivery_receipts_bot_provider_message_uq')
      .on(table.botId, table.providerMessageId)
      .where(sql`${table.providerMessageId} IS NOT NULL`),
    index('outbound_delivery_receipts_attempted_at_idx').on(table.attemptedAt),
    index('outbound_delivery_receipts_status_updated_idx').on(table.status, table.updatedAt),
  ],
);
