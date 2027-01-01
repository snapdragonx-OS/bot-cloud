import { describe, expect, it } from 'vitest';

import { createSecurityEvent, emitSecurityEvent, serializeSecurityEvent, SECURITY_EVENT_CODES } from './security-event.js';

describe('structured security event contract', () => {
  it('defines the currently listed baseline event codes', () => {
    expect(SECURITY_EVENT_CODES).toHaveLength(8);
    expect(new Set(SECURITY_EVENT_CODES).size).toBe(8);
  });

  it('adds UTC timestamp, service, env, and approved contextual metadata', () => {
    const event = createSecurityEvent(
      {
        event_code: 'TENANT_ACCESS_DENIED',
        severity: 'warn',
        error_code: 'owner_scope_mismatch',
        correlation_id: 'corr_12345678',
        tenant_ref: 'sha256_1234567890abcdef',
      },
      {
        service: 'api',
        env: 'test',
        now: new Date('2027-01-01T12:00:00.000Z'),
      },
    );

    expect(event).toEqual({
      timestamp: '2027-01-01T12:00:00.000Z',
      service: 'api',
      env: 'test',
      event_code: 'TENANT_ACCESS_DENIED',
      severity: 'warn',
      error_code: 'owner_scope_mismatch',
      correlation_id: 'corr_12345678',
      tenant_ref: 'sha256_1234567890abcdef',
    });
    expect(serializeSecurityEvent(event)).toContain('"timestamp":"2027-01-01T12:00:00.000Z"');
  });

  it('permits categorical reason codes only for tool and link-fetch rejection events', () => {
    const event = createSecurityEvent(
      { event_code: 'AI_LINK_FETCH_REJECTED', severity: 'warn', reason_code: 'ssrf_private_ip' },
      { service: 'api', env: 'test' },
    );
    expect(event.reason_code).toBe('ssrf_private_ip');
    expect(() =>
      createSecurityEvent(
        { event_code: 'AI_LINK_FETCH_REJECTED', severity: 'warn', reason_code: 'https://private.example/path' },
        { service: 'api', env: 'test' },
      ),
    ).toThrow('categorical code');
  });

  it('does not throw when event metadata or the log sink fails', () => {
    expect(
      emitSecurityEvent(
        { event_code: 'WORKER_JOB_FAILED', severity: 'error' },
        { service: 'worker', env: 'test' },
        () => {
          throw new Error('sink failure');
        },
      ),
    ).toBe(false);
    expect(
      emitSecurityEvent(
        { event_code: 'WORKER_JOB_FAILED', severity: 'error', job_id: 'raw job id with spaces' },
        { service: 'worker', env: 'test' },
        () => undefined,
      ),
    ).toBe(false);
  });

  it('rejects raw or malformed contextual identifiers and missing service metadata', () => {
    expect(() =>
      createSecurityEvent(
        { event_code: 'WORKER_JOB_FAILED', severity: 'error', tenant_ref: '628123456789@s.whatsapp.net' },
        { service: 'worker', env: 'test' },
      ),
    ).toThrow('opaque reference');
    expect(() =>
      createSecurityEvent(
        { event_code: 'WORKER_JOB_FAILED', severity: 'error' },
        { service: '', env: 'test' },
      ),
    ).toThrow('service and env are required');
  });
});
