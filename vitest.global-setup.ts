import { runMigrations } from './packages/database/src/migrate.js';

export default async function setupDatabaseForIntegrationTests(): Promise<void> {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (connectionString) await runMigrations(connectionString);
}
