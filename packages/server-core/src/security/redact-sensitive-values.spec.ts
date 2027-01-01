import { describe, expect, it } from 'vitest';

import { redactSensitiveValues, safeOperationalErrorText } from './redact-sensitive-values.js';

describe('operational log redaction', () => {
  it('redacts credentials, URLs, phone numbers, JIDs, email addresses, and JWT-like values', () => {
    const value = [
      'postgres://user:password@db.example.com/private?token=abc',
      'Bearer abc.def.ghi',
      'api_key=top-secret',
      '+6281234567890',
      '628123456789@s.whatsapp.net',
      'person@example.com',
      'eyJabcdefghijk.abcdefghijk.abcdefghijk',
    ].join(' ');

    const result = redactSensitiveValues(value);
    expect(result).not.toContain('password@');
    expect(result).not.toContain('token=abc');
    expect(result).not.toContain('top-secret');
    expect(result).not.toContain('+6281234567890');
    expect(result).not.toContain('628123456789@s.whatsapp.net');
    expect(result).not.toContain('person@example.com');
    expect(result).not.toContain('eyJabcdefghijk');
  });

  it('handles circular causes and bounds nested cause traversal', () => {
    const circular = new Error('outer token=secret');
    Object.defineProperty(circular, 'cause', { value: circular });
    expect(safeOperationalErrorText(circular)).toContain('[CIRCULAR_ERROR_CAUSE]');

    let nested: unknown = new Error('deepest');
    for (let index = 0; index < 8; index += 1) {
      const next = new Error(`cause-${index}`);
      Object.defineProperty(next, 'cause', { value: nested });
      nested = next;
    }
    expect(safeOperationalErrorText(nested)).toContain('[CAUSE_DEPTH_LIMIT]');
  });

  it('never emits arbitrary error messages that may contain prompts or message content', () => {
    const error = new Error('private prompt text IMAGE_BYTES:secret user message');
    expect(safeOperationalErrorText(error)).toBe('Error');
    expect(safeOperationalErrorText(error)).not.toContain('private prompt text');
    expect(safeOperationalErrorText(error)).not.toContain('IMAGE_BYTES');
    expect(safeOperationalErrorText(error)).not.toContain('secret user message');
  });

  it('handles AggregateError and redacts nested causes', () => {
    const aggregate = new AggregateError(
      [new Error('provider token=private-value'), new Error('phone +6281234567890')],
      'multiple failures',
    );
    const result = safeOperationalErrorText(aggregate);
    expect(result).toContain('AggregateError');
    expect(result).not.toContain('private-value');
    expect(result).not.toContain('+6281234567890');
  });

  it('does not serialize the contents of Headers, URLSearchParams, URL, or Buffer', () => {
    const values: unknown[] = [
      new Headers({ authorization: 'Bearer private-token' }),
      new URLSearchParams('token=private-token&prompt=private-prompt'),
      new URL('https://user:password@example.com/?token=private-token'),
      Buffer.from('private-image-payload'),
    ];

    for (const value of values) {
      const result = safeOperationalErrorText(value);
      expect(result).not.toContain('private-token');
      expect(result).not.toContain('private-prompt');
      expect(result).not.toContain('private-image-payload');
      expect(result).not.toContain('password');
    }
  });

  it('fails closed for hostile property getters and non-Error thrown values', () => {
    const hostile = Object.defineProperty({}, 'message', {
      get() {
        throw new Error('getter token=private-value');
      },
    });
    expect(() => safeOperationalErrorText(hostile)).not.toThrow();
    expect(safeOperationalErrorText(hostile)).not.toContain('private-value');
    expect(safeOperationalErrorText(Symbol('opaque'))).toBe('[NON_ERROR_THROWN_VALUE]');
  });
});
