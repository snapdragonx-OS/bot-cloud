import { describe, expect, it, vi } from 'vitest';

import {
  JobExecutionTimeoutError,
  RegisteredJobRegistry,
  UnrecoverableJobError,
  type RegisteredJobDefinition,
} from './job-registry.js';

interface CleanupPayload {
  cutoff: string;
}

function cleanupDefinition(
  overrides: Partial<RegisteredJobDefinition<CleanupPayload, string>> = {},
): RegisteredJobDefinition<CleanupPayload, string> {
  return {
    name: 'metadata.cleanup',
    timeoutMs: 100,
    retry: { attempts: 3, backoff: { type: 'exponential', delay: 250 } },
    validate(payload): CleanupPayload {
      if (
        typeof payload !== 'object' ||
        payload === null ||
        !('cutoff' in payload) ||
        typeof payload.cutoff !== 'string' ||
        Number.isNaN(Date.parse(payload.cutoff))
      ) {
        throw new Error('Invalid cleanup payload.');
      }
      return { cutoff: payload.cutoff };
    },
    idempotencyKey: (payload) => `metadata.cleanup:${payload.cutoff}`,
    handler: vi.fn(async (_payload, context) => {
      expect(context.idempotencyKey).toBe('metadata.cleanup:2026-12-01T00:00:00.000Z');
      expect(context.attempt).toBe(1);
      expect(context.signal.aborted).toBe(false);
      return 'cleaned';
    }),
    ...overrides,
  };
}

describe('RegisteredJobRegistry', () => {
  it(
    'executes only a registered job with a validated payload and stable idempotency key',
    async () => {
      const registry = new RegisteredJobRegistry();
      const definition = cleanupDefinition();
      registry.register(definition);
  
      await expect(
        registry.execute({
          name: 'metadata.cleanup',
          data: { cutoff: '2026-12-01T00:00:00.000Z' },
          attempt: 1,
        }),
      ).resolves.toBe('cleaned');
      expect(definition.handler).toHaveBeenCalledOnce();
    },
  );

  it('rejects duplicate job registrations', () => {
    const registry = new RegisteredJobRegistry();
    registry.register(cleanupDefinition());

    expect(() => registry.register(cleanupDefinition())).toThrow(
      'already registered',
    );
  });

  it('rejects unknown jobs as unrecoverable', async () => {
    const registry = new RegisteredJobRegistry();

    await expect(
      registry.execute({ name: 'unregistered.job', data: {}, attempt: 1 }),
    ).rejects.toBeInstanceOf(UnrecoverableJobError);
  });

  it('rejects invalid payloads without invoking the handler', async () => {
    const registry = new RegisteredJobRegistry();
    const definition = cleanupDefinition();
    registry.register(definition);

    await expect(
      registry.execute({
        name: 'metadata.cleanup',
        data: { cutoff: 'not-a-date' },
        attempt: 1,
      }),
    ).rejects.toThrow('payload validation failed');
    expect(definition.handler).not.toHaveBeenCalled();
  });

  it('rejects invalid attempts and empty idempotency keys', async () => {
    const registry = new RegisteredJobRegistry();
    registry.register(cleanupDefinition());

    await expect(
      registry.execute({
        name: 'metadata.cleanup',
        data: { cutoff: '2026-12-01T00:00:00.000Z' },
        attempt: 0,
      }),
    ).rejects.toBeInstanceOf(UnrecoverableJobError);

    const emptyKeyRegistry = new RegisteredJobRegistry();
    emptyKeyRegistry.register(
      cleanupDefinition({ idempotencyKey: () => '   ' }),
    );
    await expect(
      emptyKeyRegistry.execute({
        name: 'metadata.cleanup',
        data: { cutoff: '2026-12-01T00:00:00.000Z' },
        attempt: 1,
      }),
    ).rejects.toBeInstanceOf(UnrecoverableJobError);
  });

  it('rejects attempts beyond the registered retry policy', async () => {
    const registry = new RegisteredJobRegistry();
    registry.register(cleanupDefinition());

    await expect(
      registry.execute({
        name: 'metadata.cleanup',
        data: { cutoff: '2026-12-01T00:00:00.000Z' },
        attempt: 4,
      }),
    ).rejects.toBeInstanceOf(UnrecoverableJobError);
  });

  it('rejects concurrent executions with the same idempotency key', async () => {
    const registry = new RegisteredJobRegistry();
    let release: (() => void) | undefined;
    registry.register(
      cleanupDefinition({
        handler: async () =>
          new Promise<string>((resolve) => {
            release = () => resolve('cleaned');
          }),
      }),
    );

    const job = {
      name: 'metadata.cleanup',
      data: { cutoff: '2026-12-01T00:00:00.000Z' },
      attempt: 1,
    };
    const first = registry.execute(job);
    await Promise.resolve();

    await expect(registry.execute(job)).rejects.toBeInstanceOf(UnrecoverableJobError);
    release?.();
    await expect(first).resolves.toBe('cleaned');
  });

  it('enforces each registered job execution timeout and aborts its signal', async () => {
    const registry = new RegisteredJobRegistry();
    let receivedSignal: AbortSignal | undefined;
    registry.register(
      cleanupDefinition({
        timeoutMs: 5,
        handler: async (_payload, context) => {
          receivedSignal = context.signal;
          return new Promise<string>(() => undefined);
        },
      }),
    );

    await expect(
      registry.execute({
        name: 'metadata.cleanup',
        data: { cutoff: '2026-12-01T00:00:00.000Z' },
        attempt: 1,
      }),
    ).rejects.toBeInstanceOf(JobExecutionTimeoutError);
    expect(receivedSignal?.aborted).toBe(true);
  });

  it(
    'keeps an idempotency key locked after timeout until the original handler settles',
    async () => {
        const registry = new RegisteredJobRegistry();
        let calls = 0;
        let releaseFirst: (() => void) | undefined;
        registry.register(
          cleanupDefinition({
            timeoutMs: 5,
            handler: async () => {
              calls += 1;
              if (calls === 1) {
                return new Promise<string>((resolve) => {
                  releaseFirst = () => resolve('first');
                });
              }
              return 'second';
            },
          }),
        );
        const job = {
          name: 'metadata.cleanup',
          data: { cutoff: '2026-12-01T00:00:00.000Z' },
          attempt: 1,
        };
    
        const first = registry.execute(job);
        await expect(first).rejects.toBeInstanceOf(JobExecutionTimeoutError);
        await expect(registry.execute(job)).rejects.toBeInstanceOf(UnrecoverableJobError);
    
        releaseFirst?.();
        await new Promise((resolve) => setTimeout(resolve, 0));
        await expect(registry.execute(job)).resolves.toBe('second');
        expect(calls).toBe(2);
    },
  );

  it('exposes the approved per-job retry policy to the queue adapter', () => {
    const registry = new RegisteredJobRegistry();
    const definition = cleanupDefinition();
    registry.register(definition);

    expect(registry.retryPolicy('metadata.cleanup')).toEqual(definition.retry);
  });

  it('propagates handler failures for the queue adapter to classify', async () => {
    const registry = new RegisteredJobRegistry();
    registry.register(
      cleanupDefinition({
        handler: async () => {
          throw new Error('temporary database failure');
        },
      }),
    );

    await expect(
      registry.execute({
        name: 'metadata.cleanup',
        data: { cutoff: '2026-12-01T00:00:00.000Z' },
        attempt: 1,
      }),
    ).rejects.toThrow('temporary database failure');
  });

  it('validates retry and timeout limits when registering a job', () => {
    const registry = new RegisteredJobRegistry();

    expect(() =>
      registry.register(cleanupDefinition({ timeoutMs: 0 })),
    ).toThrow('positive integer timeoutMs');
    expect(() =>
      registry.register(
        cleanupDefinition({
          retry: { attempts: 0, backoff: { type: 'fixed', delay: 100 } },
        }),
      ),
    ).toThrow('at least one attempt');
    expect(() =>
      registry.register(
        cleanupDefinition({
          retry: {
            attempts: 2,
            backoff: { type: 'fixed', delay: -1 },
          },
        }),
      ),
    ).toThrow('non-negative backoff delay');
  });
});
