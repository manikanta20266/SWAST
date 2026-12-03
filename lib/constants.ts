export const SYNTHETIC_BANNER = 'SYNTHETIC DEMO DATA, NOT REAL STUDENTS';

export const NON_CAUSAL_DISCLAIMER =
  'Small non-random pilot. Compare change, not raw levels. Do not interpret as causal impact.';

export const NOT_DIAGNOSIS = 'This is not a diagnosis or medical advice.';

export const HELPLINE = '14446';

export const HELPLINE_LABEL = 'National Drug De-addiction Helpline 14446';

export const DEMO_ENTRY_NOTE = 'DEMO ENTRY, verify before use';

export const PRIVACY_SUMMARY =
  'Anonymous by design: no names, no student IDs, no logins, no device identifiers. Answers are only ever shown as group totals.';

export const CORE_ELEMENTS = [
  'Survey engine and question bank structure',
  'Privacy rules: minimum cell size, complementary suppression, band limits',
  'Scoring method and data-quality flags',
  'Rule table logic (thresholds can be tuned locally)',
  'Aggregate-only reporting and audit log',
];

export const LOCAL_ELEMENTS = [
  'Question wording and Kannada translation',
  'Which interventions a college chooses',
  'Rule-table thresholds and enabled actions',
  'Service directory entries and verification dates',
  'Wave timing and participation targets',
];

export const SCALE_GATES = [
  { key: 'need', label: 'Local need confirmed', hint: 'College-level findings and student/ staff input reviewed.' },
  { key: 'services', label: 'Services ready', hint: 'Confidential support and referral pathway confirmed with partners.' },
  { key: 'privacy', label: 'Privacy and consent approved', hint: 'Ethics/legal review of consent, thresholds and DPDP obligations.' },
  { key: 'participation', label: 'Participation acceptable', hint: 'Response rate is high enough for group-level comparison.' },
  { key: 'outcomes', label: 'Outcome signal and unit cost reviewed', hint: 'Change between waves and delivery cost reviewed together.' },
] as const;

export const ADAPT_EXTEND_STOP = [
  { key: 'ADAPT', label: 'Adapt', hint: 'Keep the pilot, change design or targeting before extending.' },
  { key: 'EXTEND', label: 'Extend', hint: 'Continue with more waves or additional colleges.' },
  { key: 'STOP', label: 'Stop', hint: 'Do not continue; document why and close the wave data.' },
] as const;

export const PRIVACY_ROUTE_NOTE =
  'Survey responses are stored without any person, session or device link. Timestamps are day precision only.';
