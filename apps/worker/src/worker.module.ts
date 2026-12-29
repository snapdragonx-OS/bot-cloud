import { BullModule, getQueueToken } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { loadRuntimeEnvironment } from '@bot-cloud/config';
import { retentionCleanupJobSchema } from '@bot-cloud/contracts';
import { createPostgresBackend, type Queue } from 'bullmq';

import { RegisteredJobRegistry } from './job-registry.js';
import { RegisteredJobProcessor } from './registered-job-processor.js';
import { RetentionQueueScheduler } from './retention.scheduler.js';
import {
  COMPLETED_JOB_RETENTION_SECONDS,
  FAILED_JOB_RETENTION_SECONDS,
  RETENTION_CLEANUP_BATCH_LIMIT,
  RETENTION_CLEANUP_JOB_NAME,
  RETENTION_QUEUE_NAME,
} from './worker.constants.js';

const environment = loadRuntimeEnvironment();
if (!environment.DATABASE_DIRECT_URL) {
  throw new Error('DATABASE_DIRECT_URL is required by the Worker PostgreSQL queue backend.');
}

@Module({
  imports: [
    BullModule.forRoot({
      backendFactory: createPostgresBackend,
      connection: {
        connectionString: environment.DATABASE_DIRECT_URL,
        migrate: true,
      },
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
      inject: [getQueueToken(RETENTION_QUEUE_NAME)],
      useFactory: (queue: Queue): RegisteredJobRegistry => {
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
            return {
              completedJobsRemoved: completed.length,
              failedJobsRemoved: failed.length,
            };
          },
        });
        return registry;
      },
    },
    RegisteredJobProcessor,
    RetentionQueueScheduler,
  ],
})
export class WorkerModule {}
