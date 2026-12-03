import { QUESTION_BANK } from '../lib/questionBank';
import { computeQualityFlag, type AnswerMap, type ResponseRow } from '../lib/scoring';

type RowOptions = {
  risk?: number;
  ageBand?: string;
  yearBand?: string;
  streamGroup?: string;
  gender?: string | null;
};

/** Deterministic synthetic response row for tests (no database needed). */
export function makeRow(seed: number, options: RowOptions = {}): ResponseRow {
  const answers: AnswerMap = {};
  const risk = options.risk ?? 0.5;

  for (const item of QUESTION_BANK) {
    if (item.factor === 'use' || item.factor === 'consistency') continue;
    const jitter = ((seed * 7 + item.order) % 5) / 10;
    const level = Math.max(0, Math.min(4, Math.round(4 * (0.8 * risk + jitter * 0.4))));
    if (item.scale === 'frequency' || item.scale === 'friends') {
      answers[item.id] = String(item.direction === 'risk' ? level : 4 - level);
    } else if (item.scale === 'firstUse') {
      answers[item.id] = 'never';
    } else {
      answers[item.id] = String(item.direction === 'risk' ? level + 1 : 5 - level);
    }
  }

  answers.consistency_plan_a = '4';
  answers.consistency_plan_b = '2';
  answers.consistency_refuse_a = '3';
  answers.consistency_refuse_b = '3';
  answers.use_age_first_band = seed % 10 === 0 ? 'b15to17' : 'never';
  answers.use_alcohol_30d = seed % 4 === 0 ? '1' : '0';
  answers.use_cannabis_30d = seed % 9 === 0 ? '1' : '0';
  answers.use_inhalants_30d = '0';
  answers.use_other_30d = seed % 21 === 0 ? '1' : '0';

  return {
    ageBand: options.ageBand ?? (seed % 4 === 0 ? '24plus' : seed % 3 === 0 ? '21to23' : '18to20'),
    yearBand: options.yearBand ?? (seed % 3 === 0 ? 'y3plus' : 'y1to2'),
    streamGroup: options.streamGroup ?? (seed % 2 === 0 ? 'science' : 'artsCommerceOther'),
    gender: options.gender === undefined ? (seed % 2 === 0 ? 'female' : 'male') : options.gender,
    answers,
    qualityFlag: computeQualityFlag(answers),
  };
}

export function makeRows(count: number, options: RowOptions = {}, ageOverride?: (index: number) => string): ResponseRow[] {
  return Array.from({ length: count }, (_, index) =>
    makeRow(index + 1, {
      ...options,
      ageBand: ageOverride ? ageOverride(index) : options.ageBand,
    }),
  );
}

/** 80 rows where the 24+ band is deliberately below MIN_CELL. */
export function smallBandRows(): ResponseRow[] {
  return makeRows(80, { risk: 0.5 }, (index) => (index < 6 ? '24plus' : index < 35 ? '18to20' : '21to23'));
}
