// No personal data in traces: personal keys are redacted, e-mail addresses masked everywhere.
const PERSONAL_KEY = /e-?mail|name|phone|password|token|secret|address|birth|^ip$/i;
const EMAIL = /[^\s@"']+@[^\s@"']+\.[^\s@"']+/g;

export const scrubText = (text: string): string => text.replace(EMAIL, '[email]');

function scrubValue(value: unknown): unknown {
  if (typeof value === 'string') return scrubText(value);
  if (Array.isArray(value)) return value.map(scrubValue);
  if (value !== null && typeof value === 'object') return scrub(value as Record<string, unknown>);
  return value;
}

export function scrub(attrs: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(attrs).map(([k, v]) => [k, PERSONAL_KEY.test(k) ? '[redacted]' : scrubValue(v)]),
  );
}
