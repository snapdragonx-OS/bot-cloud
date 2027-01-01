const SENSITIVE_ASSIGNMENT =
  /((?:password|passwd|token|secret|api[_-]?key|authorization|cookie|access[_-]?key|refresh[_-]?token|private[_-]?key)\\s*[=:]\\s*)(?:"[^"]*"|'[^']*'|[^\\s,;]+)/gi;

/**
 * Redacts common credentials and personal/provider identifiers before an
 * operational error is written to application logs or startup output.
 * This function is intentionally string-only and cannot inspect/serialize
 * arbitrary objects supplied by an error path.
 */
export function redactSensitiveValues(value: string): string {
  try {
    return value
      .replace(/\\b(postgres(?:ql)?|https?|wss?):\\/\\/[^\\s"'<>]+/gi, '$1://[REDACTED]')
      .replace(/\\b(Bearer|Basic)\\s+[^\\s,;]+/gi, '$1 [REDACTED]')
      .replace(SENSITIVE_ASSIGNMENT, '$1[REDACTED]')
      .replace(/\\b[A-Za-z0-9._:-]{6,}@(s\\.whatsapp\\.net|g\\.us|lid)\\b/gi, '[REDACTED]')
      .replace(/\\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}\\b/gi, '[REDACTED]')
      .replace(/\\b\\+?\\d[\\d\\s().-]{6,}\\d\\b/g, '[REDACTED]')
      .replace(/\\beyJ[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}\\b/g, '[REDACTED]');
  } catch {
    return '[REDACTED:UNAVAILABLE_ERROR_TEXT]';
  }
}

const MAX_ERROR_DEPTH = 4;
const MAX_ERROR_TEXT_LENGTH = 1_000;

function safeRead(value: unknown, key: PropertyKey): unknown {
  try {
    if ((typeof value !== 'object' && typeof value !== 'function') || value === null) return undefined;
    return Reflect.get(value, key);
  } catch {
    return undefined;
  }
}

function safeText(value: unknown): string {
  try {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
    return '';
  } catch {
    return '';
  }
}

function summarizeError(error: unknown, depth: number, seen: WeakSet<object>): string {
  if (depth > MAX_ERROR_DEPTH) return '[CAUSE_DEPTH_LIMIT]';
  if (error === null || error === undefined) return 'Unknown error';
  if (typeof error === 'string') return '[NON_ERROR_THROWN_STRING]';
  if (typeof error !== 'object' && typeof error !== 'function') return '[NON_ERROR_THROWN_VALUE]';

  try {
    const object = error as object;
    if (seen.has(object)) return '[CIRCULAR_ERROR_CAUSE]';
    seen.add(object);

    if (typeof Buffer !== 'undefined' && Buffer.isBuffer(error)) {
      return `[Buffer redacted: ${error.length} bytes]`;
    }
    if (typeof URL !== 'undefined' && error instanceof URL) return '[URL redacted]';
    if (typeof URLSearchParams !== 'undefined' && error instanceof URLSearchParams) {
      return '[URLSearchParams redacted]';
    }
    if (typeof Headers !== 'undefined' && error instanceof Headers) return '[Headers redacted]';

    const name = safeText(safeRead(error, 'name')) || 'Error';
    // Error messages are untrusted and may contain prompts, message bodies,
    // provider payloads, URLs, or identifiers. Log type/cause metadata only.
    const parts = [name];

    const errors = safeRead(error, 'errors');
    if (Array.isArray(errors)) {
      const nested = errors.slice(0, 8).map((item) => summarizeError(item, depth + 1, seen));
      parts.push(`AggregateError[${nested.join(' | ')}]`);
    }

    const cause = safeRead(error, 'cause');
    if (cause !== undefined) parts.push(`cause=${summarizeError(cause, depth + 1, seen)}`);

    return parts.join(': ').slice(0, MAX_ERROR_TEXT_LENGTH);
  } catch {
    return '[UNREADABLE_ERROR_OBJECT]';
  }
}

/**
 * Produces bounded, redacted text from unknown thrown values. Handles circular
 * cause chains, AggregateError, and common data-bearing platform objects
 * without JSON.stringify or invoking custom toJSON methods.
 */
export function safeOperationalErrorText(error: unknown): string {
  try {
    const summary = summarizeError(error, 0, new WeakSet<object>());
    return redactSensitiveValues(summary).slice(0, MAX_ERROR_TEXT_LENGTH);
  } catch {
    return '[REDACTED:UNAVAILABLE_ERROR_TEXT]';
  }
}
