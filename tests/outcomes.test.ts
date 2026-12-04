import { describe, expect, it } from 'vitest';
import type { SafeCell } from '../lib/privacy';
import { metricCell } from '../lib/privacy';
import {
  OUTCOME_CAVEAT,
  evaluateActionOutcome,
  outcomeTrendLabel,
  type WaveIndicatorScores,
} from '../lib/outcomes';

type CellSpec = { n: number; value: number | null };

/** Build a wave whose cells have already passed the privacy engine. */
function wave(label: string, cells: Record<string, CellSpec>, minCell = 20): WaveIndicatorScores {
  const safe: Record<string, SafeCell> = {};
  for (const [key, spec] of Object.entries(cells)) {
    safe[key] = metricCell(key, key, spec.n, spec.value, minCell);
  }
  return { waveLabel: label, cells: safe };
}

describe('action outcome evaluation', () => {
  it('reports not-targeted when no indicator was set', () => {
    const outcome = evaluateActionOutcome({ targetIndicator: null, baselineWaveLabel: 'T1' }, [], 20);
    expect(outcome.status).toBe('not-targeted');
  });

  it('treats a blank indicator as not targeted', () => {
    const outcome = evaluateActionOutcome({ targetIndicator: '   ', baselineWaveLabel: 'T1' }, [], 20);
    expect(outcome.status).toBe('not-targeted');
  });

  it('reports baseline-missing when the baseline wave is absent', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: 'T0' },
      [wave('T1', { peer_pressure: { n: 40, value: 60 } })],
      20,
    );
    expect(outcome.status).toBe('baseline-missing');
    if (outcome.status === 'baseline-missing') {
      expect(outcome.indicator).toBe('peer_pressure');
      expect(outcome.label).toContain('Peer pressure');
    }
  });

  it('reports baseline-missing when no baseline label was stored', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: null },
      [wave('T1', { peer_pressure: { n: 40, value: 60 } })],
      20,
    );
    expect(outcome.status).toBe('baseline-missing');
  });

  it('awaits the next wave when no later wave carries the indicator', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: 'T1' },
      [
        wave('T1', { peer_pressure: { n: 40, value: 60 } }),
        wave('T2', { refusal_confidence: { n: 40, value: 55 } }),
      ],
      20,
    );
    expect(outcome.status).toBe('awaiting-wave');
    if (outcome.status === 'awaiting-wave') {
      expect(outcome.baselineWaveLabel).toBe('T1');
      expect(outcome.message).toContain('T1');
    }
  });

  it('marks a fall in a risk indicator as improvement', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: 'T1' },
      [
        wave('T1', { peer_pressure: { n: 40, value: 62.5 } }),
        wave('T2', { peer_pressure: { n: 44, value: 51.2 } }),
      ],
      20,
    );
    expect(outcome.status).toBe('measured');
    if (outcome.status === 'measured') {
      expect(outcome.direction).toBe('risk');
      expect(outcome.change).toBeCloseTo(-11.3, 1);
      expect(outcome.improved).toBe(true);
      expect(outcome.unchanged).toBe(false);
      expect(outcome.n).toEqual({ baseline: 40, latest: 44 });
      expect(outcome.caveat).toBe(OUTCOME_CAVEAT);
      expect(outcomeTrendLabel(outcome)).toBe('Improved');
    }
  });

  it('marks a rise in a risk indicator as less favourable', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'campus_access', baselineWaveLabel: 'T1' },
      [
        wave('T1', { campus_access: { n: 30, value: 40 } }),
        wave('T2', { campus_access: { n: 30, value: 47 } }),
      ],
      20,
    );
    expect(outcome.status).toBe('measured');
    if (outcome.status === 'measured') {
      expect(outcome.change).toBeCloseTo(7, 1);
      expect(outcome.improved).toBe(false);
      expect(outcome.message).toContain('less favourable');
      expect(outcomeTrendLabel(outcome)).toBe('Worse');
    }
  });

  it('marks a rise in a protective indicator as improvement', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'refusal_confidence', baselineWaveLabel: 'T1' },
      [
        wave('T1', { refusal_confidence: { n: 25, value: 48.4 } }),
        wave('T2', { refusal_confidence: { n: 27, value: 55.1 } }),
      ],
      20,
    );
    expect(outcome.status).toBe('measured');
    if (outcome.status === 'measured') {
      expect(outcome.direction).toBe('protective');
      expect(outcome.improved).toBe(true);
      expect(outcome.change).toBeCloseTo(6.7, 1);
    }
  });

  it('reports no change when the two waves match', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'help_comfort', baselineWaveLabel: 'T1' },
      [
        wave('T1', { help_comfort: { n: 22, value: 50 } }),
        wave('T2', { help_comfort: { n: 24, value: 50 } }),
      ],
      20,
    );
    expect(outcome.status).toBe('measured');
    if (outcome.status === 'measured') {
      expect(outcome.unchanged).toBe(true);
      expect(outcome.improved).toBe(false);
      expect(outcomeTrendLabel(outcome)).toBe('No change');
      expect(outcome.message).toContain('unchanged');
    }
  });

  it('compares against the newest later wave that carries the indicator', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: 'T1' },
      [
        wave('T1', { peer_pressure: { n: 40, value: 60 } }),
        wave('T2', { peer_pressure: { n: 40, value: 55 } }),
        wave('T3', { refusal_confidence: { n: 40, value: 60 } }),
        wave('T4', { peer_pressure: { n: 40, value: 45 } }),
      ],
      20,
    );
    expect(outcome.status).toBe('measured');
    if (outcome.status === 'measured') {
      expect(outcome.baselineWaveLabel).toBe('T1');
      expect(outcome.latestWaveLabel).toBe('T4');
      expect(outcome.change).toBeCloseTo(-15, 1);
    }
  });

  it('hides the comparison when either wave is below the minimum cell', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: 'T1' },
      [
        wave('T1', { peer_pressure: { n: 12, value: 60 } }),
        wave('T2', { peer_pressure: { n: 40, value: 45 } }),
      ],
      20,
    );
    expect(outcome.status).toBe('suppressed');
    if (outcome.status === 'suppressed') {
      expect(outcome.minCell).toBe(20);
      expect(outcome.message).toContain('20');
    }
  });

  it('hides the comparison when the latest wave is below the minimum cell', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: 'T1' },
      [
        wave('T1', { peer_pressure: { n: 40, value: 60 } }),
        wave('T2', { peer_pressure: { n: 9, value: 30 } }),
      ],
      20,
    );
    expect(outcome.status).toBe('suppressed');
  });

  it('clamps the minimum cell to the absolute floor', () => {
    const low = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: 'T1' },
      [
        wave('T1', { peer_pressure: { n: 9, value: 60 } }),
        wave('T2', { peer_pressure: { n: 40, value: 45 } }),
      ],
      5,
    );
    expect(low.status).toBe('suppressed');
    if (low.status === 'suppressed') expect(low.minCell).toBe(10);

    const atFloor = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: 'T1' },
      [
        wave('T1', { peer_pressure: { n: 10, value: 60 } }, 10),
        wave('T2', { peer_pressure: { n: 40, value: 45 } }, 10),
      ],
      5,
    );
    expect(atFloor.status).toBe('measured');
  });

  it('never reports a value for a suppressed cell', () => {
    const outcome = evaluateActionOutcome(
      { targetIndicator: 'peer_pressure', baselineWaveLabel: 'T1' },
      [
        { waveLabel: 'T1', cells: { peer_pressure: { key: 'peer_pressure', label: 'Peer pressure', n: 60, value: null, suppressed: true } } },
        wave('T2', { peer_pressure: { n: 40, value: 45 } }),
      ],
      20,
    );
    expect(outcome.status).toBe('suppressed');
  });

  it('labels unmeasured outcomes as not available', () => {
    expect(outcomeTrendLabel({ status: 'not-targeted', message: '' })).toBe('Not available');
    expect(outcomeTrendLabel({ status: 'awaiting-wave', message: '', indicator: 'peer_pressure', label: '' , baselineWaveLabel: 'T1' })).toBe(
      'Not available',
    );
    expect(outcomeTrendLabel({ status: 'measured', indicator: 'peer_pressure', label: 'x', direction: 'risk', baselineWaveLabel: 'T1', latestWaveLabel: 'T2', baselineValue: 60, latestValue: 50, change: -10, improved: true, unchanged: false, n: { baseline: 20, latest: 20 }, minCell: 20, message: '', caveat: '' })).toBe(
      'Improved',
    );
  });
});
