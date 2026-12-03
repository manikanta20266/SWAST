/**
 * Privacy engine — the single gate every aggregate passes through.
 *
 * Rules implemented here:
 *  - Primary suppression: any cell whose contributing count n is below MIN_CELL
 *    is never returned with a value or a count.
 *  - Complementary suppression: when a published total plus the other shown
 *    cells would let someone derive a suppressed cell by subtraction, another
 *    (smallest) shown cell is suppressed as well.
 *  - Band limit: at most two broad bands may be combined in one view.
 *
 * Nothing in this file is allowed to accept or return individual rows.
 */

export const ABSOLUTE_MIN_CELL = 10;
export const DEFAULT_MIN_CELL = 20;
export const SUPPRESSED_NOTE = 'Not shown (group too small)';
export const NO_DATA_NOTE = 'No data for this group yet';

export type RawCell = {
  key: string;
  label: string;
  /** Number of contributing responses / records. */
  n: number;
  /** Aggregate value (percentage, score, change...). Never a person-level value. */
  value: number | null;
};

export type SafeCell = {
  key: string;
  label: string;
  n: number | null;
  value: number | null;
  suppressed: boolean;
  note?: string;
};

export function clampMinCell(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MIN_CELL;
  return Math.max(ABSOLUTE_MIN_CELL, Math.round(value));
}

export function toSafeCell(cell: RawCell, minCell: number): SafeCell {
  const min = clampMinCell(minCell);
  const tooSmall = !Number.isFinite(cell.n) || cell.n < min;
  const noData = cell.value === null && !tooSmall;
  if (tooSmall) {
    return { key: cell.key, label: cell.label, n: null, value: null, suppressed: true, note: SUPPRESSED_NOTE };
  }
  if (noData) {
    return { key: cell.key, label: cell.label, n: cell.n, value: null, suppressed: true, note: NO_DATA_NOTE };
  }
  return { key: cell.key, label: cell.label, n: cell.n, value: cell.value, suppressed: false };
}

export function metricCell(key: string, label: string, n: number, value: number | null, minCell: number): SafeCell {
  return toSafeCell({ key, label, n, value }, minCell);
}

export type SuppressionResult = {
  cells: SafeCell[];
  total: SafeCell | null;
  complementaryApplied: boolean;
};

/**
 * Suppress a group of parts plus an optional published total.
 * Applies primary then complementary suppression.
 */
export function suppressWithTotal(parts: RawCell[], total: RawCell | null, minCell: number): SuppressionResult {
  const min = clampMinCell(minCell);
  const cells = parts.map((cell) => toSafeCell(cell, min));
  const safeTotal = total ? toSafeCell(total, min) : null;
  let complementaryApplied = false;

  if (safeTotal && !safeTotal.suppressed) {
    let guard = 0;
    while (guard < cells.length + 1) {
      guard += 1;
      const shown = cells.filter((cell) => !cell.suppressed);
      const hidden = cells.filter((cell) => cell.suppressed);
      // Exactly one hidden part + a published total = that part is derivable.
      if (hidden.length !== 1 || shown.length === 0) break;
      const victim = [...shown]
        .filter((cell) => (cell.n ?? 0) > 0)
        .sort((a, b) => (a.n ?? 0) - (b.n ?? 0) || a.key.localeCompare(b.key))[0];
      if (!victim) break;
      victim.n = null;
      victim.value = null;
      victim.suppressed = true;
      victim.note = SUPPRESSED_NOTE;
      complementaryApplied = true;
    }
  }

  return { cells, total: safeTotal, complementaryApplied };
}

export type Distribution = {
  key: string;
  label: string;
  cells: SafeCell[];
  total: SafeCell | null;
  complementaryApplied: boolean;
};

export function buildDistribution(
  key: string,
  label: string,
  parts: RawCell[],
  minCell: number,
  total?: RawCell | null,
): Distribution {
  const result = suppressWithTotal(parts, total ?? null, minCell);
  return {
    key,
    label,
    cells: result.cells,
    total: result.total,
    complementaryApplied: result.complementaryApplied,
  };
}

/** Change cell: only shown when both the current and previous cells are shown. */
export function differenceCell(current: SafeCell | null, previous: SafeCell | null, key: string, label: string): SafeCell {
  if (!current || !previous) {
    return { key, label, n: null, value: null, suppressed: true, note: NO_DATA_NOTE };
  }
  if (current.suppressed || previous.suppressed || current.value === null || previous.value === null) {
    return { key, label, n: null, value: null, suppressed: true, note: SUPPRESSED_NOTE };
  }
  return {
    key,
    label,
    n: Math.min(current.n ?? 0, previous.n ?? 0),
    value: Number((current.value - previous.value).toFixed(1)),
    suppressed: false,
  };
}

const ALLOWED_BANDS = ['ageBand', 'yearBand', 'streamGroup', 'gender', 'wave'] as const;
export type BandKey = (typeof ALLOWED_BANDS)[number];

/** Guard against "combine more than two bands" views. */
export function assertBandLimit(bands: BandKey[]): void {
  if (bands.length > 2) {
    throw new Error(
      `Privacy rule: at most two broad bands may be combined in one view (got ${bands.length}: ${bands.join(', ')})`,
    );
  }
  for (const band of bands) {
    if (!ALLOWED_BANDS.includes(band)) {
      throw new Error(`Unknown band: ${band}`);
    }
  }
}

/** Recursively count suppressed cells inside an aggregate payload. */
export function countSuppressedCells(value: unknown): number {
  if (Array.isArray(value)) return value.reduce<number>((sum, item) => sum + countSuppressedCells(item), 0);
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const self = record.suppressed === true ? 1 : 0;
    return Object.values(record).reduce<number>((sum, item) => sum + countSuppressedCells(item), self);
  }
  return 0;
}

/**
 * Recursively assert that no unsuppressed cell has fewer than `minCell`
 * contributors. Used by tests and by the aggregate API before responding.
 */
export function assertNoSmallCells(value: unknown, minCell: number, path = 'payload'): void {
  const min = clampMinCell(minCell);
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoSmallCells(item, min, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== 'object') return;
  const record = value as Record<string, unknown>;
  if (typeof record.n === 'number' && record.n > 0 && record.n < min) {
    throw new Error(
      `Privacy violation: ${path}.n = ${record.n} is below MIN_CELL ${min}` +
        (typeof record.key === 'string' ? ` (cell ${record.key})` : ''),
    );
  }
  if (record.suppressed === true && record.value !== null && record.value !== undefined) {
    throw new Error(`Privacy violation: suppressed cell at ${path} still carries a value`);
  }
  for (const [key, item] of Object.entries(record)) {
    assertNoSmallCells(item, min, `${path}.${key}`);
  }
}

export function percent(part: number, whole: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null;
  return Number(((part / whole) * 100).toFixed(1));
}
