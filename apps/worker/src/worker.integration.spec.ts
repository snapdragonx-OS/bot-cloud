import type { INestApplicationContext } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { NestFactory } from '@nestjs/core';
import type { Job, Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import {
  createDatabaseClient,
  DrizzleOutboundDeliveryReceiptRepository,
  outboundDeliveryReceipts,
} from '@bot-cloud/database';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { RETENTION_CLEANUP_JOB_NAME, RETENTION_QUEUE_NAME, RETENTION_SCHEDULER_ID } from './worker.constants.js';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const workerIntegration = testDatabaseUrl ? describe : describe.skip;

const originalEnvironment = {
  DATABASE_DIRECT_URL: process.env.DATABASE_DIRECT_URL,
  OWNER_WHATSAPP_NUMBER: process.env.OWNER_WHATSAPP_NUMBER,
  MASTER_BOT_WHATSAPP_NUMBER: process.env.MASTER_BOT_WHATSAPP_NUMBER,
  BOT_AUTH_ENCRYPTION_KEY: process.env.BOT_AUTH_ENCRYPTION_KEY,
};

function requireJobId(job: Job): string {
  if (!job.id) throw new Error('BullMQ did not assign a job ID.');
  return job.id;
}

async function waitForJobState(job: Job, expected: 'completed' | 'failed'): Promise<void> {
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    const state = await job.getState();
    if (state === expected) return;
    if (state === 'failed' && expected !== 'failed') {
      throw new Error('Worker job failed before reaching the expected state.');
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  throw new Error(`Worker job did not reach the ${expected} state in time.`);
}

function restoreEnvironment(): void {
  for (const [key, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

workerIntegration('WorkerModule PostgreSQL integration', () => {
  let app: INestApplicationContext | undefined;
  let queue: Queue | undefined;
  let receiptDatabase: ReturnType<typeof createDatabaseClient> | undefined;
  let receiptRepository: DrizzleOutboundDeliveryReceiptRepository | undefined;

  beforeAll(async () => {
    if (!testDatabaseUrl) return;

    const directDatabaseUrl = originalEnvironment.DATABASE_DIRECT_URL;

    if (!directDatabaseUrl) {
      throw new Error('DATABASE_DIRECT_URL is required for Worker integration tests.');
    }

    process.env.DATABASE_DIRECT_URL = directDatabaseUrl;
    process.env.OWNER_WHATSAPP_NUMBER = '+12025550100';
    process.env.MASTER_BOT_WHATSAPP_NUMBER = '+12025550101';
    process.env.BOT_AUTH_ENCRYPTION_KEY = 'a'.repeat(64);

    const { WorkerModule } = await import('./worker.module.js');
    app = await NestFactory.createApplicationContext(WorkerModule, { logger: false });
    queue = app.get<Queue>(getQueueToken(RETENTION_QUEUE_NAME));
    receiptDatabase = createDatabaseClient(directDatabaseUrl);
    receiptRepository = new DrizzleOutboundDeliveryReceiptRepository(receiptDatabase.db);
  }, 30_000);

  afterAll(async () => {
    try {
      await app?.close();
      await receiptDatabase?.close();
    } finally {
      restoreEnvironment();
    }
  });

  it('starts the Worker and executes the registered retention cleanup job', async () => {
    if (!queue) throw new Error('Worker queue was not initialized.');

    const job = await queue.add(
      RETENTION_CLEANUP_JOB_NAME,
      { scheduleId: RETENTION_SCHEDULER_ID },
      { removeOnComplete: false },
    );
    await waitForJobState(job, 'completed');

    const completed = await queue.getJob(requireJobId(job));
    expect(completed?.returnvalue).toEqual({
      completedJobsRemoved: expect.any(Number),
      failedJobsRemoved: expect.any(Number),
      outboundReceiptsRemoved: expect.any(Number),
    });
  });

  it('deletes confirmed successful receipts and retains recent UNKNOWN receipts', async () => {
    if (!queue || !receiptRepository) throw new Error('Worker receipt retention dependencies were not initialized.');
    const now = new Date();
    const oldOutcomeId = randomUUID();
    const recentOutcomeId = randomUUID();
    const oldUnknownId = randomUUID();
    await receiptRepository.createUnknownAttempt({
      id: oldOutcomeId,
      botId: 'master-bot',
      messageType: 'TEXT',
      now: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1_000),
    });
    await receiptRepository.attachProviderMessageId(oldOutcomeId, 'expired-provider-message');
    await receiptRepository.recordProviderStatus({
      botId: 'master-bot',
      providerMessageId: 'expired-provider-message',
      status: 'DELIVERED',
      now: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1_000),
    });

    await receiptRepository.createUnknownAttempt({
      id: recentOutcomeId,
      botId: 'master-bot',
      messageType: 'TEXT',
      now: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1_000),
    });
    await receiptRepository.attachProviderMessageId(recentOutcomeId, 'recent-provider-message');
    await receiptRepository.recordProviderStatus({
      botId: 'master-bot',
      providerMessageId: 'recent-provider-message',
      status: 'DELIVERED',
      now: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1_000),
    });

    await receiptRepository.createUnknownAttempt({
      id: oldUnknownId,
      botId: 'master-bot',
      messageType: 'TEXT',
      now: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1_000),
    });
    await receiptRepository.recordAttemptOutcome(oldUnknownId, new Date(now.getTime() - 8 * 24 * 60 * 60 * 1_000));

    const job = await queue.add(
      RETENTION_CLEANUP_JOB_NAME,
      { scheduleId: RETENTION_SCHEDULER_ID },
      { removeOnComplete: false },
    );
    await waitForJobState(job, 'completed');

    const receipts = await receiptRepository.findRecent(500);
    expect(receipts.some((receipt) => receipt.id === oldOutcomeId)).toBe(false);
    expect(receipts.some((receipt) => receipt.id === recentOutcomeId)).toBe(false);
    expect(receipts.some((receipt) => receipt.id === oldUnknownId)).toBe(false);
  });

  it('retains FAILED receipts within seven days and expires them after the boundary', async () => {
    if (!receiptRepository) throw new Error('Worker receipt retention dependencies were not initialized.');
    const now = new Date();
    const recentFailedId = randomUUID();
    const expiredFailedId = randomUUID();
    const recentFailedProviderMessageId = `recent-failed-${randomUUID()}`;
    const expiredFailedProviderMessageId = `expired-failed-${randomUUID()}`;

    await receiptRepository.createUnknownAttempt({
      id: recentFailedId,
      botId: 'master-bot',
      messageType: 'TEXT',
      now: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1_000),
    });
    await receiptRepository.attachProviderMessageId(recentFailedId, recentFailedProviderMessageId);
    await receiptRepository.recordProviderStatus({
      botId: 'master-bot',
      providerMessageId: recentFailedProviderMessageId,
      status: 'FAILED',
      now: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1_000),
    });

    await receiptRepository.createUnknownAttempt({
      id: expiredFailedId,
      botId: 'master-bot',
      messageType: 'TEXT',
      now: new Date(now.getTime() - 9 * 24 * 60 * 60 * 1_000),
    });
    await receiptRepository.attachProviderMessageId(expiredFailedId, expiredFailedProviderMessageId);
    await receiptRepository.recordProviderStatus({
      botId: 'master-bot',
      providerMessageId: expiredFailedProviderMessageId,
      status: 'FAILED',
      now: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1_000),
    });

    const sevenDayCutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1_000);
    const removed = await receiptRepository.deleteExpired(sevenDayCutoff);
    const receipts = await receiptRepository.findRecent(500);
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(receipts.some((receipt) => receipt.id === recentFailedId)).toBe(true);
    expect(receipts.some((receipt) => receipt.id === expiredFailedId)).toBe(false);
  });

  it('deletes an expired receipt backlog in batches of at most 1,000', async () => {
    if (!receiptDatabase || !receiptRepository) {
      throw new Error('Worker receipt retention dependencies were not initialized.');
    }

    const now = new Date();
    const expiredAt = new Date(now.getTime() - 9 * 24 * 60 * 60 * 1_000);
    const backlogIds = Array.from({ length: 1_005 }, () => randomUUID());

    await receiptDatabase.db.insert(outboundDeliveryReceipts).values(
      backlogIds.map((id) => ({
        id,
        botId: 'master-bot',
        userAccountId: null,
        messageType: 'TEXT',
        providerMessageId: null,
        status: 'UNKNOWN',
        failureCode: null,
        failureReason: null,
        attemptedAt: expiredAt,
        outcomeAt: expiredAt,
        updatedAt: expiredAt,
      })),
    );

    let remainingIds: string[] = backlogIds;
    let cleanupPasses = 0;

    while (remainingIds.length > 0 && cleanupPasses < 10) {
      const removed = await receiptRepository.deleteExpired(now, 5_000);
      expect(removed).toBeLessThanOrEqual(1_000);
      cleanupPasses += 1;

      const remaining = await receiptDatabase.db
        .select({ id: outboundDeliveryReceipts.id })
        .from(outboundDeliveryReceipts)
        .where(inArray(outboundDeliveryReceipts.id, backlogIds));
      remainingIds = remaining.map((receipt) => receipt.id);
    }

    expect(cleanupPasses).toBeGreaterThan(0);
    expect(remainingIds).toHaveLength(0);
  }, 30_000);

  it('fails unknown jobs without retrying them', async () => {
    if (!queue) throw new Error('Worker queue was not initialized.');

    const job = await queue.add(
      'unregistered.integration',
      {},
      {
        attempts: 3,
        removeOnFail: false,
      },
    );
    await waitForJobState(job, 'failed');

    const failed = await queue.getJob(requireJobId(job));
    expect(failed?.attemptsMade).toBe(1);
  });

  it('fails invalid registered-job payloads without retrying them', async () => {
    if (!queue) throw new Error('Worker queue was not initialized.');

    const job = await queue.add(
      RETENTION_CLEANUP_JOB_NAME,
      { scheduleId: 'wrong-scheduler-id' },
      { attempts: 3, removeOnFail: false },
    );
    await waitForJobState(job, 'failed');

    const failed = await queue.getJob(requireJobId(job));
    expect(failed?.attemptsMade).toBe(1);
  });
});
