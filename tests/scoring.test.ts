import { describe, expect, it } from 'vitest';
import {
  anyUsePast30,
  computeQualityFlag,
  delayedInitiation,
  factorScoreCells,
  normaliseItem,
} from '../lib/scoring';
import { evaluateRule, type SuggestionRule } from '../lib/rules';
import { metricCell } from '../lib/privacy';
import { QUESTION_BANK } from '../lib/questionBank';
import type { AnswerMap, ResponseRow } from '../lib/scoring';

function row(answers: AnswerMap, overrides: Partial<ResponseRow> = {}): ResponseRow {
  return {
    ageBand: '18to20',
    yearBand: 'y1to2',
    streamGroup: 'science',
    gender: 'female',
    answers,
    qualityFlag: false,
    ...overrides,
  };
}

const highProtective: AnswerMap = Object.fromEntries(
  QUESTION_BANK.filter((item) => item.direction === 'protective').map((item) => [
    item.id,
    item.scale === 'frequency' ? '4' : '5',
  ]),
);

describe('normalisation', () => {
  it('maps agreement and frequency scales to 0-100', () => {
    expect(normaliseItem('agree', '1')).toBe(0);
    expect(normaliseItem('agree', '5')).toBe(100);
    expect(normaliseItem('frequency', '0')).toBe(0);
    expect(normaliseItem('frequency', '4')).toBe(100);
    expect(normaliseItem('agree', 'pns')).toBeNull();
    expect(normaliseItem('agree', '9')).toBeNull();
  });
});

describe('scores', () => {
  it('scores protective items so higher is better', () => {
    const rows = [row(highProtective), row(highProtective)];
    const scores = factorScoreCells(rows);
    const system = scores.protective.find((cell) => cell.key === 'system');
    expect(system?.value).toBeCloseTo(100, 1);
    const systemRisk = scores.risk.find((cell) => cell.key === 'system');
    expect(systemRisk?.value).toBeCloseTo(0, 1);
  });

  it('ignores unanswered and prefer-not-to-say items', () => {
    const rows = [row({ peer_refusal_confidence: 'pns' }), row({})];
    const scores = factorScoreCells(rows);
    const peerProtective = scores.protective.find((cell) => cell.key === 'peer');
    expect(peerProtective?.n).toBe(0);
    expect(peerProtective?.value).toBeNull();
  });

  it('computes delayed initiation and any past-30-day use', () => {
    const rows = [
      row({ use_age_first_band: 'never', use_alcohol_30d: '0' }),
      row({ use_age_first_band: 'b15to17', use_alcohol_30d: '2' }),
      row({ use_age_first_band: 'never', use_cannabis_30d: '0' }),
    ];
    expect(delayedInitiation(rows).value).toBeCloseTo(66.7, 1);
    expect(anyUsePast30(rows).value).toBeCloseTo(33.3, 1);
  });
});

describe('quality flags', () => {
  it('does not flag consistent paired answers', () => {
    expect(
      computeQualityFlag({
        consistency_plan_a: '2',
        consistency_plan_b: '4',
        consistency_refuse_a: '3',
        consistency_refuse_b: '3',
      }),
    ).toBe(false);
  });

  it('flags strongly contradictory paired answers', () => {
    expect(
      computeQualityFlag({
        consistency_plan_a: '5',
        consistency_plan_b: '5',
        consistency_refuse_a: '5',
        consistency_refuse_b: '5',
      }),
    ).toBe(true);
  });
});

describe('rule evaluation', () => {
  const baseRule: SuggestionRule = {
    id: 'rule',
    actionType: 'peer_led_skills',
    title: 'Peer-led skills',
    body: '...',
    enabled: true,
    order: 1,
    conditions: [
      { indicator: 'peer_pressure', direction: 'risk', comparator: 'GTE', threshold: 55 },
      { indicator: 'refusal_confidence', direction: 'protective', comparator: 'LTE', threshold: 55 },
    ],
  };

  it('triggers when any condition is met (OR semantics)', () => {
    const suggestion = evaluateRule(baseRule, {
      peer_pressure: metricCell('peer_pressure', 'Peer pressure', 60, 62, 20),
      refusal_confidence: metricCell('refusal_confidence', 'Refusal confidence', 60, 70, 20),
    });
    expect(suggestion.triggered).toBe(true);
    expect(suggestion.reasons.find((reason) => reason.indicator === 'peer_pressure')?.met).toBe(true);
  });

  it('does not trigger below threshold and explains why', () => {
    const suggestion = evaluateRule(baseRule, {
      peer_pressure: metricCell('peer_pressure', 'Peer pressure', 60, 40, 20),
      refusal_confidence: metricCell('refusal_confidence', 'Refusal confidence', 60, 75, 20),
    });
    expect(suggestion.triggered).toBe(false);
    expect(suggestion.reasons.every((reason) => reason.met === false)).toBe(true);
    expect(suggestion.reasons[0].threshold).toBe(55);
  });

  it('never triggers on a suppressed score', () => {
    const suggestion = evaluateRule(baseRule, {
      peer_pressure: metricCell('peer_pressure', 'Peer pressure', 12, 90, 20),
      refusal_confidence: metricCell('refusal_confidence', 'Refusal confidence', 12, 20, 20),
    });
    expect(suggestion.triggered).toBe(false);
    expect(suggestion.reasons.every((reason) => reason.suppressed)).toBe(true);
  });

  it('is disabled when the admin disables the rule', () => {
    const suggestion = evaluateRule(
      { ...baseRule, enabled: false },
      { peer_pressure: metricCell('peer_pressure', 'Peer pressure', 60, 90, 20) },
    );
    expect(suggestion.triggered).toBe(false);
  });
});
