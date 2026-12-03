import { describe, expect, it } from 'vitest';
import {
  ABSOLUTE_MIN_CELL,
  assertBandLimit,
  assertNoSmallCells,
  clampMinCell,
  countSuppressedCells,
  differenceCell,
  metricCell,
  suppressWithTotal,
  toSafeCell,
} from '../lib/privacy';
import { buildCampusDashboard, type CampusInput } from '../lib/payloads';
import { summariseWave } from '../lib/summary';
import { DEMO_RULES } from '../lib/demoSeed';
import { smallBandRows, makeRows } from './fixtures';

describe('primary suppression', () => {
  it('never returns a count or value below MIN_CELL', () => {
    const cell = toSafeCell({ key: 'k', label: 'Small group', n: 19, value: 42 }, 20);
    expect(cell.suppressed).toBe(true);
    expect(cell.n).toBeNull();
    expect(cell.value).toBeNull();
    expect(cell.note).toContain('Not shown');
  });

  it('shows cells at exactly the threshold', () => {
    const cell = toSafeCell({ key: 'k', label: 'At threshold', n: 20, value: 42 }, 20);
    expect(cell.suppressed).toBe(false);
    expect(cell.n).toBe(20);
    expect(cell.value).toBe(42);
  });

  it('refuses to configure a threshold below the absolute floor of 10', () => {
    expect(clampMinCell(5)).toBe(ABSOLUTE_MIN_CELL);
    expect(clampMinCell(0)).toBe(ABSOLUTE_MIN_CELL);
    expect(clampMinCell(-100)).toBe(ABSOLUTE_MIN_CELL);
    const cell = toSafeCell({ key: 'k', label: 'Small group', n: 12, value: 1 }, 5);
    expect(cell.suppressed).toBe(false);
    const cell2 = toSafeCell({ key: 'k', label: 'Small group', n: 9, value: 1 }, 5);
    expect(cell2.suppressed).toBe(true);
  });
});

describe('complementary suppression', () => {
  it('suppresses a second cell when one suppressed cell is derivable from the total', () => {
    const result = suppressWithTotal(
      [
        { key: 'a', label: 'A', n: 70, value: 70 },
        { key: 'b', label: 'B', n: 20, value: 20 },
        { key: 'c', label: 'C', n: 10, value: 10 },
      ],
      { key: 'total', label: 'Total', n: 100, value: 100 },
      20,
    );
    const hidden = result.cells.filter((cell) => cell.suppressed);
    expect(hidden.length).toBeGreaterThanOrEqual(2);
    expect(result.complementaryApplied).toBe(true);
    // The smallest shown cell is the one removed, deterministically.
    expect(result.cells.find((cell) => cell.key === 'b')?.suppressed).toBe(true);
    expect(result.cells.find((cell) => cell.key === 'a')?.suppressed).toBe(false);
  });

  it('does not add suppression when two cells are already hidden', () => {
    const result = suppressWithTotal(
      [
        { key: 'a', label: 'A', n: 60, value: 60 },
        { key: 'b', label: 'B', n: 12, value: 12 },
        { key: 'c', label: 'C', n: 8, value: 8 },
      ],
      { key: 'total', label: 'Total', n: 80, value: 80 },
      20,
    );
    expect(result.cells.filter((cell) => cell.suppressed)).toHaveLength(2);
    expect(result.cells.find((cell) => cell.key === 'a')?.suppressed).toBe(false);
    expect(result.complementaryApplied).toBe(false);
  });

  it('does nothing without a published total', () => {
    const result = suppressWithTotal(
      [
        { key: 'a', label: 'A', n: 70, value: 70 },
        { key: 'b', label: 'B', n: 10, value: 10 },
      ],
      null,
      20,
    );
    expect(result.cells.filter((cell) => cell.suppressed)).toHaveLength(1);
    expect(result.complementaryApplied).toBe(false);
  });
});

describe('band limits and payload guards', () => {
  it('allows two bands and rejects three', () => {
    expect(() => assertBandLimit(['ageBand', 'streamGroup'])).not.toThrow();
    expect(() => assertBandLimit(['ageBand', 'streamGroup', 'yearBand'])).toThrow(/at most two/i);
  });

  it('rejects payloads that still carry a small cell', () => {
    expect(() => assertNoSmallCells({ n: 12 }, 20)).toThrow(/below MIN_CELL/);
    expect(() => assertNoSmallCells({ n: 25 }, 20)).not.toThrow();
    expect(() =>
      assertNoSmallCells({ cells: [{ n: null, value: null, suppressed: true }] }, 20),
    ).not.toThrow();
    expect(() => assertNoSmallCells({ cells: [{ n: null, value: 12, suppressed: true }] }, 20)).toThrow();
  });

  it('suppresses change when either wave is suppressed', () => {
    const current = metricCell('cur', 'Current', 40, 55, 20);
    const previousSmall = metricCell('prev', 'Previous', 12, 51, 20);
    const change = differenceCell(current, previousSmall, 'change', 'Change');
    expect(change.suppressed).toBe(true);
    expect(change.value).toBeNull();
  });
});

describe('campus payload', () => {
  const rules = DEMO_RULES.map((rule) => ({
    id: rule.id,
    actionType: rule.actionType,
    title: rule.title,
    body: rule.body,
    conditions: rule.conditions,
    enabled: true,
    order: rule.order,
  }));

  function build(rows = smallBandRows(), previousRows = smallBandRows()): ReturnType<typeof buildCampusDashboard> {
    const input: CampusInput = {
      college: {
        id: 'col-test',
        name: 'Test College (DEMO)',
        districtName: 'Test District',
        enrolledCount: 400,
        isComparison: false,
        recommendation: null,
      },
      wave: { id: 'w2', label: 'T2', status: 'OPEN' },
      summary: summariseWave(rows),
      previous: { wave: { id: 'w1', label: 'T1', status: 'CLOSED' }, summary: summariseWave(previousRows) },
      trend: [
        { label: 'T1', summary: summariseWave(previousRows) },
        { label: 'T2', summary: summariseWave(rows) },
      ],
      rules,
      targets: [{ metricKey: 'reach_participation', target: 'Set after T0' }],
      t0Summary: summariseWave(previousRows),
      t0Label: 'T1',
      minCell: 20,
    };
    return buildCampusDashboard(input);
  }

  it('never contains a cell below MIN_CELL', () => {
    const dashboard = build();
    expect(() => assertNoSmallCells(dashboard, 20)).not.toThrow();
  });

  it('suppresses the small age band and one more cell by complementarity', () => {
    const dashboard = build();
    const age = dashboard.distributions.ageBand;
    expect('cells' in age && age.cells.filter((cell) => cell.suppressed).length).toBeGreaterThanOrEqual(2);
    expect(countSuppressedCells(dashboard)).toBeGreaterThan(0);
  });

  it('carries no individual answers, ids or timestamps', () => {
    const json = JSON.stringify(build());
    expect(json).not.toContain('"answers"');
    expect(json).not.toContain('dateOnly');
    expect(json).not.toContain('"userId"');
    expect(json).not.toContain('"sessionId"');
  });

  it('hides the gender breakdown when any gender group is small', () => {
    const dashboard = build();
    expect((dashboard.distributions.gender as { shown: boolean }).shown).toBe(false);
  });

  it('suppresses everything when the whole wave is below the threshold', () => {
    const rows = makeRows(17);
    const dashboard = build(rows, rows);
    expect(dashboard.participation.suppressed).toBe(true);
    expect(dashboard.factorProfile.risk.every((cell) => cell.suppressed)).toBe(true);
    expect(dashboard.scorecard.every((row) => row.current.suppressed)).toBe(true);
  });

  it('labels direction on every factor cell and keeps the non-causal disclaimer', () => {
    const dashboard = build();
    expect(dashboard.disclaimer).toContain('Do not interpret as causal impact');
    expect(dashboard.factorProfile.risk[0].label.length).toBeGreaterThan(0);
    expect(dashboard.factorProfile.protective[0].label.length).toBeGreaterThan(0);
  });
});
