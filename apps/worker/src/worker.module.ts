import { BullModule, getQueueToken } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { loadRuntimeEnvironment } from '@bot-cloud/config';
import { retentionCleanupJobSchema } from '@bot-cloud/contracts';
import { createPostgresBackend, type Queue } from 'bullmq';

import { createWorkerPostgresConnection } from './database-connection.js';
import { RegisteredJobRegistry } from './job-registry.js';
import { RegisteredJobProcessor } from './registered-job-processor.js';
import { RetentionQueueScheduler } from './retention.scheduler.js';
import { OutboundReceiptRetentionService } from './outbound-receipt-retention.service.js';
import {
  COMPLETED_JOB_RETENTION_SECONDS,
  FAILED_JOB_RETENTION_SECONDS,
  RETENTION_CLEANUP_BATCH_LIMIT,
  RETENTION_CLEANUP_JOB_NAME,
  RETENTION_QUEUE_NAME,
} from './worker.constants.js';

const environment = loadRuntimeEnvironment();
const connection = createWorkerPostgresConnection(environment.DATABASE_DIRECT_URL);

@Module({
  imports: [
    BullModule.forRoot({
      backendFactory: createPostgresBackend,
      connection,
    }),
    BullModule.registerQueue({
      name: RETENTION_QUEUE_NAME,
      defaultJobOptions: {
        attempts: 1,
        removeOnComplete: { age: COMPLETED_JOB_RETENTION_SECONDS },
        removeOnFail: { age: FAILED_JOB_RETENTION_SECONDS },
      },
    }),
  ],
  providers: [
    {
      provide: RegisteredJobRegistry,
      inject: [getQueueToken(RETENTION_QUEUE_NAME), OutboundReceiptRetentionService],
      useFactory: (queue: Queue, receiptRetention: OutboundReceiptRetentionService): RegisteredJobRegistry => {
        const registry = new RegisteredJobRegistry();
        registry.register({
          name: RETENTION_CLEANUP_JOB_NAME,
          timeoutMs: 60_000,
          retry: { attempts: 1, backoff: { type: 'fixed', delay: 0 } },
          validate(payload) {
            return retentionCleanupJobSchema.parse(payload);
          },
          idempotencyKey: (payload) => `retention.cleanup:${payload.scheduleId}`,
          async handler(_payload, context) {
            if (context.signal.aborted) throw new Error('Retention cleanup was aborted.');
            const completed = await queue.clean(
              COMPLETED_JOB_RETENTION_SECONDS * 1_000,
              RETENTION_CLEANUP_BATCH_LIMIT,
              'completed',
            );
            if (context.signal.aborted) throw new Error('Retention cleanup was aborted.');
            const failed = await queue.clean(
              FAILED_JOB_RETENTION_SECONDS * 1_000,
              RETENTION_CLEANUP_BATCH_LIMIT,
              'failed',
            );
            if (context.signal.aborted) throw new Error('Retention cleanup was aborted.');
            const outboundReceiptsRemoved = await receiptRetention.cleanupExpired();
            return {
              completedJobsRemoved: completed.length,
              failedJobsRemoved: failed.length,
              outboundReceiptsRemoved,
            };
          },
        });
        return registry;
      },
    },
    OutboundReceiptRetentionService,
    RegisteredJobProcessor,
    RetentionQueueScheduler,
  ],
})
export class WorkerModule {}
