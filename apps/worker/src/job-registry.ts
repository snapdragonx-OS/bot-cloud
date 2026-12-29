export interface JobRetryPolicy {
  attempts: number;
  backoff: {
    type: 'fixed' | 'exponential';
    delay: number;
  };
}

export interface JobExecutionContext {
  idempotencyKey: string;
  attempt: number;
  signal: AbortSignal;
}

export interface RegisteredJobDefinition<TPayload = unknown, TResult = unknown> {
  name: string;
  timeoutMs: number;
  retry: JobRetryPolicy;
  validate(payload: unknown): TPayload;
  idempotencyKey(payload: TPayload): string;
  handler(payload: TPayload, context: JobExecutionContext): Promise<TResult>;
}

export interface JobEnvelope {
  name: string;
  data: unknown;
  attempt: number;
}

export class UnrecoverableJobError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnrecoverableJobError';
  }
}

export class JobExecutionTimeoutError extends Error {
  constructor(jobName: string, timeoutMs: number) {
    super(`Registered job "${jobName}" exceeded its ${timeoutMs}ms execution limit.`);
    this.name = 'JobExecutionTimeoutError';
  }
}

function assertDefinition(definition: RegisteredJobDefinition): void {
  if (!/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/.test(definition.name)) {
    throw new Error('Job name must be a stable lowercase identifier.');
  }

  if (!Number.isSafeInteger(definition.timeoutMs) || definition.timeoutMs <= 0) {
    throw new Error(`Job "${definition.name}" must declare a positive integer timeoutMs.`);
  }

  if (!Number.isSafeInteger(definition.retry.attempts) || definition.retry.attempts < 1) {
    throw new Error(`Job "${definition.name}" must declare at least one attempt.`);
  }

  if (!Number.isFinite(definition.retry.backoff.delay) || definition.retry.backoff.delay < 0) {
    throw new Error(`Job "${definition.name}" must declare a non-negative backoff delay.`);
  }
}

export class RegisteredJobRegistry {
  private readonly definitions = new Map<string, RegisteredJobDefinition>();
  private readonly activeIdempotencyKeys = new Set<string>();

  register<TPayload, TResult>(
    definition: RegisteredJobDefinition<TPayload, TResult>,
  ): void {
    assertDefinition(definition);

    if (this.definitions.has(definition.name)) {
      throw new Error(`Job "${definition.name}" is already registered.`);
    }

    this.definitions.set(definition.name, definition as unknown as RegisteredJobDefinition);
  }

  has(name: string): boolean {
    return this.definitions.has(name);
  }

  get size(): number {
    return this.definitions.size;
  }

  retryPolicy(name: string): JobRetryPolicy {
    const definition = this.definitions.get(name);
    if (!definition) {
      throw new UnrecoverableJobError(`Job "${name}" is not registered.`);
    }
    return definition.retry;
  }

  async execute<TResult = unknown>(job: JobEnvelope): Promise<TResult> {
    const definition = this.definitions.get(job.name);
    if (!definition) {
      throw new UnrecoverableJobError(`Job "${job.name}" is not registered.`);
    }

    if (!Number.isSafeInteger(job.attempt) || job.attempt < 1) {
      throw new UnrecoverableJobError('Job attempt must be a positive integer.');
    }

    if (job.attempt > definition.retry.attempts) {
      throw new UnrecoverableJobError(`Job "${job.name}" exceeded its registered attempt limit.`);
    }

    let payload: unknown;
    try {
      payload = definition.validate(job.data);
    } catch {
      throw new UnrecoverableJobError(`Job "${job.name}" payload validation failed.`);
    }

    let key: string;
    try {
      key = definition.idempotencyKey(payload);
    } catch {
      throw new UnrecoverableJobError(`Job "${job.name}" could not produce an idempotency key.`);
    }

    if (typeof key !== 'string' || key.trim().length === 0) {
      throw new UnrecoverableJobError(`Job "${job.name}" produced an empty idempotency key.`);
    }

    const activeKey = `${job.name}:${key}`;
    if (this.activeIdempotencyKeys.has(activeKey)) {
      throw new UnrecoverableJobError(
        `Job "${job.name}" is already executing with this idempotency key.`,
      );
    }
    this.activeIdempotencyKeys.add(activeKey);

    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const execution = Promise.resolve().then(() =>
      definition.handler(payload, {
        idempotencyKey: key,
        attempt: job.attempt,
        signal: controller.signal,
      }),
    );
    void execution.then(
      () => this.activeIdempotencyKeys.delete(activeKey),
      () => this.activeIdempotencyKeys.delete(activeKey),
    );

    try {
      const timedOut = new Promise<never>((_, reject) => {
        timeout = setTimeout(() => {
          controller.abort();
          reject(new JobExecutionTimeoutError(job.name, definition.timeoutMs));
        }, definition.timeoutMs);
      });

      return (await Promise.race([execution, timedOut])) as TResult;
    } finally {
      if (timeout !== undefined) clearTimeout(timeout);
    }
  }
}
