import { runMigrations } from './migrate.js';

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The local migration command is disabled when NODE_ENV=production.');
  }

  const connectionString = process.env.DATABASE_DIRECT_URL;
  if (!connectionString) {
    throw new Error('Set DATABASE_DIRECT_URL to the direct connection string for the non-production test database.');
  }

  const url = new URL(connectionString);
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('DATABASE_DIRECT_URL must use PostgreSQL.');
  }

  await runMigrations(connectionString);
  process.stdout.write('Non-production database migrations completed successfully.\n');
}

main().catch((error: unknown) => {
  process.stderr.write(
    `Local database migration failed: ${error instanceof Error ? error.message : 'Unknown error'}\n`,
  );
  process.exitCode = 1;
});
