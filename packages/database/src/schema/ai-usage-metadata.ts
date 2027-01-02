import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const AI_USAGE_METADATA_RETENTION_DAYS = 7;

export const aiUsageMetadata = pgTable(
  'ai_usage_metadata',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    correlationId: text('correlation_id').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    capability: text('capability').notNull(),
    status: text('status').notNull(),
    durationMs: integer('duration_ms').notNull(),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    totalTokens: integer('total_tokens'),
    estimatedCostMicros: integer('estimated_cost_micros'),
    toolInvocations: text('tool_invocations'),
    sanitizedError: text('sanitized_error'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [
    check(
      'ai_usage_metadata_status_ck',
      sql`${table.status} IN ('completed', 'failed', 'timeout', 'cancelled', 'rejected')`,
    ),
    check('ai_usage_metadata_duration_ck', sql`${table.durationMs} >= 0`),
    index('ai_usage_metadata_expires_at_idx').on(table.expiresAt),
    index('ai_usage_metadata_account_created_idx').on(table.accountId, table.createdAt),
  ],
);
