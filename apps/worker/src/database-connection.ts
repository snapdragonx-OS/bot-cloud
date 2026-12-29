export interface WorkerPostgresConnectionOptions {
  connectionString: string;
  max: 1;
  migrate: true;
}

export function createWorkerPostgresConnection(
  databaseDirectUrl: string | undefined,
): WorkerPostgresConnectionOptions {
  if (!databaseDirectUrl) {
    throw new Error('DATABASE_DIRECT_URL is required by the Worker PostgreSQL queue backend.');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(databaseDirectUrl);
  } catch {
    throw new Error('DATABASE_DIRECT_URL must be a valid PostgreSQL URL.');
  }

  if (parsedUrl.protocol !== 'postgres:' && parsedUrl.protocol !== 'postgresql:') {
    throw new Error('DATABASE_DIRECT_URL must use the PostgreSQL protocol.');
  }

  if (/-pooler(?:\.|$)/i.test(parsedUrl.hostname)) {
    throw new Error('DATABASE_DIRECT_URL must use the direct Neon endpoint, not the pooled endpoint.');
  }

  return {
    connectionString: databaseDirectUrl,
    max: 1,
    migrate: true,
  };
}
