import { describe, expect, it } from 'vitest';

import { createWorkerPostgresConnection } from './database-connection.js';

describe('createWorkerPostgresConnection', () => {
  it('requires a direct database URL', () => {
    expect(() => createWorkerPostgresConnection(undefined)).toThrow(
      'DATABASE_DIRECT_URL is required',
    );
  });

  it('rejects malformed and non-PostgreSQL URLs', () => {
    expect(() => createWorkerPostgresConnection('not-a-url')).toThrow(
      'valid PostgreSQL URL',
    );
    expect(() =>
      createWorkerPostgresConnection('redis://localhost:6379/0'),
    ).toThrow('PostgreSQL protocol');
  });

  it('rejects the Neon pooled endpoint', () => {
    expect(() =>
      createWorkerPostgresConnection(
        'postgresql://worker:secret@ep-example-pooler.us-east-2.aws.neon.tech/botcloud',
      ),
    ).toThrow('direct Neon endpoint');
  });

  it('uses one bounded pool connection and lets BullMQ manage its schema', () => {
    const connectionString =
      'postgresql://worker:secret@ep-example.us-east-2.aws.neon.tech/botcloud?sslmode=require';

    expect(createWorkerPostgresConnection(connectionString)).toEqual({
      connectionString,
      max: 1,
      migrate: true,
    });
  });
});
