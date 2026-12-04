/**
 * Prevention playbooks: the ready-to-run content behind each suggested action.
 *
 * A playbook is a programme, not a clinical protocol. It describes group-level
 * sessions, the materials needed, how a facilitator should run them, what to do
 * when someone asks for help, and which survey indicators the action is meant to
 * move. Nothing here collects or stores individual information.
 *
 * The four action types mirror the rule table and the seeded suggestions:
 * peer-led skills, family connection, campus environment and service access.
 */

import { indicatorLabel } from './scoring';

export type PlaybookActionType =
  | 'peer_led_skills'
  | 'family_connection'
  | 'campus_environment'
  | 'service_access';

export type PlaybookSession = {
  /** Session label, e.g. "Session 1 — core". */
  label: string;
  /** Single agenda item. */
  item: string;
  minutes: number;
};

export type Playbook = {
  actionType: PlaybookActionType;
  title: string;
  tagline: string;
  summary: string;
  format: string;
  groupSize: string;
  sessionStructure: PlaybookSession[];
  totalMinutes: number;
  materials: string[];
  facilitatorInstructions: string[];
  helpSeeking: string[];
  safeguards: string[];
  /** Indicator keys from lib/scoring INDICATORS that this action should move. */
  targetIndicators: string[];
  successSignals: string[];
  /** Only the campus environment review has a physical walkthrough. */
  walkthroughChecklist: string[];
};

function total(sessions: PlaybookSession[]): number {
  return sessions.reduce((sum, session) => sum + session.minutes, 0);
}

const PEER_LED_SKILLS: Playbook = {
  actionType: 'peer_led_skills',
  title: 'Peer-led skills sessions',
  tagline: 'Two student-led sessions on social norms, refusal skills and where to get help.',
  summary:
    'Trained peer educators run two short sessions with a staff facilitator present. The sessions normalise the fact that most students do not use substances, rehearse simple refusal scripts, and make the support pathway visible. Students are never asked to disclose their own use.',
  format: 'Two 60-minute group sessions, two weeks apart (core session plus booster).',
  groupSize: '15-30 students per group. Record only the number of participants, never names.',
  sessionStructure: [
    { label: 'Session 1 - core', item: 'Welcome, purpose and group agreement', minutes: 10 },
    { label: 'Session 1 - core', item: 'Social norms: what most students actually do', minutes: 15 },
    { label: 'Session 1 - core', item: 'Refusal scripts and paired role-play', minutes: 20 },
    { label: 'Session 1 - core', item: 'Support pathway and helpline 14446', minutes: 10 },
    { label: 'Session 1 - core', item: 'Close, questions and optional feedback', minutes: 5 },
    { label: 'Session 2 - booster', item: 'Check-in and what people tried since session 1', minutes: 10 },
    { label: 'Session 2 - booster', item: 'Harder scenarios and group problem-solving', minutes: 20 },
    { label: 'Session 2 - booster', item: 'Peer support pledge and how to refer a friend', minutes: 15 },
    { label: 'Session 2 - booster', item: 'Revisit help routes and confidentiality limits', minutes: 10 },
    { label: 'Session 2 - booster', item: 'Close and next steps', minutes: 5 },
  ],
  totalMinutes: 120,
  materials: [
    'Facilitator guide with the session plan and ground rules',
    'Scenario cards with age-appropriate refusal situations',
    'Helpline and campus support cards (14446, counsellor, trusted staff)',
    'Flip chart or whiteboard and markers',
    'Group attendance tally sheet (counts only, no names)',
    'Anonymous feedback slips, optional and unlinked to a person',
  ],
  facilitatorInstructions: [
    'Brief peer educators first: they facilitate, a trained staff member stays in the room.',
    'Set ground rules at the start: no personal disclosure required, no pressure to speak, leave anytime.',
    'Keep every example at the group or scenario level; do not ask who has used a substance.',
    'Model one refusal script yourself before the paired practice.',
    'Use inclusive, non-stigmatising language about students and families throughout.',
    'Never record names, student IDs, phone numbers or what an individual said.',
    'Close every session by naming one adult and one service a student can approach.',
  ],
  helpSeeking: [
    'National Drug De-addiction Helpline 14446, free and confidential.',
    'Campus counsellor or student welfare office during college hours.',
    'A trusted teacher, warden or family member the student chooses.',
    'For an immediate medical emergency, contact local emergency services.',
    'Peer educators hand over the support card and do not counsel beyond their training.',
  ],
  safeguards: [
    'A trained counsellor or welfare staff member is available during and after each session.',
    'Students may step out at any point without giving a reason.',
    'No photographs, recordings or social media posting of the session.',
    'Do not promise absolute confidentiality; explain the limits before the first activity.',
    'If a student discloses risk, follow the college safeguarding pathway and record only that a referral happened.',
    'Stop or pause an activity if a participant becomes distressed; do not single anyone out.',
  ],
  targetIndicators: ['peer_pressure', 'refusal_confidence'],
  successSignals: [
    'Fewer students report frequent offers or peer pressure at the next wave.',
    'More students report confidence refusing an offer.',
    'Both sessions run with a trained facilitator and a staff member present.',
    'Support cards are taken up and the campus pathway is named in feedback.',
  ],
  walkthroughChecklist: [],
};

const FAMILY_CONNECTION: Playbook = {
  actionType: 'family_connection',
  title: 'Family connection activity',
  tagline: 'An opt-in family evening and a take-home conversation card.',
  summary:
    'A single opt-in session for families and students, focused on listening, everyday check-ins and where to get help. It is a connection activity, not a parenting programme and not a therapy session. No household details are collected.',
  format: 'One 90-minute opt-in family evening, plus a take-home conversation card.',
  groupSize: 'Any number of families; report attendance only as a group count.',
  sessionStructure: [
    { label: 'Family evening', item: 'Welcome, purpose and opt-in reminder', minutes: 10 },
    { label: 'Family evening', item: 'What the group-level survey shows (no individual data)', minutes: 15 },
    { label: 'Family evening', item: 'Listening without judgement: three practical habits', minutes: 25 },
    { label: 'Family evening', item: 'Paired conversation practice with the take-home card', minutes: 20 },
    { label: 'Family evening', item: 'Support routes, helpline 14446 and confidentiality limits', minutes: 10 },
    { label: 'Family evening', item: 'Close, questions and feedback slips', minutes: 10 },
  ],
  totalMinutes: 90,
  materials: [
    'Take-home conversation card with three check-in questions',
    'Facilitator outline and ground rules',
    'Support directory handout (14446 and local services)',
    'Sign-in sheet that records only the number of families attending',
    'Seating arranged in small mixed groups',
  ],
  facilitatorInstructions: [
    'Make attendance opt-in and explain that students may attend with any trusted adult, not only a parent.',
    'Do not ask families to describe their child, their home or any substance use.',
    'Keep the survey content at the group level; never show a cell below the privacy threshold.',
    'Demonstrate one listening exchange before the paired practice.',
    'Offer the take-home card to everyone, including those who cannot attend.',
    'Do not record household details, contact numbers or which family said what.',
  ],
  helpSeeking: [
    'National Drug De-addiction Helpline 14446 for confidential guidance.',
    'Campus counsellor or student welfare office for student-facing support.',
    'Local district counselling centre listed on the support page, after local verification.',
    'For an immediate medical emergency, contact local emergency services.',
    'Facilitators signpost; they do not diagnose or counsel families.',
  ],
  safeguards: [
    'Session is opt-in and advertised without pressure or consequences for not attending.',
    'A counsellor is available for anyone who becomes distressed.',
    'Families are never asked to disclose personal or substance-use information in the room.',
    'No photographs, recordings or lists of attending families are kept.',
    'Be clear that facilitators are not providing therapy or legal advice.',
    'Respect language, literacy and accessibility needs; offer the card in both languages.',
  ],
  targetIndicators: ['family_communication'],
  successSignals: [
    'More students report that a family member listens and supports them at the next wave.',
    'Families take the conversation card and at least one follow-up is reported.',
    'Attendance is recorded as a count only, with no household details.',
    'The session is repeated or embedded in an existing parent meeting.',
  ],
  walkthroughChecklist: [],
};

const CAMPUS_ENVIRONMENT: Playbook = {
  actionType: 'campus_environment',
  title: 'Campus environment review',
  tagline: 'A guided walkthrough and a committee review of access, safety and policy visibility.',
  summary:
    'A small team walks the campus at the times students are most present, records environmental risks at the location level, and takes the findings to a committee that agrees a short list of changes. It records places and policies, never people.',
  format: 'One 90-minute walkthrough plus one 60-minute committee review within two weeks.',
  groupSize: 'Walkthrough team of 4-6 staff and student representatives; report only group counts.',
  sessionStructure: [
    { label: 'Walkthrough', item: 'Brief the team, agree route and what to record (places, not people)', minutes: 15 },
    { label: 'Walkthrough', item: 'Walk the route at a high-traffic time and complete the checklist', minutes: 45 },
    { label: 'Walkthrough', item: 'Debrief: consolidate findings by location', minutes: 30 },
    { label: 'Committee review', item: 'Review findings and existing policy on paper', minutes: 20 },
    { label: 'Committee review', item: 'Agree two or three feasible changes with an owner role', minutes: 25 },
    { label: 'Committee review', item: 'Set a review date and how change will be checked', minutes: 15 },
  ],
  totalMinutes: 150,
  materials: [
    'Printed walkthrough checklist and campus map',
    'Camera-free recording sheet (locations and observations only)',
    'Copy of the current campus substance policy and event rules',
    'Support pathway and helpline 14446 information for notice boards',
    'Committee minutes template with owner roles, no individual names',
  ],
  facilitatorInstructions: [
    'Walk the route at a typical high-traffic time; do not single out students or groups.',
    'Record the location and the observation, never a description of a person.',
    'Check whether existing policy and support information is actually visible to students.',
    'Keep the review to two or three feasible changes; avoid a long unfunded list.',
    'Agree an owner role and a review date for each change.',
    'Do not photograph students; photograph only empty locations if needed and permitted.',
  ],
  helpSeeking: [
    'National Drug De-addiction Helpline 14446 displayed where students can see it.',
    'Campus counsellor or student welfare office listed with hours and location.',
    'Clear route from a concern to the welfare office, with a named role rather than a person.',
    'For an immediate medical emergency, contact local emergency services.',
  ],
  safeguards: [
    'No student is approached, questioned or observed individually during the walkthrough.',
    'Findings are recorded at the location level and stored with the action log, not per person.',
    'Photographs of people are not taken; any site photograph follows college policy.',
    'Changes are reviewed for unintended effects on student privacy before adoption.',
    'Policy changes are communicated to students in plain language and both languages.',
  ],
  targetIndicators: ['campus_access', 'campus_safety', 'campus_policy'],
  successSignals: [
    'Fewer students report easy access to substances around campus.',
    'Fewer students report unsafe substance-related events.',
    'More students know the campus policy and where to report a concern.',
    'Agreed changes are completed and visible at the review date.',
  ],
  walkthroughChecklist: [
    'Notice boards show the support pathway and helpline 14446.',
    'Policy wording is current, plain and visible in both languages.',
    'Event rules and staff response steps are documented and known.',
    'Known gathering spots are observed only, never policed or recorded per person.',
    'Lighting, access and supervision are adequate on the routes students use.',
    'Counselling room location and hours are clearly signposted.',
    'Staff know the referral route and who to contact after hours.',
    'No posters or materials stigmatise students or families.',
    'Any reporting box or channel makes clear what happens to a report.',
    'Access near campus boundaries and transport points is reviewed with the local team.',
  ],
};

const SERVICE_ACCESS: Playbook = {
  actionType: 'service_access',
  title: 'Service access and warm hand-off',
  tagline: 'A simple, confidential route from a student concern to a real service.',
  summary:
    'The college maps its existing support services, agrees a warm hand-off pathway, briefs staff on it, and makes the first step easy for students. It is navigation, not treatment; the college does not provide clinical care.',
  format: 'One 45-minute staff briefing plus a 60-minute service mapping session.',
  groupSize: 'All relevant staff may attend; report attendance as a group count.',
  sessionStructure: [
    { label: 'Service mapping', item: 'List existing services, hours and referral criteria', minutes: 30 },
    { label: 'Service mapping', item: 'Agree the warm hand-off steps and who does what', minutes: 20 },
    { label: 'Service mapping', item: 'Check confidentiality and information-sharing limits', minutes: 10 },
    { label: 'Staff briefing', item: 'Walk through the pathway with a practice scenario', minutes: 20 },
    { label: 'Staff briefing', item: 'Practice the first conversation and how to offer 14446', minutes: 15 },
    { label: 'Staff briefing', item: 'Agree how group-level follow-up is counted', minutes: 10 },
  ],
  totalMinutes: 105,
  materials: [
    'Service directory with hours, location and referral criteria (verified locally)',
    'One-page warm hand-off pathway and staff role card',
    'Helpline 14446 and campus counselling information',
    'Practice scenario cards without personal details',
    'Group-level tally sheet for contacts and hand-offs, counts only',
  ],
  facilitatorInstructions: [
    'Confirm every service entry before printing; mark anything unverified.',
    'Keep the pathway to a few steps that a student can follow in one visit.',
    'Use a practice scenario; do not use a real student story in the briefing.',
    'Explain what staff should say, what they must not promise, and where to hand over.',
    'Agree how the college records only the number of contacts and hand-offs.',
    'Name the adult or role on duty for each part of the pathway.',
  ],
  helpSeeking: [
    'National Drug De-addiction Helpline 14446, free and confidential.',
    'Campus counsellor or student welfare office as the first local step.',
    'District counselling centre or youth support centre, after local verification.',
    'For an immediate medical emergency, contact local emergency services.',
    'Staff offer options rather than instructions; the student decides.',
  ],
  safeguards: [
    'The student chooses whether to accept a referral; staff do not pressure or track them.',
    'Personal details are not stored in the action log or the tally.',
    'Confidentiality limits are explained before a referral, in plain language.',
    'Only verified services are printed; unverified entries stay marked as demo placeholders.',
    'Referral follow-up is counted at group level, never per student.',
    'Staff receive no clinical training and do not attempt diagnosis.',
  ],
  targetIndicators: ['help_comfort', 'service_awareness'],
  successSignals: [
    'More students say they would feel comfortable seeking help.',
    'More students know a service and the helpline.',
    'Staff can describe the pathway and identify their step without notes.',
    'Group-level contact and hand-off counts are recorded for the period.',
  ],
  walkthroughChecklist: [],
};

export const PLAYBOOKS: Playbook[] = [
  PEER_LED_SKILLS,
  FAMILY_CONNECTION,
  CAMPUS_ENVIRONMENT,
  SERVICE_ACCESS,
];

const PLAYBOOK_MAP: Record<string, Playbook> = Object.fromEntries(
  PLAYBOOKS.map((playbook) => [playbook.actionType, playbook]),
);

// Keep the computed totals honest even if an agenda is edited later.
for (const playbook of PLAYBOOKS) {
  playbook.totalMinutes = total(playbook.sessionStructure);
}

export function playbookFor(actionType: string | null | undefined): Playbook | null {
  if (!actionType) return null;
  return PLAYBOOK_MAP[actionType] ?? null;
}

/** Anchor link into the playbook page. Returns null for an unknown action type. */
export function playbookHref(actionType: string | null | undefined): string | null {
  return playbookFor(actionType) ? `/college/playbooks#${actionType}` : null;
}

export function playbookTitle(actionType: string): string {
  return playbookFor(actionType)?.title ?? actionType;
}

/** Human labels for the survey indicators a playbook is meant to move. */
export function playbookTargetLabels(playbook: Playbook): string[] {
  return playbook.targetIndicators.map((indicator) => indicatorLabel(indicator));
}
