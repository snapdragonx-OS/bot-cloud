import { and, eq, inArray, lt, sql } from 'drizzle-orm';

import { outboundDeliveryReceipts } from '../schema/outbound-delivery-receipt.js';
import type { DatabaseClient } from './types.js';

export type OutboundMessageType = 'TEXT' | 'BUTTONS' | 'LIST' | 'IMAGE' | 'DOCUMENT';
export type OutboundDeliveryStatus = 'UNKNOWN' | 'SERVER_ACK' | 'DELIVERED' | 'READ' | 'PLAYED' | 'FAILED';

const EXPIRABLE_RECEIPT_STATUSES: readonly OutboundDeliveryStatus[] = [
  'UNKNOWN',
  'SERVER_ACK',
  'DELIVERED',
  'READ',
  'PLAYED',
  'FAILED',
];

export interface OutboundDeliveryReceiptRecord {
  readonly id: string;
  readonly botId: string;
  readonly userAccountId: string | null;
  readonly messageType: OutboundMessageType;
  readonly providerMessageId: string | null;
  readonly status: OutboundDeliveryStatus;
  readonly failureCode: string | null;
  readonly failureReason: string | null;
  readonly attemptedAt: Date;
  readonly outcomeAt: Date | null;
  readonly updatedAt: Date;
}

export class DrizzleOutboundDeliveryReceiptRepository {
  constructor(private readonly db: DatabaseClient) {}

  async createUnknownAttempt(input: {
    readonly id: string;
    readonly botId: string;
    readonly userAccountId?: string;
    readonly messageType: OutboundMessageType;
    readonly now?: Date;
  }): Promise<void> {
    const now = input.now ?? new Date();
    await this.db.insert(outboundDeliveryReceipts).values({
      id: input.id,
      botId: input.botId,
      userAccountId: input.userAccountId ?? null,
      messageType: input.messageType,
      providerMessageId: null,
      status: 'UNKNOWN',
      failureCode: null,
      failureReason: null,
      attemptedAt: now,
      outcomeAt: null,
      updatedAt: now,
    });
  }

  async attachProviderMessageId(
    id: string,
    providerMessageId: string,
    options: { readonly outcomeAt?: Date; readonly now?: Date } = {},
  ): Promise<void> {
    const now = options.now ?? new Date();
    await this.db
      .update(outboundDeliveryReceipts)
      .set({
        providerMessageId,
        ...(options.outcomeAt
          ? { outcomeAt: sql`COALESCE(${outboundDeliveryReceipts.outcomeAt}, ${options.outcomeAt})` }
          : {}),
        updatedAt: now,
      })
      .where(eq(outboundDeliveryReceipts.id, id));
  }

  async recordAttemptOutcome(id: string, outcomeAt: Date = new Date()): Promise<void> {
    await this.db
      .update(outboundDeliveryReceipts)
      .set({
        outcomeAt: sql`COALESCE(${outboundDeliveryReceipts.outcomeAt}, ${outcomeAt})`,
        updatedAt: outcomeAt,
      })
      .where(eq(outboundDeliveryReceipts.id, id));
  }

  async recordAttemptFailure(input: {
    readonly id: string;
    readonly failureCode?: string;
    readonly failureReason: string;
    readonly now?: Date;
  }): Promise<void> {
    const now = input.now ?? new Date();
    await this.db
      .update(outboundDeliveryReceipts)
      .set({
        status: sql`CASE WHEN ${outboundDeliveryReceipts.status} IN ('SERVER_ACK', 'DELIVERED', 'READ', 'PLAYED', 'FAILED')
          THEN ${outboundDeliveryReceipts.status} ELSE 'UNKNOWN' END`,
        failureCode: sql`CASE WHEN ${outboundDeliveryReceipts.status} IN ('UNKNOWN', 'SERVER_ACK')
          THEN ${input.failureCode ?? null} ELSE ${outboundDeliveryReceipts.failureCode} END`,
        failureReason: sql`CASE WHEN ${outboundDeliveryReceipts.status} IN ('UNKNOWN', 'SERVER_ACK')
          THEN ${input.failureReason.slice(0, 120)} ELSE ${outboundDeliveryReceipts.failureReason} END`,
        outcomeAt: sql`COALESCE(${outboundDeliveryReceipts.outcomeAt}, ${now})`,
        updatedAt: now,
      })
      .where(eq(outboundDeliveryReceipts.id, input.id));
  }

  async recordProviderStatus(input: {
    readonly botId: string;
    readonly providerMessageId: string;
    readonly status: OutboundDeliveryStatus;
    readonly failureCode?: string;
    readonly now?: Date;
  }): Promise<void> {
    const current = outboundDeliveryReceipts.status;
    const incoming = input.status;
    const statusExpression =
      incoming === 'FAILED'
        ? sql`CASE WHEN ${current} IN ('UNKNOWN', 'SERVER_ACK') THEN 'FAILED' ELSE ${current} END`
        : incoming === 'SERVER_ACK'
          ? sql`CASE WHEN ${current} = 'UNKNOWN' THEN 'SERVER_ACK' ELSE ${current} END`
          : incoming === 'DELIVERED'
            ? sql`CASE WHEN ${current} IN ('UNKNOWN', 'SERVER_ACK') THEN 'DELIVERED' ELSE ${current} END`
            : incoming === 'READ'
              ? sql`CASE WHEN ${current} IN ('UNKNOWN', 'SERVER_ACK', 'DELIVERED') THEN 'READ' ELSE ${current} END`
              : incoming === 'PLAYED'
                ? sql`CASE WHEN ${current} <> 'FAILED' THEN 'PLAYED' ELSE ${current} END`
                : sql`${current}`;
    const now = input.now ?? new Date();
    await this.db
      .update(outboundDeliveryReceipts)
      .set({
        status: statusExpression,
        outcomeAt: sql`COALESCE(${outboundDeliveryReceipts.outcomeAt}, ${now})`,
        ...(input.failureCode
          ? {
              failureCode: sql`CASE WHEN ${current} IN ('UNKNOWN', 'SERVER_ACK') THEN ${input.failureCode} ELSE ${outboundDeliveryReceipts.failureCode} END`,
            }
          : {}),
        ...(incoming === 'FAILED'
          ? {
              failureReason: sql`CASE WHEN ${current} IN ('UNKNOWN', 'SERVER_ACK') THEN 'Provider reported a delivery error.' ELSE ${outboundDeliveryReceipts.failureReason} END`,
            }
          : {}),
        updatedAt: now,
      })
      .where(
        and(
          eq(outboundDeliveryReceipts.botId, input.botId),
          eq(outboundDeliveryReceipts.providerMessageId, input.providerMessageId),
        ),
      );

    // Successful delivery no longer needs a durable receipt. Keep FAILED and
    // UNKNOWN rows for diagnosis, but remove confirmed delivery/read/play states.
    if (incoming === 'DELIVERED' || incoming === 'READ' || incoming === 'PLAYED') {
      await this.db
        .delete(outboundDeliveryReceipts)
        .where(
          and(
            eq(outboundDeliveryReceipts.botId, input.botId),
            eq(outboundDeliveryReceipts.providerMessageId, input.providerMessageId),
            inArray(outboundDeliveryReceipts.status, ['DELIVERED', 'READ', 'PLAYED']),
          ),
        );
    }
  }

  async deleteExpired(before: Date, limit = 1_000): Promise<number> {
    const safeLimit = Math.max(1, Math.min(1_000, Math.trunc(limit)));
    const expired = await this.db
      .select({ id: outboundDeliveryReceipts.id })
      .from(outboundDeliveryReceipts)
      .where(
        and(
          inArray(outboundDeliveryReceipts.status, [...EXPIRABLE_RECEIPT_STATUSES]),
          lt(sql`COALESCE(${outboundDeliveryReceipts.outcomeAt}, ${outboundDeliveryReceipts.attemptedAt})`, before),
        ),
      )
      .orderBy(sql`COALESCE(${outboundDeliveryReceipts.outcomeAt}, ${outboundDeliveryReceipts.attemptedAt}) ASC`)
      .limit(safeLimit);
    const ids = expired.map((row) => row.id);
    if (ids.length === 0) return 0;

    // Re-check status and cutoff in the DELETE so a concurrent provider update
    // cannot cause a newly changed/non-expired receipt to be removed. Include
    // successful terminal states as a recovery path when immediate deletion
    // after provider confirmation previously failed.
    const deleted = await this.db
      .delete(outboundDeliveryReceipts)
      .where(
        and(
          inArray(outboundDeliveryReceipts.id, ids),
          inArray(outboundDeliveryReceipts.status, [...EXPIRABLE_RECEIPT_STATUSES]),
          lt(sql`COALESCE(${outboundDeliveryReceipts.outcomeAt}, ${outboundDeliveryReceipts.attemptedAt})`, before),
        ),
      )
      .returning({ id: outboundDeliveryReceipts.id });
    return deleted.length;
  }

  async deleteByBotId(botId: string): Promise<number> {
    const rows = await this.db
      .delete(outboundDeliveryReceipts)
      .where(eq(outboundDeliveryReceipts.botId, botId))
      .returning({ id: outboundDeliveryReceipts.id });
    return rows.length;
  }

  async findRecent(limit = 100): Promise<readonly OutboundDeliveryReceiptRecord[]> {
    const safeLimit = Math.max(1, Math.min(500, Math.trunc(limit)));
    const rows = await this.db
      .select()
      .from(outboundDeliveryReceipts)
      .orderBy(sql`${outboundDeliveryReceipts.attemptedAt} DESC`)
      .limit(safeLimit);
    return rows.map((row) => ({
      ...row,
      messageType: row.messageType as OutboundMessageType,
      status: row.status as OutboundDeliveryStatus,
    }));
  }
}
