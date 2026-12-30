import type { Job } from 'bullmq';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RegisteredJobRegistry } from './job-registry.js';
import { RegisteredJobProcessor } from './registered-job-processor.js';

describe('RegisteredJobProcessor failure diagnostics', () => {
  afterEach(() => vi.restoreAllMocks());

  it('logs a sanitized job identifier and error type without logging job payloads or error messages', () => {
    const processor = new RegisteredJobProcessor(new RegisteredJobRegistry());
    const write = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const job = {
      name: 'unsafe job name',
      data: { message: 'private WhatsApp body' },
    } as Job;

    processor.onFailed(job, new Error('private WhatsApp body'));

    expect(write).toHaveBeenCalledWith(
      '[WORKER JOB FAILED] name=unsafe_job_name registered=false category=retryable error=Error\n',
    );
    expect(write.mock.calls[0]?.[0]).not.toContain('private WhatsApp body');
  });
});
