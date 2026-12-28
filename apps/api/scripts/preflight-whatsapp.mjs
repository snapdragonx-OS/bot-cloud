import process from 'node:process';

function fail(message) {
  process.stderr.write(`[FAIL] ${message}\n`);
  process.exitCode = 1;
}

function isE164(value) {
  return typeof value === 'string' && /^\+[1-9]\d{7,14}$/.test(value);
}

function isPostgresUrl(value) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'postgres:' || url.protocol === 'postgresql:';
  } catch {
    return false;
  }
}

const environment = process.env.NODE_ENV || 'development';
if (environment === 'production') {
  fail('Local WhatsApp verification must not run with NODE_ENV=production.');
}
if (!['development', 'test'].includes(environment)) {
  fail('NODE_ENV must be development or test for local WhatsApp verification.');
}

const owner = process.env.OWNER_WHATSAPP_NUMBER;
const master = process.env.MASTER_BOT_WHATSAPP_NUMBER;
if (!isE164(owner)) fail('OWNER_WHATSAPP_NUMBER must be a valid E.164 number.');
if (!isE164(master)) fail('MASTER_BOT_WHATSAPP_NUMBER must be a valid dedicated test number in E.164 format.');
if (isE164(owner) && isE164(master) && owner === master) {
  fail('OWNER_WHATSAPP_NUMBER and MASTER_BOT_WHATSAPP_NUMBER must be different.');
}

if (!isPostgresUrl(process.env.TEST_DATABASE_URL)) {
  fail('TEST_DATABASE_URL must point to a non-production PostgreSQL database (pooled connection).');
}
if (!isPostgresUrl(process.env.DATABASE_DIRECT_URL)) {
  fail('DATABASE_DIRECT_URL must point to the same non-production PostgreSQL database (direct connection).');
}
if (isPostgresUrl(process.env.TEST_DATABASE_URL) && isPostgresUrl(process.env.DATABASE_DIRECT_URL)) {
  const pooledUrl = new URL(process.env.TEST_DATABASE_URL);
  const directUrl = new URL(process.env.DATABASE_DIRECT_URL);
  const normalizeHost = (hostname) => hostname.replace('-pooler.', '.');
  if (
    directUrl.hostname.includes('-pooler.') ||
    normalizeHost(pooledUrl.hostname) !== normalizeHost(directUrl.hostname) ||
    pooledUrl.pathname !== directUrl.pathname
  ) {
    fail('DATABASE_DIRECT_URL must be the direct endpoint for the same database as TEST_DATABASE_URL.');
  }
}

if (!/^[0-9a-fA-F]{64}$/.test(process.env.BOT_AUTH_ENCRYPTION_KEY || '')) {
  fail('BOT_AUTH_ENCRYPTION_KEY must contain exactly 64 hexadecimal characters (32 bytes).');
}

if (process.exitCode !== 1) {
  const mask = (value) => `+${value.slice(1, 4)}***${value.slice(-2)}`;
  process.stdout.write('WhatsApp local preflight passed.\n');
  process.stdout.write(`Environment: ${environment}\n`);
  process.stdout.write(`OWNER identity: ${mask(owner)}\n`);
  process.stdout.write(`Master Bot test identity: ${mask(master)}\n`);
  process.stdout.write('Database URLs: PostgreSQL values present; connection strings were not printed.\n');
  process.stdout.write('Auth-state encryption key: valid format; value was not printed.\n');
}
