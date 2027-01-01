export const SECURITY_EVENT_CODES = [
  'RUNTIME_LEASE_LOST',
  'IDENTITY_MISMATCH',
  'AUTH_STATE_PERSISTENCE_FAILED',
  'OUTBOUND_RECEIPT_PERSISTENCE_FAILED',
  'TENANT_ACCESS_DENIED',
  'TOOL_EXECUTION_REJECTED',
  'AI_LINK_FETCH_REJECTED',
  'WORKER_JOB_FAILED',
] as const;

export type SecurityEventCode = (typeof SECURITY_EVENT_CODES)[number];
export type SecurityEventSeverity = 'info' | 'warn' | 'error';

interface SecurityEventBase {
  readonly event_code: SecurityEventCode;
  readonly severity: SecurityEventSeverity;
  readonly error_code?: string;
  readonly correlation_id?: string;
  readonly job_id?: string;
  /** Opaque or one-way hashed tenant reference only; never a raw account identifier. */
  readonly tenant_ref?: string;
}

export type SecurityEventInput =
  | (SecurityEventBase & {
      readonly event_code: 'TOOL_EXECUTION_REJECTED' | 'AI_LINK_FETCH_REJECTED';
      readonly reason_code?: string;
    })
  | (SecurityEventBase & {
      readonly event_code: Exclude<SecurityEventCode, 'TOOL_EXECUTION_REJECTED' | 'AI_LINK_FETCH_REJECTED'>;
      readonly reason_code?: never;
    });

export interface SecurityEventContext {
  readonly service: string;
  readonly env: string;
  readonly now?: Date;
}

export interface SecurityEventRecord {
  readonly timestamp: string;
  readonly service: string;
  readonly env: string;
  readonly event_code: SecurityEventCode;
  readonly severity: SecurityEventSeverity;
  readonly error_code?: string;
  readonly reason_code?: string;
  readonly correlation_id?: string;
  readonly job_id?: string;
  readonly tenant_ref?: string;
}

const SAFE_CODE = /^[a-z][a-z0-9_]{0,63}$/;
const SAFE_REFERENCE = /^[A-Za-z0-9_-]{8,128}$/;
const SAFE_JOB_ID = /^[A-Za-z0-9_.:-]{1,128}$/;

function safeCode(value: string, field: string): string {
  if (!SAFE_CODE.test(value)) throw new Error(`Security event ${field} must be a categorical code.`);
  return value;
}

function safeReference(value: string, field: string): string {
  if (!SAFE_REFERENCE.test(value)) throw new Error(`Security event ${field} must be an opaque reference.`);
  return value;
}

function safeJobId(value: string): string {
  if (!SAFE_JOB_ID.test(value)) throw new Error('Security event job_id must be a bounded identifier.');
  return value;
}

/**
 * Builds an allowlisted, content-free security event. The caller supplies
 * service/environment metadata; no arbitrary object or message payload is copied.
 */
export function createSecurityEvent(input: SecurityEventInput, context: SecurityEventContext): SecurityEventRecord {
  if (!context.service.trim() || !context.env.trim()) {
    throw new Error('Security event service and env are required.');
  }
  const timestamp = (context.now ?? new Date()).toISOString();
  const record: SecurityEventRecord = {
    timestamp,
    service: context.service,
    env: context.env,
    event_code: input.event_code,
    severity: input.severity,
    ...(input.error_code ? { error_code: safeCode(input.error_code, 'error_code') } : {}),
    ...(input.correlation_id
      ? { correlation_id: safeReference(input.correlation_id, 'correlation_id') }
      : {}),
    ...(input.job_id ? { job_id: safeJobId(input.job_id) } : {}),
    ...(input.tenant_ref ? { tenant_ref: safeReference(input.tenant_ref, 'tenant_ref') } : {}),
    ...('reason_code' in input && input.reason_code
      ? { reason_code: safeCode(input.reason_code, 'reason_code') }
      : {}),
  };
  return record;
}

export function serializeSecurityEvent(record: SecurityEventRecord): string {
  return JSON.stringify(record);
}

/**
 * Best-effort error-path writer. Invalid metadata or a failing log sink must
 * never replace or mask the original application failure.
 */
export function emitSecurityEvent(
  input: SecurityEventInput,
  context: SecurityEventContext,
  write: (serialized: string) => void,
): boolean {
  try {
    write(serializeSecurityEvent(createSecurityEvent(input, context)));
    return true;
  } catch {
    return false;
  }
}
