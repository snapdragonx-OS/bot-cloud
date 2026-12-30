import { index, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const outboundDeliveryReceipts = pgTable(
  'outbound_delivery_receipts',
  {
    id: text('id').primaryKey(),
    botId: text('bot_id').notNull(),
    recipientHash: text('recipient_hash').notNull(),
    messageType: text('message_type').notNull(),
    providerMessageId: text('provider_message_id'),
    status: text('status').notNull(),
    failureCode: text('failure_code'),
    failureReason: text('failure_reason'),
    attemptedAt: timestamp('attempted_at', { withTimezone: true, mode: 'date' }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    uniqueIndex('outbound_delivery_receipts_bot_provider_message_uq')
      .on(table.botId, table.providerMessageId)
      .where(table.providerMessageId.isNotNull()),
    index('outbound_delivery_receipts_attempted_at_idx').on(table.attemptedAt),
    index('outbound_delivery_receipts_status_updated_idx').on(table.status, table.updatedAt),
  ],
);
