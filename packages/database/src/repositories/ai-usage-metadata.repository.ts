import { randomUUID } from 'node:crypto';
import { desc, eq, lte } from 'drizzle-orm';

import { aiUsageMetadata, AI_USAGE_METADATA_RETENTION_DAYS } from '../schema/ai-usage-metadata.js';
import type { DatabaseClient } from './types.js';

export type AiUsageStatus = 'completed' | 'failed' | 'timeout' | 'cancelled' | 'rejected';

export interface RecordAiUsageMetadataInput {
  readonly accountId: string;
  readonly correlationId: string;
  readonly provider: string;
  readonly model: string;
  readonly capability: string;
  readonly status: AiUsageStatus;
  readonly durationMs: number;
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly estimatedCostMicros?: number;
  readonly toolInvocations?: readonly string[];
  readonly sanitizedError?: string;
  readonly now?: Date;
}

export interface AiUsageMetadataRecord {
  readonly id: string;
  readonly accountId: string;
  readonly correlationId: string;
  readonly provider: string;
  readonly model: string;
  readonly capability: string;
  readonly status: AiUsageStatus;
  readonly durationMs: number;
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly totalTokens: number | null;
  readonly estimatedCostMicros: number | null;
  readonly toolInvocations: readonly string[];
  readonly sanitizedError: string | null;
  readonly createdAt: Date;
  readonly expiresAt: Date;
}

const RETENTION_MS = AI_USAGE_METADATA_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export class DrizzleAiUsageMetadataRepository {
  constructor(private readonly db: DatabaseClient) {}

  async record(input: RecordAiUsageMetadataInput): Promise<AiUsageMetadataRecord> {
    const createdAt = input.now ?? new Date();
    const expiresAt = new Date(createdAt.getTime() + RETENTION_MS);
    const id = randomUUID();
    const toolNames = input.toolInvocations ? [...input.toolInvocations] : [];

    const [row] = await this.db
      .insert(aiUsageMetadata)
      .values({
        id,
        accountId: input.accountId,
        correlationId: input.correlationId,
        provider: input.provider,
        model: input.model,
        capability: input.capability,
        status: input.status,
        durationMs: Math.max(0, Math.round(input.durationMs)),
        inputTokens: input.inputTokens ?? null,
        outputTokens: input.outputTokens ?? null,
        totalTokens: input.totalTokens ?? null,
        estimatedCostMicros: input.estimatedCostMicros ?? null,
        toolInvocations: toolNames.length > 0 ? JSON.stringify(toolNames) : null,
        sanitizedError: input.sanitizedError ?? null,
        createdAt,
        expiresAt,
      })
      .returning();

    if (!row) {
      throw new Error('Failed to insert AI usage metadata.');
    }

    // Automatically purge expired (>7 days UTC) operational metadata.
    await this.purgeExpired(createdAt);

    return mapRow(row);
  }

  async purgeExpired(now: Date = new Date()): Promise<number> {
    const deleted = await this.db
      .delete(aiUsageMetadata)
      .where(lte(aiUsageMetadata.expiresAt, now))
      .returning({ id: aiUsageMetadata.id });
    return deleted.length;
  }

  async listByAccount(accountId: string, limit = 50): Promise<readonly AiUsageMetadataRecord[]> {
    const rows = await this.db
      .select()
      .from(aiUsageMetadata)
      .where(eq(aiUsageMetadata.accountId, accountId))
      .orderBy(desc(aiUsageMetadata.createdAt))
      .limit(limit);
    return rows.map(mapRow);
  }
}

function mapRow(row: typeof aiUsageMetadata.$inferSelect): AiUsageMetadataRecord {
  let toolInvocations: string[] = [];
  if (row.toolInvocations) {
    try {
      const parsed = JSON.parse(row.toolInvocations);
      if (Array.isArray(parsed)) {
        toolInvocations = parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      toolInvocations = [];
    }
  }
  return {
    id: row.id,
    accountId: row.accountId,
    correlationId: row.correlationId,
    provider: row.provider,
    model: row.model,
    capability: row.capability,
    status: row.status as AiUsageStatus,
    durationMs: row.durationMs,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    totalTokens: row.totalTokens,
    estimatedCostMicros: row.estimatedCostMicros,
    toolInvocations,
    sanitizedError: row.sanitizedError,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  };
}
