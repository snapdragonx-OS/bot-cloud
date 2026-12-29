import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { Queue, Worker, createPostgresBackend, runMigrations } from 'bullmq';

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) throw new Error('TEST_DATABASE_URL is required for the BullMQ PostgreSQL smoke test.');

const migrationPool = new Pool({ connectionString, max: 1 });
try {
  const client = await migrationPool.connect();
  try {
    await runMigrations(client);
  } finally {
    client.release();
  }
} finally {
  await migrationPool.end();
}

const queueName = `bullmq-ci-${randomUUID()}`;
const jobId = randomUUID();
const nonce = randomUUID();
const connection = { connection: connectionString };
const queue = new Queue(queueName, connection, createPostgresBackend);
const worker = new Worker(queueName, async (job) => ({ nonce: job.data.nonce }), connection, createPostgresBackend);

try {
  await worker.waitUntilReady();

  const completed = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('BullMQ PostgreSQL smoke job timed out.')), 15_000);
    worker.on('completed', (job, result) => {
      if (job.id !== jobId) return;
      clearTimeout(timeout);
      resolve(result);
    });
    worker.on('failed', (job, error) => {
      if (job?.id !== jobId) return;
      clearTimeout(timeout);
      reject(error);
    });
    worker.on('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });

  await queue.add('ci-smoke', { nonce }, { jobId, removeOnComplete: true, removeOnFail: true });
  const result = await completed;
  if (result?.nonce !== nonce) throw new Error('BullMQ PostgreSQL smoke job returned an unexpected result.');

  const schedulerId = `ci-scheduler-${randomUUID()}`;
  await queue.upsertJobScheduler(
    schedulerId,
    { every: 60_000 },
    {
      name: 'ci-scheduler-smoke',
      data: { nonce },
      opts: { attempts: 1, removeOnComplete: true, removeOnFail: true },
    },
  );
  const scheduler = await queue.getJobScheduler(schedulerId);
  if (!scheduler) throw new Error('BullMQ PostgreSQL job scheduler was not persisted.');
  await queue.removeJobScheduler(schedulerId);
} finally {
  await worker.close();
  await queue.close();
}
