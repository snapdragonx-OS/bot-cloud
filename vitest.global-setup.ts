import { runMigrations } from '@bot-cloud/database';

export default async function setupDatabaseForIntegrationTests(): Promise<void> {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (connectionString) await runMigrations(connectionString);
}
