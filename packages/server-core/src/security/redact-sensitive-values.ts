const SENSITIVE_ASSIGNMENT =
  /((?:password|passwd|token|secret|api[_-]?key|authorization|cookie|access[_-]?key|refresh[_-]?token|private[_-]?key)\s*[=:]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;

/**
 * Redacts common credentials and personal/provider identifiers before an
 * operational error is written to application logs or startup output.
 */
export function redactSensitiveValues(value: string): string {
  return value
    .replace(/\b(postgres(?:ql)?|https?|wss?):\/\/[^\s"'<>]+/gi, '$1://[REDACTED]')
    .replace(/\b(Bearer|Basic)\s+[^\s,;]+/gi, '$1 [REDACTED]')
    .replace(SENSITIVE_ASSIGNMENT, '$1[REDACTED]')
    .replace(/\b[A-Za-z0-9._:-]{6,}@(s\.whatsapp\.net|g\.us|lid)\b/gi, '[REDACTED]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED]')
    .replace(/\b\+?\d[\d\s().-]{6,}\d\b/g, '[REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]');
}
