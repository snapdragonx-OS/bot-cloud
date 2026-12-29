import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';

import { RegisteredJobRegistry } from './job-registry.js';
import { RETENTION_QUEUE_NAME } from './worker.constants.js';

@Processor({ name: RETENTION_QUEUE_NAME, concurrency: 1 })
export class RegisteredJobProcessor extends WorkerHost {
  constructor(private readonly registry: RegisteredJobRegistry) {
    super();
  }

  override process(job: Job<unknown, unknown, string>): Promise<unknown> {
    return this.registry.execute({
      name: job.name,
      data: job.data,
      attempt: job.attemptsMade + 1,
    });
  }
}
