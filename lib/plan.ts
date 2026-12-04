/**
 * 90-day prevention plan builder.
 *
 * Pure and deterministic: the caller supplies the wave label, a start date and
 * the already-privacy-filtered suggestions. Nothing here reads the database or
 * trusts browser input, so the same inputs always produce the same plan.
 *
 * The plan selects at most two triggered action areas, ordered by how far past
 * their threshold they are, assigns owner *roles* (never names), and splits the
 * 90 days into preparation, delivery and review. A checkpoint names the next
 * survey wave so the outcome loop has something to compare against.
 */

import { NON_CAUSAL_DISCLAIMER } from './constants';
import { playbookFor, playbookHref, type Playbook, type PlaybookActionType } from './playbooks';
import type { Suggestion, SuggestionReason } from './rules';

export const PLAN_LENGTH_DAYS = 90;
export const MAX_PRIORITIES = 2;

export type PlanPhaseKey = 'prepare' | 'deliver' | 'review';

export type PlanPhase = {
  key: PlanPhaseKey;
  label: string;
  /** Calendar date the phase starts (inclusive), ISO YYYY-MM-DD. */
  startDate: string;
  /** Calendar date the phase ends (inclusive), ISO YYYY-MM-DD. */
  endDate: string;
  /** 1-based day numbers inside the 90-day period. */
  dayStart: number;
  dayEnd: number;
  description: string;
  tasks: string[];
};

export type PlanExistingActions = {
  total: number;
  done: number;
  /** Planned or in progress: adding another would duplicate work. */
  active: number;
};

export type PlanPriority = {
  rank: number;
  actionType: PlaybookActionType;
  title: string;
  tagline: string;
  ownerRole: string;
  targetIndicator: string;
  targetLabel: string;
  /** Largest threshold gap among the conditions that triggered the rule. */
  gap: number;
  reasons: string[];
  existingActions: PlanExistingActions;
  phases: PlanPhase[];
  playbookHref: string;
};

export type PlanCheckpoint = {
  waveLabel: string;
  date: string;
  note: string;
};

export type NinetyDayPlan = {
  waveLabel: string;
  startDate: string;
  endDate: string;
  phases: PlanPhase[];
  checkpoint: PlanCheckpoint;
  priorities: PlanPriority[];
  note: string | null;
  disclaimer: string;
};

export type PlanInput = {
  waveLabel: string;
  /** ISO date (YYYY-MM-DD) the 90-day period starts. */
  startDate: string;
  suggestions: Suggestion[];
  actions: { actionType: string; status: string }[];
};

const PHASE_WINDOWS: { key: PlanPhaseKey; label: string; dayStart: number; dayEnd: number; description: string }[] = [
  {
    key: 'prepare',
    label: 'Prepare',
    dayStart: 1,
    dayEnd: 14,
    description: 'Confirm the owner role, book the dates, prepare materials and brief facilitators.',
  },
  {
    key: 'deliver',
    label: 'Deliver',
    dayStart: 15,
    dayEnd: 75,
    description: 'Run the playbook sessions, keep group-level counts only, and record progress.',
  },
  {
    key: 'review',
    label: 'Review',
    dayStart: 76,
    dayEnd: 90,
    description: 'Review success signals, close the action log entries and schedule the next survey wave.',
  },
];

/**
 * Owner roles per action type. Roles only: no individual names ever enter a plan
 * or the action log.
 */
export const OWNER_ROLES: Record<PlaybookActionType, string> = {
  peer_led_skills: 'Student welfare coordinator (with trained peer educators)',
  family_connection: 'Student counselling lead',
  campus_environment: 'Campus safety and administration lead',
  service_access: 'College health centre / counselling lead',
};

const PHASE_TASKS: Record<PlanPhaseKey, (playbook: Playbook) => string[]> = {
  prepare: (playbook) => [
    `Confirm ${OWNER_ROLES[playbook.actionType]} owns the plan and can attend.`,
    `Book dates, room and facilitator for: ${playbook.title.toLowerCase()}.`,
    'Print the materials and the support card with helpline 14446.',
    'Brief facilitators on the safeguards and the referral route.',
  ],
  deliver: (playbook) => [
    `Run the ${playbook.title.toLowerCase()} sessions as described in the playbook.`,
    'Record only the number of sessions and a group attendance count.',
    'Name the support pathway at the end of every session.',
    'Pause and refer if anyone needs individual help; never record their details.',
  ],
  review: (playbook) => [
    `Check the success signals: ${playbook.successSignals.slice(0, 2).join('; ')}.`,
    'Update the action log with sessions held and group attendance.',
    'Agree whether to continue, adapt or stop this action.',
    'Schedule the next survey wave and compare the target indicator.',
  ],
};

/** Strict ISO calendar date check (rejects 2026-02-31 and malformed values). */
export function isIsoDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

/** Add days to an ISO date in UTC, returning a new ISO date. */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The label the next survey wave should use (T1 -> T2), if it follows the pattern. */
export function nextWaveLabel(waveLabel: string): string {
  const match = /^T(\d+)$/i.exec(waveLabel.trim());
  if (!match) return 'Next wave';
  return `T${Number(match[1]) + 1}`;
}

function phaseDate(startDate: string, day: number): string {
  return addDays(startDate, Math.max(0, day - 1));
}

/** Build the three date windows shared by the plan and every priority. */
export function buildPlanPhases(startDate: string): PlanPhase[] {
  return PHASE_WINDOWS.map((window) => ({
    key: window.key,
    label: window.label,
    startDate: phaseDate(startDate, window.dayStart),
    endDate: phaseDate(startDate, window.dayEnd),
    dayStart: window.dayStart,
    dayEnd: window.dayEnd,
    description: window.description,
    tasks: [],
  }));
}

function reasonGap(reason: SuggestionReason): number | null {
  if (!reason.met || reason.observed === null || !Number.isFinite(reason.observed)) return null;
  return reason.comparator === 'GTE' ? reason.observed - reason.threshold : reason.threshold - reason.observed;
}

function suggestionGap(suggestion: Suggestion): number {
  const gaps = suggestion.reasons
    .map(reasonGap)
    .filter((gap): gap is number => gap !== null);
  return gaps.length > 0 ? Math.max(...gaps) : 0;
}

/**
 * Pick the indicator with the largest threshold gap among the conditions that
 * actually fired. Falls back to the playbook's first target.
 */
function targetIndicatorFor(suggestion: Suggestion, playbook: Playbook): string {
  const met = suggestion.reasons
    .map((reason) => ({ reason, gap: reasonGap(reason) }))
    .filter((entry): entry is { reason: SuggestionReason; gap: number } => entry.gap !== null)
    .sort((a, b) => b.gap - a.gap || a.reason.indicator.localeCompare(b.reason.indicator));
  const preferred = met.find((entry) => playbook.targetIndicators.includes(entry.reason.indicator));
  return preferred?.reason.indicator ?? playbook.targetIndicators[0] ?? suggestion.reasons[0]?.indicator ?? '';
}

function formatReason(reason: SuggestionReason): string {
  const observed = reason.observed === null ? 'not shown' : reason.observed.toFixed(1);
  const comparator = reason.comparator === 'GTE' ? 'at or above' : 'at or below';
  return `${reason.label}: ${observed} (target ${comparator} ${reason.threshold})`;
}

function existingActionsFor(actionType: string, actions: PlanInput['actions']): PlanExistingActions {
  const matching = actions.filter((action) => action.actionType === actionType);
  const done = matching.filter((action) => action.status === 'DONE').length;
  return {
    total: matching.length,
    done,
    active: matching.length - done,
  };
}

function buildPriority(
  suggestion: Suggestion,
  rank: number,
  input: PlanInput,
  phases: PlanPhase[],
): PlanPriority | null {
  const playbook = playbookFor(suggestion.actionType);
  if (!playbook) return null;

  const targetIndicator = targetIndicatorFor(suggestion, playbook);
  const reasons = suggestion.reasons
    .filter((reason) => reason.met)
    .map(formatReason);

  return {
    rank,
    actionType: playbook.actionType,
    title: playbook.title,
    tagline: playbook.tagline,
    ownerRole: OWNER_ROLES[playbook.actionType],
    targetIndicator,
    targetLabel: suggestion.reasons.find((reason) => reason.indicator === targetIndicator)?.label ?? targetIndicator,
    gap: Number(suggestionGap(suggestion).toFixed(1)),
    reasons: reasons.length > 0 ? reasons : [suggestion.title],
    existingActions: existingActionsFor(suggestion.actionType, input.actions),
    phases: phases.map((phase) => ({
      ...phase,
      tasks: PHASE_TASKS[phase.key](playbook),
    })),
    playbookHref: playbookHref(playbook.actionType) ?? `/college/playbooks#${playbook.actionType}`,
  };
}

/**
 * Build the plan. Only triggered suggestions whose action has a playbook are
 * eligible; duplicates by action type keep the first (highest-gap) entry.
 */
export function buildNinetyDayPlan(input: PlanInput): NinetyDayPlan {
  const startDate = isIsoDate(input.startDate) ? input.startDate : new Date().toISOString().slice(0, 10);
  const endDate = addDays(startDate, PLAN_LENGTH_DAYS - 1);
  const phases = buildPlanPhases(startDate);

  const seen = new Set<string>();
  const ranked = input.suggestions
    .map((suggestion, index) => ({ suggestion, index, gap: suggestionGap(suggestion) }))
    .filter((entry) => entry.suggestion.triggered && playbookFor(entry.suggestion.actionType) !== null)
    .sort((a, b) => b.gap - a.gap || a.index - b.index)
    .filter((entry) => {
      if (seen.has(entry.suggestion.actionType)) return false;
      seen.add(entry.suggestion.actionType);
      return true;
    })
    .slice(0, MAX_PRIORITIES);

  const priorities = ranked
    .map((entry, index) => buildPriority(entry.suggestion, index + 1, input, phases))
    .filter((priority): priority is PlanPriority => priority !== null);

  const note =
    priorities.length === 0
      ? 'No suggestion is currently above its threshold for this wave, so no new action is proposed. Keep monitoring and review the plan after the next wave.'
      : priorities.length < MAX_PRIORITIES
        ? 'Only one action area is above its threshold this wave, so the plan proposes one priority. The next wave may surface another.'
        : null;

  return {
    waveLabel: input.waveLabel,
    startDate,
    endDate,
    phases,
    checkpoint: {
      waveLabel: nextWaveLabel(input.waveLabel),
      date: endDate,
      note: `Run the ${nextWaveLabel(input.waveLabel)} survey at the end of the 90 days and compare the target indicator with ${input.waveLabel}.`,
    },
    priorities,
    note,
    disclaimer: NON_CAUSAL_DISCLAIMER,
  };
}

/** True for action types that have a playbook (and therefore can be planned). */
export function isPlaybookActionType(actionType: string): actionType is PlaybookActionType {
  return playbookFor(actionType) !== null;
}
