import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

const DEFAULT_MIGRATIONS_FOLDER = join(dirname(fileURLToPath(import.meta.url)), '..', 'drizzle');

/**
 * Runs Drizzle SQL migrations using a dedicated single-connection pool.
 * Always closes the pool after completion or failure.
 */
export async function runMigrations(
  connectionString: string,
  migrationsFolder: string = DEFAULT_MIGRATIONS_FOLDER,
): Promise<void> {
  const pool = new Pool({ connectionString, max: 1 });
  try {
    const db = drizzle(pool);
    await migrate(db, { migrationsFolder });
  } finally {
    await pool.end();
  }
}

/**
 * Runs migrations using DATABASE_DIRECT_URL (preferred per ADR-005/ADR-006),
 * falling back to DATABASE_URL only if DATABASE_DIRECT_URL is not set.
 */
export async function runDirectMigrations(env: {
  readonly DATABASE_DIRECT_URL?: string;
  readonly DATABASE_URL?: string;
}): Promise<void> {
  const connectionString = env.DATABASE_DIRECT_URL ?? env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_DIRECT_URL or DATABASE_URL is required to run database migrations.');
  }
  await runMigrations(connectionString);
}
