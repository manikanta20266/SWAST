/**
 * Rule table evaluation. Suggestions are options, never orders.
 * Conditions inside a rule are OR-ed ("peer pressure high OR refusal low").
 * A rule only fires on published (non-suppressed) scores.
 */

import type { SafeCell } from './privacy';
import { indicatorDirection, indicatorLabel } from './scoring';

export type Comparator = 'GTE' | 'LTE';
export type RuleCondition = {
  indicator: string;
  direction: 'risk' | 'protective';
  comparator: Comparator;
  threshold: number;
};

export type SuggestionRule = {
  id: string;
  actionType: string;
  title: string;
  body: string;
  conditions: RuleCondition[];
  enabled: boolean;
  order: number;
};

export type SuggestionReason = {
  indicator: string;
  label: string;
  direction: 'risk' | 'protective';
  observed: number | null;
  threshold: number;
  comparator: Comparator;
  suppressed: boolean;
  met: boolean;
};

export type Suggestion = {
  id: string;
  actionType: string;
  title: string;
  body: string;
  triggered: boolean;
  reasons: SuggestionReason[];
};

export function parseConditions(json: string): RuleCondition[] {
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
      .map(
        (item): RuleCondition => ({
          indicator: String(item.indicator ?? ''),
          direction: item.direction === 'protective' ? 'protective' : 'risk',
          comparator: item.comparator === 'LTE' ? 'LTE' : 'GTE',
          threshold: Number(item.threshold ?? 0),
        }),
      )
      .filter((item) => item.indicator.length > 0 && Number.isFinite(item.threshold));
  } catch {
    return [];
  }
}

function conditionMet(comparator: Comparator, observed: number, threshold: number): boolean {
  return comparator === 'GTE' ? observed >= threshold : observed <= threshold;
}

export function evaluateRule(rule: SuggestionRule, scores: Record<string, SafeCell>): Suggestion {
  const reasons: SuggestionReason[] = rule.conditions.map((condition) => {
    const cell = scores[condition.indicator];
    const suppressed = !cell || cell.suppressed || cell.value === null;
    const observed = suppressed ? null : (cell.value as number);
    return {
      indicator: condition.indicator,
      label: cell?.label ?? indicatorLabel(condition.indicator),
      direction: condition.direction ?? indicatorDirection(condition.indicator),
      observed,
      threshold: condition.threshold,
      comparator: condition.comparator,
      suppressed,
      met: observed === null ? false : conditionMet(condition.comparator, observed, condition.threshold),
    };
  });
  return {
    id: rule.id,
    actionType: rule.actionType,
    title: rule.title,
    body: rule.body,
    triggered: rule.enabled && reasons.some((reason) => reason.met),
    reasons,
  };
}

export function evaluateRules(rules: SuggestionRule[], scores: Record<string, SafeCell>): Suggestion[] {
  return rules
    .filter((rule) => rule.enabled)
    .sort((a, b) => a.order - b.order)
    .map((rule) => evaluateRule(rule, scores));
}

export const SUGGESTION_ACTIONS = [
  { key: 'peer_led_skills', label: 'Peer-led skills' },
  { key: 'family_connection', label: 'Family connection' },
  { key: 'campus_environment', label: 'Campus environment' },
  { key: 'service_access', label: 'Service access' },
] as const;

export const ACTION_TYPES = [
  { key: 'peer_led_skills', label: 'Peer-led skills session' },
  { key: 'family_connection', label: 'Family connection activity' },
  { key: 'campus_environment', label: 'Campus environment change' },
  { key: 'service_access', label: 'Service access / warm hand-off' },
  { key: 'other', label: 'Other (support-focused)' },
] as const;

export const ACTION_STATUSES = [
  { key: 'PLANNED', label: 'Planned' },
  { key: 'IN_PROGRESS', label: 'In progress' },
  { key: 'DONE', label: 'Done' },
] as const;
