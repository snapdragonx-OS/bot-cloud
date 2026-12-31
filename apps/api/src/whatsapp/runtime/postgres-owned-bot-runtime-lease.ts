import type { Pool, PoolClient } from 'pg';

interface HeldLease {
  readonly client: PoolClient;
  readonly onError: (error: Error) => void;
}

/**
 * Holds a PostgreSQL session-level advisory lock for the complete lifetime of
 * an OWN BOT transport. PostgreSQL releases the lock automatically if that
 * dedicated connection is lost.
 */
export class PostgresOwnedBotRuntimeLease {
  private readonly held = new Map<string, HeldLease>();
  private onLost: (botId: string, error: Error) => void | Promise<void> = () => undefined;

  constructor(
    private readonly pool: Pool,
    private readonly namespace = 'own-bot',
  ) {}

  private lockKey(botId: string): string {
    return `bot-cloud:${this.namespace}:${botId}`;
  }

  setOnLost(handler: (botId: string, error: Error) => void | Promise<void>): void {
    this.onLost = handler;
  }

  isHeld(botId: string): boolean {
    return this.held.has(botId);
  }

  async acquire(botId: string): Promise<boolean> {
    if (this.held.has(botId)) return true;

    const client = await this.pool.connect();
    let acquired = false;
    try {
      const result = await client.query<{ acquired: boolean }>(
        'SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS acquired',
        [this.lockKey(botId)],
      );
      acquired = result.rows[0]?.acquired === true;
    } catch (error) {
      client.release(true);
      throw error;
    }

    if (!acquired) {
      client.release();
      return false;
    }

    const onError = (error: Error): void => {
      const current = this.held.get(botId);
      if (current?.client !== client) return;
      this.held.delete(botId);
      client.release(true);
      // Lease loss is already authoritative: the database connection is gone and
      // the local transport must be stopped. The notification is best-effort, but
      // its rejection must never become an unhandled process-level rejection.
      void Promise.resolve()
        .then(() => this.onLost(botId, error))
        .catch(() => undefined);
    };
    client.on('error', onError);
    this.held.set(botId, { client, onError });
    return true;
  }

  async release(botId: string): Promise<void> {
    const lease = this.held.get(botId);
    if (!lease) return;
    this.held.delete(botId);
    lease.client.removeListener('error', lease.onError);
    let discard = false;
    try {
      await lease.client.query('SELECT pg_advisory_unlock(hashtextextended($1, 0))', [this.lockKey(botId)]);
    } catch (error) {
      discard = true;
      throw error;
    } finally {
      lease.client.release(discard);
    }
  }

  async releaseAll(): Promise<void> {
    const botIds = [...this.held.keys()];
    const results = await Promise.allSettled(botIds.map((botId) => this.release(botId)));
    const failure = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
    if (failure) throw failure.reason;
  }
}
