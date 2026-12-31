import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable } from '@nestjs/common';
import type { OnApplicationBootstrap } from '@nestjs/common';
import type { Queue } from 'bullmq';

import { RegisteredJobRegistry } from './job-registry.js';
import {
  COMPLETED_JOB_RETENTION_SECONDS,
  FAILED_JOB_RETENTION_SECONDS,
  RETENTION_CLEANUP_INTERVAL_MS,
  RETENTION_CLEANUP_JOB_NAME,
  RETENTION_QUEUE_NAME,
  RETENTION_SCHEDULER_ID,
} from './worker.constants.js';

@Injectable()
export class RetentionQueueScheduler implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(RETENTION_QUEUE_NAME) private readonly queue: Queue,
    @Inject(RegisteredJobRegistry) private readonly registry: RegisteredJobRegistry,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.waitUntilReady();
    const retry = this.registry.retryPolicy(RETENTION_CLEANUP_JOB_NAME);
    await this.queue.upsertJobScheduler(
      RETENTION_SCHEDULER_ID,
      { every: RETENTION_CLEANUP_INTERVAL_MS },
      {
        name: RETENTION_CLEANUP_JOB_NAME,
        data: { scheduleId: RETENTION_SCHEDULER_ID },
        opts: {
          attempts: retry.attempts,
          backoff: retry.backoff,
          removeOnComplete: { age: COMPLETED_JOB_RETENTION_SECONDS },
          removeOnFail: { age: FAILED_JOB_RETENTION_SECONDS },
        },
      },
    );
  }
}
