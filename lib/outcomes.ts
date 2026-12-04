/**
 * Outcome loop for logged actions.
 *
 * An action names one survey indicator and the wave it started from. Once a
 * later wave exists, this module compares the two published group scores.
 * Comparisons are direction-aware (risk improving means lower, protective
 * improving means higher), suppressed when either wave is below the privacy
 * threshold, and always descriptive: change over time does not prove that the
 * action caused the change.
 *
 * Only group-level, already-suppressed cells are accepted. Nothing here reads
 * individual responses.
 */

import type { SafeCell } from './privacy';
import { clampMinCell } from './privacy';
import { indicatorDirection, indicatorLabel } from './scoring';

export const OUTCOME_CAVEAT =
  'Change between waves is descriptive. It does not prove that this action caused the change.';

export type OutcomeDirection = 'risk' | 'protective';

/**
 * Indicator scores for one wave, in the shape loaders will provide.
 * `cells` is keyed by indicator key and must already have passed the privacy
 * engine (a suppressed cell carries no value and no count).
 */
export type WaveIndicatorScores = {
  waveLabel: string;
  status?: string;
  cells: Record<string, SafeCell>;
};

/** Waves ordered oldest to newest. */
export type WaveScores = WaveIndicatorScores[];

export type ActionOutcome =
  | { status: 'not-targeted'; message: string }
  | { status: 'baseline-missing'; message: string; indicator: string; label: string }
  | {
      status: 'awaiting-wave';
      message: string;
      indicator: string;
      label: string;
      baselineWaveLabel: string;
    }
  | {
      status: 'suppressed';
      message: string;
      indicator: string;
      label: string;
      baselineWaveLabel: string;
      latestWaveLabel: string;
      minCell: number;
    }
  | {
      status: 'measured';
      indicator: string;
      label: string;
      direction: OutcomeDirection;
      baselineWaveLabel: string;
      latestWaveLabel: string;
      baselineValue: number;
      latestValue: number;
      change: number;
      improved: boolean;
      unchanged: boolean;
      n: { baseline: number; latest: number };
      minCell: number;
      message: string;
      caveat: string;
    };

export type OutcomeActionInput = {
  targetIndicator: string | null | undefined;
  baselineWaveLabel: string | null | undefined;
};

function round1(value: number): number {
  return Number(value.toFixed(1));
}

function directionOf(indicator: string): OutcomeDirection {
  return indicatorDirection(indicator) as OutcomeDirection;
}

function isHidden(cell: SafeCell | undefined, minCell: number): boolean {
  if (!cell) return true;
  if (cell.suppressed || cell.value === null || cell.n === null) return true;
  return cell.n < minCell;
}

/**
 * Compare an action's baseline wave with the latest later wave that carries the
 * targeted indicator. Waves after the baseline are considered in the supplied
 * order; the newest one with a cell for the indicator wins.
 */
export function evaluateActionOutcome(
  action: OutcomeActionInput,
  waveScores: WaveScores,
  minCellInput: number,
): ActionOutcome {
  const minCell = clampMinCell(minCellInput);
  const indicator = (action.targetIndicator ?? '').trim();
  if (!indicator) {
    return {
      status: 'not-targeted',
      message: 'No target indicator was set, so there is nothing to compare yet.',
    };
  }

  const label = indicatorLabel(indicator);
  const baselineIndex = waveScores.findIndex((wave) => wave.waveLabel === action.baselineWaveLabel);
  const baseline = baselineIndex >= 0 ? waveScores[baselineIndex] : null;

  if (!baseline || !action.baselineWaveLabel) {
    return {
      status: 'baseline-missing',
      message: 'The baseline wave for this action is not available, so no comparison can be shown.',
      indicator,
      label,
    };
  }

  // Newest later wave that actually carries this indicator.
  let latest: WaveIndicatorScores | null = null;
  for (let index = baselineIndex + 1; index < waveScores.length; index += 1) {
    const candidate = waveScores[index];
    if (candidate.cells?.[indicator]) latest = candidate;
  }

  if (!latest) {
    return {
      status: 'awaiting-wave',
      message: `Waiting for the next survey wave after ${baseline.waveLabel}.`,
      indicator,
      label,
      baselineWaveLabel: baseline.waveLabel,
    };
  }

  const baselineCell = baseline.cells?.[indicator];
  const latestCell = latest.cells?.[indicator];

  if (!baselineCell || !latestCell || isHidden(baselineCell, minCell) || isHidden(latestCell, minCell)) {
    return {
      status: 'suppressed',
      message: `Comparison hidden: one or both waves are below the minimum group size (n < ${minCell}).`,
      indicator,
      label,
      baselineWaveLabel: baseline.waveLabel,
      latestWaveLabel: latest.waveLabel,
      minCell,
    };
  }

  const baselineValue = baselineCell.value as number;
  const latestValue = latestCell.value as number;
  const change = round1(latestValue - baselineValue);
  const direction = directionOf(indicator);
  const improved = direction === 'risk' ? change < 0 : change > 0;
  const unchanged = change === 0;

  return {
    status: 'measured',
    indicator,
    label,
    direction,
    baselineWaveLabel: baseline.waveLabel,
    latestWaveLabel: latest.waveLabel,
    baselineValue: round1(baselineValue),
    latestValue: round1(latestValue),
    change,
    improved,
    unchanged,
    n: { baseline: baselineCell.n as number, latest: latestCell.n as number },
    minCell,
    message:
      unchanged
        ? `${label} is unchanged between ${baseline.waveLabel} and ${latest.waveLabel}.`
        : improved
          ? `${label} improved by ${Math.abs(change).toFixed(1)} points between ${baseline.waveLabel} and ${latest.waveLabel}.`
          : `${label} moved ${Math.abs(change).toFixed(1)} points in the less favourable direction between ${baseline.waveLabel} and ${latest.waveLabel}.`,
    caveat: OUTCOME_CAVEAT,
  };
}

/**
 * Small helper for UI code: the arrow/label that matches an outcome's direction.
 * Kept here so the dashboard and the plan page describe change the same way.
 */
export function outcomeTrendLabel(outcome: ActionOutcome): string {
  if (outcome.status !== 'measured') return 'Not available';
  if (outcome.unchanged) return 'No change';
  return outcome.improved ? 'Improved' : 'Worse';
}
