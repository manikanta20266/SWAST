import { describe, expect, it } from 'vitest';
import { assertNoSmallCells, countSuppressedCells } from '../lib/privacy';
import { buildDistrictDashboard, type DistrictInput } from '../lib/payloads';
import { summariseWave } from '../lib/summary';
import { smallBandRows, makeRows } from './fixtures';

function college(
  id: string,
  name: string,
  rowsCount: number,
  options: { comparison?: boolean; enrolled?: number } = {},
): DistrictInput['colleges'][number] {
  const rows = smallBandRows().slice(0, rowsCount);
  const previousRows = smallBandRows().slice(0, rowsCount);
  return {
    college: {
      id,
      name,
      districtName: 'Test District',
      enrolledCount: options.enrolled ?? 400,
      isComparison: options.comparison ?? false,
      recommendation: null,
    },
    wave: { id: `${id}-t2`, label: 'T2', status: 'OPEN' },
    summary: summariseWave(rows),
    previous: summariseWave(previousRows),
    previousLabel: 'T1',
    t0Summary: summariseWave(previousRows),
    t0Label: 'T0',
    targets: [{ metricKey: 'reach_participation', target: 'Set after T0' }],
    gates: [{ key: 'need', done: true, evidence: 'Reviewed.' }],
  };
}

function build(input?: Partial<DistrictInput>) {
  return buildDistrictDashboard({
    district: { id: 'd', name: 'Test District' },
    waveLabel: 'T2',
    colleges: [
      college('c1', 'College One', 80),
      college('c2', 'College Two', 80),
      college('c3', 'Small College', 17),
      college('c4', 'Comparison College', 80, { comparison: true }),
    ],
    tallies: [
      {
        centreName: 'Centre A (DEMO)',
        centreType: 'district-centre',
        period: '2026-10',
        contacts: 44,
        viaCollegeHandoff: 15,
        followUps: 21,
        isDemo: true,
        lastVerified: '2026-10-12',
      },
      {
        centreName: 'Centre B (DEMO)',
        centreType: 'district-centre',
        period: '2026-10',
        contacts: 9,
        viaCollegeHandoff: 3,
        followUps: 4,
        isDemo: true,
        lastVerified: '2026-10-13',
      },
    ],
    minCell: 20,
    ...input,
  });
}

describe('district dashboard', () => {
  it('never contains a cell below MIN_CELL', () => {
    const dashboard = build();
    expect(() => assertNoSmallCells(dashboard, 20)).not.toThrow();
    expect(countSuppressedCells(dashboard)).toBeGreaterThan(0);
  });

  it('suppresses the small campus and one more campus by complementary suppression', () => {
    const dashboard = build();
    const suppressedRows = dashboard.colleges.filter((row) => row.responses.suppressed);
    expect(suppressedRows.length).toBeGreaterThanOrEqual(2);
    expect(suppressedRows.some((row) => row.college.id === 'c3')).toBe(true);
    // A row whose count is hidden shows no scores either, so the row cannot be
    // reconstructed from other cells.
    for (const row of suppressedRows) {
      expect(row.overallRisk.suppressed).toBe(true);
      expect(row.participation.suppressed).toBe(true);
    }
    const small = dashboard.colleges.find((row) => row.college.id === 'c3');
    expect(small?.scorecard.every((metric) => metric.current.value === null)).toBe(true);
  });

  it('suppresses small service tallies', () => {
    const dashboard = build();
    const small = dashboard.serviceCapacity.centres.find((centre) => centre.name === 'Centre B (DEMO)');
    expect(small?.contacts.suppressed).toBe(true);
  });

  it('shows the comparison view with the non-causal disclaimer', () => {
    const dashboard = build();
    expect(dashboard.comparison.available).toBe(true);
    expect(dashboard.comparison.rows.length).toBeGreaterThan(0);
    expect(dashboard.disclaimer).toContain('Do not interpret as causal impact');
    expect(dashboard.comparison.pilotCount).toBe(3);
    expect(dashboard.comparison.comparisonCount).toBe(1);
  });

  it('hides the comparison view when no comparison college exists', () => {
    const dashboard = build({
      colleges: [college('c1', 'College One', 80), college('c3', 'Small College', 17)],
    });
    expect(dashboard.comparison.available).toBe(false);
    expect(dashboard.comparison.rows).toHaveLength(0);
  });

  it('has no individual rows, answers or timestamps anywhere in the payload', () => {
    const json = JSON.stringify(build());
    for (const banned of ['"answers"', 'dateOnly', '"collegeId\\":\\"c1\\",\\"waveId', 'studentId', '"email"']) {
      expect(json).not.toContain(banned);
    }
  });

  it('includes a scorecard for each college with editable assumptions', () => {
    const dashboard = build();
    const pilot = dashboard.colleges.find((row) => row.college.id === 'c1');
    expect(pilot?.scorecard.length).toBeGreaterThan(5);
    expect(pilot?.scorecard[0].target).toBe('Set after T0');
    expect(pilot?.scorecard[0].baseline).not.toBeNull();
  });

  it('lists every scale gate for every college', () => {
    const dashboard = build();
    expect(dashboard.gates).toHaveLength(4);
    expect(dashboard.gates[0].gates).toHaveLength(5);
    expect(dashboard.gates[0].gates[0].done).toBe(true);
  });

  it('suppresses when the whole district is below threshold', () => {
    const dashboard = build({
      colleges: [college('c1', 'Tiny One', 9), college('c2', 'Tiny Two', 8)],
      tallies: [],
      minCell: 20,
    });
    expect(dashboard.districtTotals.responses.suppressed).toBe(true);
    expect(dashboard.districtTotals.overallRisk.suppressed).toBe(true);
    expect(() => assertNoSmallCells(dashboard, 20)).not.toThrow();
  });

  it('handles an empty college list', () => {
    const dashboard = build({ colleges: [], tallies: [] });
    expect(dashboard.colleges).toHaveLength(0);
    expect(() => assertNoSmallCells(dashboard, 20)).not.toThrow();
  });
});

describe('scorecard baseline', () => {
  it('auto-fills T0 and uses the assumption default', () => {
    const dashboard = build();
    const row = dashboard.colleges[0].scorecard.find((metric) => metric.key === 'use_alcohol_30d');
    expect(row?.baseline?.suppressed).toBe(false);
    expect(row?.target).toBe('Set after T0');
  });

  it('never shows a band row below the threshold', () => {
    const dashboard = build();
    for (const row of dashboard.colleges[0].scorecard) {
      expect(row.baseline?.suppressed || (row.baseline?.n ?? 0) >= 20).toBe(true);
    }
  });
});

void makeRows;
