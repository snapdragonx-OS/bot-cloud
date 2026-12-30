import type { INestApplicationContext } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { NestFactory } from '@nestjs/core';
import type { Job, Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { createDatabaseClient, DrizzleOutboundDeliveryReceiptRepository } from '@bot-cloud/database';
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

    process.env.DATABASE_DIRECT_URL = testDatabaseUrl;
    process.env.OWNER_WHATSAPP_NUMBER = '+12025550100';
    process.env.MASTER_BOT_WHATSAPP_NUMBER = '+12025550101';
    process.env.BOT_AUTH_ENCRYPTION_KEY = 'a'.repeat(64);

    const { WorkerModule } = await import('./worker.module.js');
    app = await NestFactory.createApplicationContext(WorkerModule, { logger: false });
    queue = app.get<Queue>(getQueueToken(RETENTION_QUEUE_NAME));
    receiptDatabase = createDatabaseClient(testDatabaseUrl);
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

  it('removes outbound receipts older than seven days and retains newer receipts', async () => {
    if (!queue || !receiptRepository) throw new Error('Worker receipt retention dependencies were not initialized.');
    const now = new Date();
    const oldId = randomUUID();
    const recentId = randomUUID();
    await receiptRepository.createUnknownAttempt({
      id: oldId,
      botId: 'retention-test',
      recipient: '628111111111@s.whatsapp.net',
      messageType: 'TEXT',
      now: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1_000 - 1),
    });
    await receiptRepository.createUnknownAttempt({
      id: recentId,
      botId: 'retention-test',
      recipient: '628111111112@s.whatsapp.net',
      messageType: 'TEXT',
      now: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1_000 + 60_000),
    });

    const job = await queue.add(
      RETENTION_CLEANUP_JOB_NAME,
      { scheduleId: RETENTION_SCHEDULER_ID },
      { removeOnComplete: false },
    );
    await waitForJobState(job, 'completed');

    const receipts = await receiptRepository.findRecent(500);
    expect(receipts.some((receipt) => receipt.id === oldId)).toBe(false);
    expect(receipts.some((receipt) => receipt.id === recentId)).toBe(true);
  });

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
