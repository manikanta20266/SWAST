/**
 * Survey question bank (~29 items, about 5 minutes, shown in sections).
 * Text lives in i18n/en.json and i18n/kn.json under survey.q.<id>.
 * Only fixed answer codes are accepted; there is no free text anywhere.
 *
 * Scope: alcohol, cannabis, inhalants and "other substances" only.
 */

export type FactorKey = 'peer' | 'family' | 'campus' | 'individual' | 'system' | 'use' | 'consistency';
export type ScaleKey = 'agree' | 'frequency' | 'confidence' | 'ease' | 'friends' | 'firstUse';
export type Direction = 'risk' | 'protective' | 'none';
export type SectionKey = 'peer' | 'family' | 'campus' | 'individual' | 'system' | 'use';

export type QuestionDef = {
  id: string;
  section: SectionKey;
  factor: FactorKey;
  scale: ScaleKey;
  direction: Direction;
  order: number;
  required: boolean;
  sensitive: boolean;
  /** Quality-check pairs; both members of a pair are scored nowhere. */
  consistencyPair?: 1 | 2;
  /** Excluded from factor scoring (use items are reported as frequencies). */
  scored: boolean;
};

const q = (input: Omit<QuestionDef, 'required' | 'scored' | 'sensitive'> & Partial<QuestionDef>): QuestionDef => ({
  required: true,
  sensitive: false,
  scored: true,
  ...input,
});

export const QUESTION_BANK: QuestionDef[] = [
  // Peer context (4)
  q({ id: 'peer_norms_friends_use', section: 'peer', factor: 'peer', scale: 'friends', direction: 'risk', order: 10 }),
  q({ id: 'peer_offer_pressure', section: 'peer', factor: 'peer', scale: 'frequency', direction: 'risk', order: 20 }),
  q({ id: 'peer_refusal_confidence', section: 'peer', factor: 'peer', scale: 'confidence', direction: 'protective', order: 30 }),
  q({ id: 'peer_support', section: 'peer', factor: 'peer', scale: 'agree', direction: 'protective', order: 40 }),

  // Family connection (3)
  q({ id: 'family_communication', section: 'family', factor: 'family', scale: 'agree', direction: 'protective', order: 50, sensitive: true }),
  q({ id: 'family_support', section: 'family', factor: 'family', scale: 'agree', direction: 'protective', order: 60, sensitive: true }),
  q({ id: 'family_conflict', section: 'family', factor: 'family', scale: 'frequency', direction: 'risk', order: 70, sensitive: true }),

  // Campus environment (5)
  q({ id: 'campus_access_easy', section: 'campus', factor: 'campus', scale: 'ease', direction: 'risk', order: 80 }),
  q({ id: 'campus_unsafe_events', section: 'campus', factor: 'campus', scale: 'frequency', direction: 'risk', order: 90, sensitive: true }),
  q({ id: 'campus_policy_aware', section: 'campus', factor: 'campus', scale: 'agree', direction: 'protective', order: 100 }),
  q({ id: 'campus_belonging', section: 'campus', factor: 'campus', scale: 'agree', direction: 'protective', order: 110 }),
  q({ id: 'campus_engaged', section: 'campus', factor: 'campus', scale: 'frequency', direction: 'protective', order: 120 }),

  // Individual coping (4 scored + 4 consistency items that are not scored)
  q({ id: 'ind_stress', section: 'individual', factor: 'individual', scale: 'frequency', direction: 'risk', order: 130, sensitive: true }),
  q({ id: 'ind_coping', section: 'individual', factor: 'individual', scale: 'agree', direction: 'protective', order: 140 }),
  q({ id: 'ind_risk_perception', section: 'individual', factor: 'individual', scale: 'agree', direction: 'protective', order: 150 }),
  q({ id: 'ind_knowledge', section: 'individual', factor: 'individual', scale: 'agree', direction: 'protective', order: 160 }),
  q({ id: 'consistency_plan_a', section: 'individual', factor: 'consistency', scale: 'agree', direction: 'none', order: 145, required: false, consistencyPair: 1, scored: false }),
  q({ id: 'consistency_plan_b', section: 'individual', factor: 'consistency', scale: 'agree', direction: 'none', order: 146, required: false, consistencyPair: 1, scored: false }),
  q({ id: 'consistency_refuse_a', section: 'individual', factor: 'consistency', scale: 'agree', direction: 'none', order: 155, required: false, consistencyPair: 2, scored: false }),
  q({ id: 'consistency_refuse_b', section: 'individual', factor: 'consistency', scale: 'agree', direction: 'none', order: 156, required: false, consistencyPair: 2, scored: false }),

  // Service access (4)
  q({ id: 'sys_service_aware', section: 'system', factor: 'system', scale: 'agree', direction: 'protective', order: 170 }),
  q({ id: 'sys_help_comfort', section: 'system', factor: 'system', scale: 'agree', direction: 'protective', order: 180 }),
  q({ id: 'sys_14446_aware', section: 'system', factor: 'system', scale: 'agree', direction: 'protective', order: 190 }),
  q({ id: 'sys_trust_confidential', section: 'system', factor: 'system', scale: 'agree', direction: 'protective', order: 200 }),

  // Optional substance use items (all sensitive, all skippable)
  q({ id: 'use_age_first_band', section: 'use', factor: 'use', scale: 'firstUse', direction: 'risk', order: 210, required: false, sensitive: true, scored: false }),
  q({ id: 'use_alcohol_30d', section: 'use', factor: 'use', scale: 'frequency', direction: 'risk', order: 220, required: false, sensitive: true }),
  q({ id: 'use_cannabis_30d', section: 'use', factor: 'use', scale: 'frequency', direction: 'risk', order: 230, required: false, sensitive: true }),
  q({ id: 'use_inhalants_30d', section: 'use', factor: 'use', scale: 'frequency', direction: 'risk', order: 240, required: false, sensitive: true }),
  q({ id: 'use_other_30d', section: 'use', factor: 'use', scale: 'frequency', direction: 'risk', order: 250, required: false, sensitive: true }),
];

export const QUESTION_MAP: Record<string, QuestionDef> = Object.fromEntries(
  QUESTION_BANK.map((item) => [item.id, item]),
);

export const SURVEY_SECTIONS: { key: SectionKey; titleKey: string }[] = [
  { key: 'peer', titleKey: 'survey.section.peer' },
  { key: 'family', titleKey: 'survey.section.family' },
  { key: 'campus', titleKey: 'survey.section.campus' },
  { key: 'individual', titleKey: 'survey.section.individual' },
  { key: 'system', titleKey: 'survey.section.system' },
  { key: 'use', titleKey: 'survey.section.use' },
];

export function questionsForSection(section: SectionKey, activeIds?: Set<string>): QuestionDef[] {
  return QUESTION_BANK.filter(
    (item) => item.section === section && (!activeIds || activeIds.has(item.id)),
  ).sort((a, b) => a.order - b.order);
}

/** Answer code whitelists per scale. Anything else is rejected server-side. */
export const SCALE_OPTIONS: Record<ScaleKey, string[]> = {
  agree: ['1', '2', '3', '4', '5'],
  confidence: ['1', '2', '3', '4', '5'],
  ease: ['1', '2', '3', '4', '5'],
  frequency: ['0', '1', '2', '3', '4'],
  friends: ['0', '1', '2', '3', '4'],
  firstUse: ['never', 'u15', 'b15to17', 'a18'],
};

export const AGE_BANDS = ['18to20', '21to23', '24plus'] as const;
export const YEAR_BANDS = ['y1to2', 'y3plus'] as const;
export const STREAM_GROUPS = ['science', 'artsCommerceOther'] as const;
export const GENDERS = ['female', 'male', 'other', 'preferNotToSay'] as const;

export const CONSISTENCY_ITEMS = ['consistency_plan_a', 'consistency_plan_b', 'consistency_refuse_a', 'consistency_refuse_b'];
