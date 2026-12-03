/**
 * Wave summary: the only shape in which survey data leaves the response table.
 * Summaries are stored when a wave closes so aggregates persist after raw
 * responses are deleted by the retention job.
 */

import { AGE_BANDS } from './questionBank';
import {
  anyUsePast30,
  consistencyFlagRate,
  countByBand,
  delayedInitiation,
  factorScoreCells,
  indicatorScores,
  overallScores,
  round1,
  useBySubstance,
  type RawScore,
  type ResponseRow,
} from './scoring';

export type BandCounts = Record<string, number>;

export type WaveSummary = {
  version: 1;
  responses: number;
  factors: { risk: RawScore[]; protective: RawScore[] };
  overall: { risk: RawScore; protective: RawScore };
  indicators: RawScore[];
  distributions: {
    ageBand: BandCounts;
    yearBand: BandCounts;
    streamGroup: BandCounts;
    gender: BandCounts;
  };
  use: {
    delayed: RawScore;
    anyPast30: RawScore;
    bySubstance: RawScore[];
    delayedByAge: RawScore[];
  };
  quality: RawScore;
};

const AGE_LABELS: Record<string, string> = { '18to20': '18-20', '21to23': '21-23', '24plus': '24+' };

export function summariseWave(rows: ResponseRow[]): WaveSummary {
  const factors = factorScoreCells(rows);
  const overall = overallScores(rows);
  const quality = consistencyFlagRate(rows);
  const delayed = delayedInitiation(rows);
  const anyUse = anyUsePast30(rows);

  return {
    version: 1,
    responses: rows.length,
    factors: {
      risk: factors.risk.map((cell) => ({ ...cell, value: round1(cell.value) })),
      protective: factors.protective.map((cell) => ({ ...cell, value: round1(cell.value) })),
    },
    overall: {
      risk: { ...overall.risk, value: round1(overall.risk.value) },
      protective: { ...overall.protective, value: round1(overall.protective.value) },
    },
    indicators: indicatorScores(rows).map((cell) => ({ ...cell, value: round1(cell.value) })),
    distributions: {
      ageBand: Object.fromEntries(countByBand(rows, 'ageBand')),
      yearBand: Object.fromEntries(countByBand(rows, 'yearBand')),
      streamGroup: Object.fromEntries(countByBand(rows, 'streamGroup')),
      gender: Object.fromEntries(countByBand(rows, 'gender')),
    },
    use: {
      delayed: { key: 'delayed_initiation', label: 'Never used any substance', ...delayed, value: round1(delayed.value) },
      anyPast30: { key: 'any_use_past30', label: 'Any substance use in the past 30 days', ...anyUse, value: round1(anyUse.value) },
      bySubstance: useBySubstance(rows),
      delayedByAge: AGE_BANDS.map((age) => {
        const subset = rows.filter((row) => row.ageBand === age);
        const metric = delayedInitiation(subset);
        return { key: age, label: AGE_LABELS[age] ?? age, n: metric.n, value: round1(metric.value) };
      }),
    },
    quality: { key: 'quality', label: 'Consistency flag rate', ...quality, value: round1(quality.value) },
  };
}

export function emptySummary(): WaveSummary {
  return summariseWave([]);
}

export function parseSummary(json: string | null | undefined): WaveSummary | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as WaveSummary;
    if (parsed?.version !== 1) return null;
    if (typeof parsed.responses !== 'number') return null;
    if (!Array.isArray(parsed.factors?.risk) || !Array.isArray(parsed.factors?.protective)) return null;
    if (!parsed.distributions || !parsed.use) return null;
    return parsed;
  } catch {
    return null;
  }
}
