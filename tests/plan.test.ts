import { describe, expect, it } from 'vitest';
import { NON_CAUSAL_DISCLAIMER } from '../lib/constants';
import { PLAYBOOKS, playbookFor } from '../lib/playbooks';
import type { Suggestion, SuggestionReason } from '../lib/rules';
import {
  MAX_PRIORITIES,
  OWNER_ROLES,
  addDays,
  buildNinetyDayPlan,
  buildPlanPhases,
  isIsoDate,
  isPlaybookActionType,
  nextWaveLabel,
  type PlanInput,
} from '../lib/plan';

function reason(overrides: Partial<SuggestionReason> = {}): SuggestionReason {
  return {
    indicator: 'peer_pressure',
    label: 'Peer pressure and perceived peer use',
    direction: 'risk',
    observed: 70,
    threshold: 55,
    comparator: 'GTE',
    suppressed: false,
    met: true,
    ...overrides,
  };
}

function suggestion(actionType: string, reasons: SuggestionReason[], triggered = true): Suggestion {
  return {
    id: `suggestion-${actionType}`,
    actionType,
    title: `${actionType} suggestion`,
    body: 'Suggested action from the rule table.',
    triggered,
    reasons,
  };
}

function input(overrides: Partial<PlanInput> = {}): PlanInput {
  return {
    waveLabel: 'T1',
    startDate: '2026-01-01',
    suggestions: [],
    actions: [],
    ...overrides,
  };
}

describe('plan dates', () => {
  it('accepts only real ISO calendar dates', () => {
    expect(isIsoDate('2026-01-01')).toBe(true);
    expect(isIsoDate('2026-02-31')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('2026-1-1')).toBe(false);
    expect(isIsoDate('')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });

  it('adds days in UTC across month and year boundaries', () => {
    expect(addDays('2026-01-01', 0)).toBe('2026-01-01');
    expect(addDays('2026-01-01', 89)).toBe('2026-03-31');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('builds the three phase windows from the start date', () => {
    const phases = buildPlanPhases('2026-01-01');
    expect(phases.map((phase) => phase.key)).toEqual(['prepare', 'deliver', 'review']);
    expect(phases.map((phase) => [phase.dayStart, phase.dayEnd])).toEqual([
      [1, 14],
      [15, 75],
      [76, 90],
    ]);
    expect(phases[0].startDate).toBe('2026-01-01');
    expect(phases[0].endDate).toBe('2026-01-14');
    expect(phases[1].startDate).toBe('2026-01-15');
    expect(phases[1].endDate).toBe('2026-03-16');
    expect(phases[2].endDate).toBe('2026-03-31');
  });

  it('increments the wave label for the checkpoint', () => {
    expect(nextWaveLabel('T1')).toBe('T2');
    expect(nextWaveLabel('T9')).toBe('T10');
    expect(nextWaveLabel(' t3 ')).toBe('T4');
    expect(nextWaveLabel('Wave A')).toBe('Next wave');
  });
});

describe('ninety day plan', () => {
  it('puts the 90-day period between the start date and day 90', () => {
    const plan = buildNinetyDayPlan(input());
    expect(plan.startDate).toBe('2026-01-01');
    expect(plan.endDate).toBe('2026-03-31');
    expect(plan.phases).toHaveLength(3);
    expect(plan.phases[2].endDate).toBe(plan.endDate);
    expect(plan.disclaimer).toBe(NON_CAUSAL_DISCLAIMER);
    expect(plan.checkpoint.waveLabel).toBe('T2');
    expect(plan.checkpoint.date).toBe(plan.endDate);
  });

  it('falls back to today when the supplied start date is invalid', () => {
    const plan = buildNinetyDayPlan(input({ startDate: '2026-02-31' }));
    expect(isIsoDate(plan.startDate)).toBe(true);
    expect(plan.startDate).not.toBe('2026-02-31');
  });

  it('proposes nothing when no suggestion is triggered', () => {
    const plan = buildNinetyDayPlan(
      input({
        suggestions: [
          suggestion('peer_led_skills', [reason({ met: false })], false),
          suggestion('family_connection', [reason({ met: false })], false),
        ],
      }),
    );
    expect(plan.priorities).toEqual([]);
    expect(plan.note).toContain('No suggestion is currently above its threshold');
  });

  it('ranks triggered suggestions by threshold gap', () => {
    const plan = buildNinetyDayPlan(
      input({
        suggestions: [
          suggestion('family_connection', [
            reason({
              indicator: 'family_communication',
              label: 'Family communication and support',
              direction: 'protective',
              observed: 55,
              threshold: 60,
              comparator: 'LTE',
            }),
          ]),
          suggestion('peer_led_skills', [
            reason({ indicator: 'peer_pressure', observed: 70, threshold: 55 }),
          ]),
        ],
      }),
    );
    expect(plan.priorities.map((priority) => priority.actionType)).toEqual([
      'peer_led_skills',
      'family_connection',
    ]);
    expect(plan.priorities[0].rank).toBe(1);
    expect(plan.priorities[0].gap).toBeCloseTo(15, 1);
    expect(plan.priorities[1].gap).toBeCloseTo(5, 1);
  });

  it('caps the plan at the maximum number of priorities', () => {
    const plan = buildNinetyDayPlan(
      input({
        suggestions: [
          suggestion('peer_led_skills', [reason({ observed: 90 })]),
          suggestion('family_connection', [reason({ observed: 85 })]),
          suggestion('campus_environment', [
            reason({ indicator: 'campus_access', observed: 80 }),
          ]),
        ],
      }),
    );
    expect(plan.priorities).toHaveLength(MAX_PRIORITIES);
    expect(plan.priorities.map((priority) => priority.actionType)).toEqual([
      'peer_led_skills',
      'family_connection',
    ]);
    expect(plan.note).toBeNull();
  });

  it('keeps one priority per action type, using the largest gap', () => {
    const plan = buildNinetyDayPlan(
      input({
        suggestions: [
          suggestion('peer_led_skills', [reason({ observed: 70 })]),
          suggestion('peer_led_skills', [reason({ observed: 95 })]),
          suggestion('family_connection', [
            reason({ indicator: 'family_communication', direction: 'protective', observed: 40, comparator: 'LTE', threshold: 60 }),
          ]),
        ],
      }),
    );
    expect(plan.priorities.map((priority) => priority.actionType)).toEqual([
      'peer_led_skills',
      'family_connection',
    ]);
    expect(plan.priorities[0].gap).toBeCloseTo(40, 1);
  });

  it('ignores action types that have no playbook', () => {
    const plan = buildNinetyDayPlan(
      input({ suggestions: [suggestion('unknown_action', [reason({ observed: 99 })])] }),
    );
    expect(plan.priorities).toEqual([]);
  });

  it('notes when only one priority is available', () => {
    const plan = buildNinetyDayPlan(
      input({ suggestions: [suggestion('peer_led_skills', [reason()])] }),
    );
    expect(plan.priorities).toHaveLength(1);
    expect(plan.note).toContain('Only one action area is above its threshold');
  });

  it('gives every priority owner roles rather than names', () => {
    const plan = buildNinetyDayPlan(
      input({
        suggestions: [
          suggestion('peer_led_skills', [reason()]),
          suggestion('service_access', [
            reason({
              indicator: 'help_comfort',
              label: 'Comfort seeking help',
              direction: 'protective',
              observed: 30,
              threshold: 55,
              comparator: 'LTE',
            }),
          ]),
        ],
      }),
    );
    for (const priority of plan.priorities) {
      expect(priority.ownerRole).toBe(OWNER_ROLES[priority.actionType]);
      expect(priority.ownerRole).not.toMatch(/@|\d/);
      const playbook = playbookFor(priority.actionType);
      expect(playbook).not.toBeNull();
      const text = [
        priority.title,
        priority.tagline,
        priority.ownerRole,
        priority.targetLabel,
        ...priority.reasons,
        ...priority.phases.flatMap((phase) => phase.tasks),
      ].join(' ');
      expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    }
  });

  it('targets the met indicator with the largest gap inside the playbook', () => {
    const plan = buildNinetyDayPlan(
      input({
        suggestions: [
          suggestion('peer_led_skills', [
            reason({ indicator: 'refusal_confidence', label: 'Refusal confidence', direction: 'protective', observed: 52, threshold: 55, comparator: 'LTE' }),
            reason({ indicator: 'peer_pressure', observed: 75, threshold: 55 }),
          ]),
        ],
      }),
    );
    expect(plan.priorities[0].targetIndicator).toBe('peer_pressure');
    expect(plan.priorities[0].targetLabel).toBe('Peer pressure and perceived peer use');
  });

  it('falls back to the playbook target when the widest gap is out of scope', () => {
    const plan = buildNinetyDayPlan(
      input({
        suggestions: [
          suggestion('peer_led_skills', [
            reason({ indicator: 'campus_safety', label: 'Unsafe substance-related events', observed: 95, threshold: 50 }),
            reason({ indicator: 'refusal_confidence', label: 'Refusal confidence', direction: 'protective', observed: 50, threshold: 55, comparator: 'LTE' }),
          ]),
        ],
      }),
    );
    expect(plan.priorities[0].targetIndicator).toBe('refusal_confidence');
  });

  it('counts existing actions for the same action type', () => {
    const plan = buildNinetyDayPlan(
      input({
        suggestions: [suggestion('peer_led_skills', [reason()])],
        actions: [
          { actionType: 'peer_led_skills', status: 'DONE' },
          { actionType: 'peer_led_skills', status: 'PLANNED' },
          { actionType: 'family_connection', status: 'DONE' },
        ],
      }),
    );
    expect(plan.priorities[0].existingActions).toEqual({ total: 2, done: 1, active: 1 });
  });

  it('links each priority to its playbook anchor and fills phase tasks', () => {
    const plan = buildNinetyDayPlan(
      input({ suggestions: [suggestion('campus_environment', [reason({ indicator: 'campus_safety' })])] }),
    );
    const priority = plan.priorities[0];
    expect(priority.playbookHref).toBe('/college/playbooks#campus_environment');
    expect(priority.phases.map((phase) => phase.key)).toEqual(['prepare', 'deliver', 'review']);
    for (const phase of priority.phases) {
      expect(phase.tasks.length).toBeGreaterThan(0);
    }
    expect(priority.phases[0].startDate).toBe(plan.startDate);
    expect(priority.phases[2].endDate).toBe(plan.endDate);
  });

  it('is deterministic for the same input', () => {
    const build = () =>
      buildNinetyDayPlan(
        input({
          suggestions: [
            suggestion('peer_led_skills', [reason()]),
            suggestion('family_connection', [reason({ indicator: 'family_communication', observed: 62 })]),
          ],
        }),
      );
    expect(build()).toEqual(build());
  });
});

describe('playbook action guard', () => {
  it('recognises only the four playbook action types', () => {
    for (const playbook of PLAYBOOKS) {
      expect(isPlaybookActionType(playbook.actionType)).toBe(true);
    }
    expect(isPlaybookActionType('unknown_action')).toBe(false);
  });
});
