export const RETENTION_QUEUE_NAME = 'bot-cloud-retention';
export const RETENTION_CLEANUP_JOB_NAME = 'retention.cleanup';
export const RETENTION_SCHEDULER_ID = 'retention-cleanup-hourly';

export const COMPLETED_JOB_RETENTION_SECONDS = 24 * 60 * 60;
export const FAILED_JOB_RETENTION_SECONDS = 7 * 24 * 60 * 60;
export const OUTBOUND_RECEIPT_RETENTION_SECONDS = 7 * 24 * 60 * 60;
export const RETENTION_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
export const RETENTION_CLEANUP_BATCH_LIMIT = 1_000;
