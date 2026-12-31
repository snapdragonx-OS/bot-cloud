import { EventEmitter } from 'node:events';
import type { Pool, PoolClient } from 'pg';
import { describe, expect, it, vi } from 'vitest';

import { PostgresOwnedBotRuntimeLease } from './postgres-owned-bot-runtime-lease.js';

function fakeClient(acquired: boolean) {
  const client = new EventEmitter() as EventEmitter & {
    query: ReturnType<typeof vi.fn>;
    release: ReturnType<typeof vi.fn>;
  };
  client.query = vi.fn().mockImplementation(async (query: string) => ({
    rows: query.includes('pg_try_advisory_lock') ? [{ acquired }] : [{ pg_advisory_unlock: true }],
  }));
  client.release = vi.fn();
  return client as unknown as PoolClient &
    EventEmitter & {
      query: ReturnType<typeof vi.fn>;
      release: ReturnType<typeof vi.fn>;
    };
}

describe('PostgresOwnedBotRuntimeLease', () => {
  it('holds one advisory lock for a bot and rejects a competing API instance', async () => {
    const firstClient = fakeClient(true);
    const secondClient = fakeClient(false);
    const pool = {
      connect: vi.fn().mockResolvedValueOnce(firstClient).mockResolvedValueOnce(secondClient),
    } as unknown as Pool;

    const first = new PostgresOwnedBotRuntimeLease(pool);
    const second = new PostgresOwnedBotRuntimeLease(pool);

    await expect(first.acquire('own-1')).resolves.toBe(true);
    await expect(first.acquire('own-1')).resolves.toBe(true);
    await expect(second.acquire('own-1')).resolves.toBe(false);
    expect(first.isHeld('own-1')).toBe(true);
    expect(second.isHeld('own-1')).toBe(false);

    await first.release('own-1');
    expect(first.isHeld('own-1')).toBe(false);
    expect(firstClient.query).toHaveBeenLastCalledWith('SELECT pg_advisory_unlock(hashtextextended($1, 0))', [
      'bot-cloud:own-bot:own-1',
    ]);
    expect(firstClient.release).toHaveBeenCalledWith(false);
  });

  it('stops advertising ownership and notifies the runtime when its database session is lost', async () => {
    const client = fakeClient(true);
    const pool = { connect: vi.fn().mockResolvedValue(client) } as unknown as Pool;
    const lease = new PostgresOwnedBotRuntimeLease(pool);
    const onLost = vi.fn();
    lease.setOnLost(onLost);

    await lease.acquire('own-2');
    client.emit('error', new Error('connection lost'));
    // Lease-loss notifications are deliberately dispatched asynchronously so a
    // rejected runtime callback cannot escape as an unhandled rejection.
    await Promise.resolve();
    await Promise.resolve();

    expect(lease.isHeld('own-2')).toBe(false);
    expect(onLost).toHaveBeenCalledWith('own-2', expect.any(Error));
    expect(client.release).toHaveBeenCalledWith(true);
  });
  it('contains a rejected lease-loss notification without retaining ownership', async () => {
    const client = fakeClient(true);
    const pool = { connect: vi.fn().mockResolvedValue(client) } as unknown as Pool;
    const lease = new PostgresOwnedBotRuntimeLease(pool);
    const onLost = vi.fn().mockRejectedValue(new Error('runtime cleanup failed'));
    lease.setOnLost(onLost);

    await lease.acquire('own-callback-failure');
    client.emit('error', new Error('connection lost'));
    await Promise.resolve();
    await Promise.resolve();

    expect(lease.isHeld('own-callback-failure')).toBe(false);
    expect(onLost).toHaveBeenCalledWith('own-callback-failure', expect.any(Error));
    expect(client.release).toHaveBeenCalledWith(true);
  });

  it('uses the configured namespace consistently for Master Bot ownership', async () => {
    const client = fakeClient(true);
    const pool = { connect: vi.fn().mockResolvedValue(client) } as unknown as Pool;
    const lease = new PostgresOwnedBotRuntimeLease(pool, 'master-bot');

    await expect(lease.acquire('master-bot')).resolves.toBe(true);
    expect(client.query).toHaveBeenNthCalledWith(
      1,
      'SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS acquired',
      ['bot-cloud:master-bot:master-bot'],
    );

    await lease.release('master-bot');
    expect(client.query).toHaveBeenNthCalledWith(2, 'SELECT pg_advisory_unlock(hashtextextended($1, 0))', [
      'bot-cloud:master-bot:master-bot',
    ]);
  });
});
