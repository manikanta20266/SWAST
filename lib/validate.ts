/**
 * Input validation. Action logs and notes must never contain individual
 * identifiers, so obvious PII patterns are blocked before saving.
 */

const PATTERNS: { name: string; test: (text: string) => boolean }[] = [
  { name: 'email address', test: (text) => /[\w.+-]+@[\w-]+\.[\w.]{2,}/.test(text) },
  { name: '10-digit phone number', test: (text) => /\b[6-9]\d{9}\b/.test(text.replace(/[\s-]/g, '')) },
  { name: '12-digit ID number', test: (text) => /\b\d{12}\b/.test(text.replace(/[\s-]/g, '')) },
  { name: 'long digit sequence', test: (text) => /\b\d{9,}\b/.test(text.replace(/[\s-]/g, '')) },
];

export function findPII(text: string): string[] {
  const found: string[] = [];
  for (const pattern of PATTERNS) {
    if (pattern.test(text)) found.push(pattern.name);
  }
  return found;
}

export class ValidationError extends Error {}

export function assertNoPII(...texts: (string | null | undefined)[]): void {
  for (const text of texts) {
    if (!text) continue;
    const found = findPII(text);
    if (found.length > 0) {
      throw new ValidationError(
        `Remove individual identifiers before saving. This form must not collect names, phone numbers, emails or ID numbers (found: ${found.join(', ')}).`,
      );
    }
  }
}

export function cleanText(value: unknown, maxLength = 600): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

export function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

/**
 * Optional whole-number field. Absent, null, blank or malformed values mean
 * "not supplied" and return null, so an update can leave a stored value
 * untouched. Only finite integers are accepted; supplied values are clamped to
 * the allowed range. Fractions are rejected rather than rounded, so a typo can
 * never silently become a different count.
 */
export function parseOptionalInt(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined) return null;

  let parsed: number;
  if (typeof value === 'number') {
    parsed = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return null;
    // Decimal digits only: rejects hex, exponents and trailing text.
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) return null;
    parsed = Number(trimmed);
  } else {
    return null;
  }

  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) return null;
  return Math.min(max, Math.max(min, parsed));
}
