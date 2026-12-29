import { Inject } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { UnrecoverableError } from 'bullmq';
import type { Job } from 'bullmq';

import {
  RegisteredJobRegistry,
  UnrecoverableJobError,
} from './job-registry.js';
import { RETENTION_QUEUE_NAME } from './worker.constants.js';

@Processor(RETENTION_QUEUE_NAME)
export class RegisteredJobProcessor extends WorkerHost {
  constructor(
    @Inject(RegisteredJobRegistry) private readonly registry: RegisteredJobRegistry,
  ) {
    super();
  }

  override async process(job: Job<unknown, unknown, string>): Promise<unknown> {
    try {
      return await this.registry.execute({
        name: job.name,
        data: job.data,
        attempt: job.attemptsMade + 1,
      });
    } catch (error) {
      if (error instanceof UnrecoverableJobError) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<unknown, unknown, string> | undefined, error: Error): void {
    const category = error instanceof UnrecoverableError ? 'unrecoverable' : 'retryable';
    process.stderr.write(
      `[WORKER JOB FAILED] name=${job?.name ?? 'unknown'} id=${job?.id ?? 'unknown'} category=${category} error=${error.name}\\n`,
    );
  }
}
