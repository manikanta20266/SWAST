/**
 * Scoring: every item is normalised to 0-100, factor scores are the mean of
 * row-level means. Protective scores: higher is better. Risk scores: higher is
 * worse (more risk). Full method documented in docs/SCORING.md.
 */

import {
  AGE_BANDS,
  QUESTION_BANK,
  QUESTION_MAP,
  type QuestionDef,
} from './questionBank';

export type AnswerMap = Record<string, string>;

export type ResponseRow = {
  ageBand: string;
  yearBand: string;
  streamGroup: string;
  gender: string | null;
  answers: AnswerMap;
  qualityFlag: boolean;
};

export type RawScore = { key: string; label: string; n: number; value: number | null };

export const FACTORS = [
  { key: 'peer', label: 'Peer norms and pressure' },
  { key: 'family', label: 'Family connection' },
  { key: 'campus', label: 'Campus environment' },
  { key: 'individual', label: 'Individual coping and knowledge' },
  { key: 'system', label: 'Service access and help-seeking' },
] as const;

export const USE_SUBSTANCES = [
  { key: 'use_alcohol_30d', label: 'Alcohol' },
  { key: 'use_cannabis_30d', label: 'Cannabis' },
  { key: 'use_inhalants_30d', label: 'Inhalants' },
  { key: 'use_other_30d', label: 'Other substances' },
] as const;

export const INDICATORS: { key: string; label: string; direction: 'risk' | 'protective'; items: string[] }[] = [
  {
    key: 'peer_pressure',
    label: 'Peer pressure and perceived peer use',
    direction: 'risk',
    items: ['peer_offer_pressure', 'peer_norms_friends_use'],
  },
  { key: 'refusal_confidence', label: 'Refusal confidence', direction: 'protective', items: ['peer_refusal_confidence'] },
  {
    key: 'family_communication',
    label: 'Family communication and support',
    direction: 'protective',
    items: ['family_communication', 'family_support'],
  },
  { key: 'campus_access', label: 'Easy access around campus', direction: 'risk', items: ['campus_access_easy'] },
  { key: 'campus_safety', label: 'Unsafe substance-related events', direction: 'risk', items: ['campus_unsafe_events'] },
  { key: 'campus_policy', label: 'Campus policy awareness', direction: 'protective', items: ['campus_policy_aware'] },
  { key: 'help_comfort', label: 'Comfort seeking help', direction: 'protective', items: ['sys_help_comfort'] },
  {
    key: 'service_awareness',
    label: 'Service and helpline awareness',
    direction: 'protective',
    items: ['sys_service_aware', 'sys_14446_aware'],
  },
];

export function normaliseItem(scale: string, code: string | undefined): number | null {
  if (code === undefined || code === '' || code === 'pns') return null;
  if (scale === 'agree' || scale === 'confidence' || scale === 'ease') {
    const value = Number(code);
    if (!Number.isInteger(value) || value < 1 || value > 5) return null;
    return ((value - 1) / 4) * 100;
  }
  if (scale === 'frequency' || scale === 'friends') {
    const value = Number(code);
    if (!Number.isInteger(value) || value < 0 || value > 4) return null;
    return (value / 4) * 100;
  }
  return null;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function round1(value: number | null): number | null {
  return value === null ? null : Number(value.toFixed(1));
}

/** Per-row mean contribution for a set of items, in the requested orientation. */
function rowContribution(row: ResponseRow, items: QuestionDef[], orientation: 'risk' | 'protective'): number | null {
  const values: number[] = [];
  for (const item of items) {
    const score = normaliseItem(item.scale, row.answers[item.id]);
    if (score === null) continue;
    if (orientation === 'risk') {
      values.push(item.direction === 'risk' ? score : 100 - score);
    } else {
      values.push(item.direction === 'protective' ? score : 100 - score);
    }
  }
  return mean(values);
}

export function meanScore(rows: ResponseRow[], items: QuestionDef[], orientation: 'risk' | 'protective'): RawScore {
  const contributions = rows
    .map((row) => rowContribution(row, items, orientation))
    .filter((value): value is number => value !== null);
  return {
    key: '',
    label: '',
    n: contributions.length,
    value: round1(mean(contributions)),
  };
}

const scoredItems = QUESTION_BANK.filter((item) => item.scored);

export function factorScoreCells(rows: ResponseRow[]): { risk: RawScore[]; protective: RawScore[] } {
  const risk: RawScore[] = [];
  const protective: RawScore[] = [];
  for (const factor of FACTORS) {
    const items = scoredItems.filter((item) => item.factor === factor.key);
    risk.push({ ...meanScore(rows, items, 'risk'), key: factor.key, label: factor.label });
    protective.push({ ...meanScore(rows, items, 'protective'), key: factor.key, label: factor.label });
  }
  return { risk, protective };
}

export function overallScores(rows: ResponseRow[]): { risk: RawScore; protective: RawScore } {
  return {
    risk: { ...meanScore(rows, scoredItems, 'risk'), key: 'overall_risk', label: 'Overall risk score' },
    protective: {
      ...meanScore(rows, scoredItems, 'protective'),
      key: 'overall_protective',
      label: 'Overall protective score',
    },
  };
}

export function indicatorScores(rows: ResponseRow[]): RawScore[] {
  return INDICATORS.map((indicator) => {
    const items = indicator.items.map((id) => QUESTION_MAP[id]).filter(Boolean);
    const cell = meanScore(rows, items, indicator.direction);
    return { key: indicator.key, label: indicator.label, n: cell.n, value: cell.value };
  });
}

export function indicatorDirection(key: string): 'risk' | 'protective' {
  return INDICATORS.find((indicator) => indicator.key === key)?.direction ?? 'risk';
}

export function indicatorLabel(key: string): string {
  return INDICATORS.find((indicator) => indicator.key === key)?.label ?? key;
}

export function consistencyFlagRate(rows: ResponseRow[]): { n: number; value: number | null } {
  if (rows.length === 0) return { n: 0, value: null };
  const flagged = rows.filter((row) => row.qualityFlag).length;
  return { n: rows.length, value: round1((flagged / rows.length) * 100) };
}

/** Delayed initiation: share reporting they have never used any substance. */
export function delayedInitiation(rows: ResponseRow[]): { n: number; value: number | null } {
  const answered = rows.filter((row) => {
    const code = row.answers['use_age_first_band'];
    return code !== undefined && code !== 'pns';
  });
  if (answered.length === 0) return { n: 0, value: null };
  const never = answered.filter((row) => row.answers['use_age_first_band'] === 'never').length;
  return { n: answered.length, value: round1((never / answered.length) * 100) };
}

/** Share reporting any use of at least one substance in the past 30 days. */
export function anyUsePast30(rows: ResponseRow[]): { n: number; value: number | null } {
  const answered = rows.filter((row) =>
    USE_SUBSTANCES.some((substance) => {
      const code = row.answers[substance.key];
      return code !== undefined && code !== 'pns';
    }),
  );
  if (answered.length === 0) return { n: 0, value: null };
  const used = answered.filter((row) =>
    USE_SUBSTANCES.some((substance) => {
      const code = row.answers[substance.key];
      return code !== undefined && code !== 'pns' && Number(code) > 0;
    }),
  ).length;
  return { n: answered.length, value: round1((used / answered.length) * 100) };
}

export function useBySubstance(rows: ResponseRow[]): RawScore[] {
  return USE_SUBSTANCES.map((substance) => {
    const answered = rows.filter((row) => {
      const code = row.answers[substance.key];
      return code !== undefined && code !== 'pns';
    });
    if (answered.length === 0) return { key: substance.key, label: substance.label, n: 0, value: null };
    const used = answered.filter((row) => Number(row.answers[substance.key]) > 0).length;
    return {
      key: substance.key,
      label: substance.label,
      n: answered.length,
      value: round1((used / answered.length) * 100),
    };
  });
}

export function countByBand(rows: ResponseRow[], band: 'ageBand' | 'yearBand' | 'streamGroup' | 'gender') {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = row[band];
    if (!value || value === 'pns' || value === 'preferNotToSay') continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

/**
 * Quality flag from two paired items (each pair uses forward + reverse wording).
 * For each pair: inconsistency = |a - (6 - b)| (0-4). Flag when the two pairs
 * together score 6 or more out of 8. See docs/SCORING.md.
 */
export function computeQualityFlag(answers: AnswerMap): boolean {
  const pairScore = (aKey: string, bKey: string): number => {
    const a = Number(answers[aKey]);
    const b = Number(answers[bKey]);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || a > 5 || b < 1 || b > 5) return 0;
    return Math.abs(a - (6 - b));
  };
  const total = pairScore('consistency_plan_a', 'consistency_plan_b') + pairScore('consistency_refuse_a', 'consistency_refuse_b');
  return total >= 6;
}

/** Default age-band order for distributions. */
export const AGE_BAND_ORDER = [...AGE_BANDS];
