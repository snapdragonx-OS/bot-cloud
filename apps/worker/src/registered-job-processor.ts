import { Inject } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { UnrecoverableError } from 'bullmq';
import type { Job } from 'bullmq';

import { RegisteredJobRegistry, UnrecoverableJobError } from './job-registry.js';
import { loadRuntimeEnvironment } from '@bot-cloud/config';
import { emitSecurityEvent } from '@bot-cloud/server-core';
import { RETENTION_QUEUE_NAME } from './worker.constants.js';

@Processor(RETENTION_QUEUE_NAME)
export class RegisteredJobProcessor extends WorkerHost {
  constructor(@Inject(RegisteredJobRegistry) private readonly registry: RegisteredJobRegistry) {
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
    const registered = job ? this.registry.has(job.name) : false;
    const jobName = (job?.name ?? 'unknown').replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 80);
    const errorType = error.name.replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 80) || 'Error';
    emitSecurityEvent(
      {
        event_code: 'WORKER_JOB_FAILED',
        severity: 'error',
        error_code: category === 'unrecoverable' ? 'worker_job_unrecoverable' : 'worker_job_retryable',
        ...(job?.id ? { job_id: String(job.id) } : {}),
      },
      { service: 'worker', env: loadRuntimeEnvironment().NODE_ENV },
      (record) => process.stderr.write(record + '\\n'),
    );
    process.stderr.write(
      `[WORKER JOB FAILED] name=${jobName} registered=${registered} category=${category} error=${errorType}\n`,
    );
  }
}
