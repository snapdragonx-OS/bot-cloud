import { integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

export const aiSearchQuotas = pgTable(
  'ai_search_quotas',
  {
    groupId: text('group_id').notNull(),
    utcDay: text('utc_day').notNull(),
    count: integer('count').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.groupId, table.utcDay] })],
);
