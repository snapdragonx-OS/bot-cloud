import { runMigrations } from './migrate.js';

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The local migration command is disabled when NODE_ENV=production.');
  }

  const connectionString = process.env.DATABASE_DIRECT_URL;
  const testConnectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString || !testConnectionString) {
    throw new Error('Set DATABASE_DIRECT_URL and TEST_DATABASE_URL for the same non-production database.');
  }

  const directUrl = new URL(connectionString);
  const testUrl = new URL(testConnectionString);
  const isPostgres = (url: URL): boolean => url.protocol === 'postgres:' || url.protocol === 'postgresql:';
  const normalizeHost = (hostname: string): string => hostname.replace('-pooler.', '.');
  if (!isPostgres(directUrl) || !isPostgres(testUrl)) {
    throw new Error('DATABASE_DIRECT_URL and TEST_DATABASE_URL must use PostgreSQL.');
  }
  if (
    directUrl.hostname.includes('-pooler.') ||
    normalizeHost(directUrl.hostname) !== normalizeHost(testUrl.hostname) ||
    directUrl.pathname !== testUrl.pathname
  ) {
    throw new Error('DATABASE_DIRECT_URL must be the direct endpoint for the same database as TEST_DATABASE_URL.');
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
