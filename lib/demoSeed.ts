/**
 * Synthetic demo dataset.
 *
 * Everything here is invented. College and centre names are marked (DEMO), no
 * real service phone numbers or addresses are used, and the only real number in
 * the app is the national helpline 14446.
 *
 * The generator is deterministic (fixed seed) so the demo looks the same on
 * every reset, and it deliberately creates one small group (17 responses) and a
 * small age band so small-cell suppression can be demonstrated.
 */

import bcrypt from 'bcryptjs';
import type { PrismaClient } from '@prisma/client';
import { QUESTION_BANK } from './questionBank';
import { computeQualityFlag, type AnswerMap, type ResponseRow } from './scoring';
import { summariseWave } from './summary';
import type { RuleCondition } from './rules';

/* ------------------------------------------------------------------ */
/* Deterministic randomness                                            */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/* ------------------------------------------------------------------ */
/* Plans                                                               */
/* ------------------------------------------------------------------ */

type DistrictPlan = { id: string; name: string };

const DISTRICTS: DistrictPlan[] = [
  { id: 'dist-bengaluru', name: 'Bengaluru Urban' },
  { id: 'dist-mysuru', name: 'Mysuru' },
  { id: 'dist-dharwad', name: 'Dharwad' },
];

type WavePlan = {
  label: 'T0' | 'T1' | 'T2';
  count: number;
  meanRisk: number;
  token: string;
  openedAt: string;
  closedAt: string | null;
  aggregatedAt: string | null;
  dateFrom: string;
  dateTo: string;
};

type CollegePlan = {
  id: string;
  name: string;
  districtId: string;
  enrolledCount: number;
  isComparison: boolean;
  waves: WavePlan[];
};

const WAVE_DATES = {
  T0: { openedAt: '2026-03-02', closedAt: '2026-03-20', dateFrom: '2026-03-02', dateTo: '2026-03-19' },
  T1: { openedAt: '2026-07-06', closedAt: '2026-07-24', dateFrom: '2026-07-06', dateTo: '2026-07-23' },
  T2: { openedAt: '2026-11-16', closedAt: null, dateFrom: '2026-11-16', dateTo: '2026-11-30' },
};

function wave(
  collegeKey: string,
  label: 'T0' | 'T1' | 'T2',
  count: number,
  meanRisk: number,
): WavePlan {
  const dates = WAVE_DATES[label];
  return {
    label,
    count,
    meanRisk,
    token: `swast-${collegeKey}-${label.toLowerCase()}`,
    openedAt: dates.openedAt,
    closedAt: dates.closedAt,
    aggregatedAt: dates.closedAt ? dates.closedAt : null,
    dateFrom: dates.dateFrom,
    dateTo: dates.dateTo,
  };
}

const COLLEGES: CollegePlan[] = [
  {
    id: 'col-sahyadri',
    name: 'Sahyadri Arts and Science College (DEMO)',
    districtId: 'dist-bengaluru',
    enrolledCount: 640,
    isComparison: false,
    waves: [wave('c1', 'T0', 78, 0.58), wave('c1', 'T1', 74, 0.5), wave('c1', 'T2', 66, 0.42)],
  },
  {
    id: 'col-cauvery',
    name: 'Cauvery Institute of Technology (DEMO)',
    districtId: 'dist-bengaluru',
    enrolledCount: 520,
    isComparison: false,
    waves: [wave('c2', 'T0', 62, 0.55), wave('c2', 'T1', 60, 0.49), wave('c2', 'T2', 58, 0.44)],
  },
  {
    id: 'col-mysuru-health',
    name: 'Mysuru Public Health College (DEMO)',
    districtId: 'dist-mysuru',
    enrolledCount: 410,
    isComparison: false,
    waves: [wave('c3', 'T0', 55, 0.6), wave('c3', 'T1', 51, 0.54), wave('c3', 'T2', 48, 0.48)],
  },
  {
    id: 'col-deccan',
    name: 'Deccan Commerce College (DEMO)',
    districtId: 'dist-mysuru',
    enrolledCount: 470,
    isComparison: true,
    waves: [wave('c4', 'T0', 58, 0.53), wave('c4', 'T1', 55, 0.53), wave('c4', 'T2', 52, 0.52)],
  },
  {
    id: 'col-dharwad-social',
    name: 'Dharwad Social Science College (DEMO)',
    districtId: 'dist-dharwad',
    enrolledCount: 300,
    isComparison: false,
    // The T2 group is intentionally tiny (17 responses) to show suppression.
    waves: [wave('c5', 'T0', 46, 0.52), wave('c5', 'T1', 44, 0.5), wave('c5', 'T2', 17, 0.47)],
  },
  {
    id: 'col-north-karnataka',
    name: 'North Karnataka Institute (DEMO)',
    districtId: 'dist-dharwad',
    enrolledCount: 360,
    isComparison: true,
    waves: [wave('c6', 'T0', 54, 0.5), wave('c6', 'T1', 52, 0.51), wave('c6', 'T2', 49, 0.52)],
  },
];

/* ------------------------------------------------------------------ */
/* Survey answer generation                                            */
/* ------------------------------------------------------------------ */

function generateAnswers(risk: number, random: () => number): AnswerMap {
  const answers: AnswerMap = {};

  for (const item of QUESTION_BANK) {
    if (item.factor === 'consistency' || item.factor === 'use') continue;
    if (item.sensitive && random() < 0.04) {
      answers[item.id] = 'pns';
      continue;
    }
    const noise = (random() - 0.5) * 1.2;
    const level = clamp(Math.round(4 * (0.78 * risk + 0.22 * random()) + noise), 0, 4);
    if (item.scale === 'frequency' || item.scale === 'friends') {
      answers[item.id] = String(item.direction === 'risk' ? level : 4 - level);
    } else {
      answers[item.id] = String(item.direction === 'risk' ? level + 1 : 5 - level);
    }
  }

  // Two paired consistency items (forward + reverse wording).
  const base = 1 + Math.floor(random() * 5);
  const contradictory = random() < 0.07;
  answers.consistency_plan_a = String(contradictory ? 5 : base);
  answers.consistency_plan_b = String(contradictory ? 5 : 6 - base);

  const base2 = 1 + Math.floor(random() * 5);
  const contradictory2 = random() < 0.06;
  answers.consistency_refuse_a = String(contradictory2 ? 5 : base2);
  answers.consistency_refuse_b = String(contradictory2 ? 5 : 6 - base2);

  // Optional substance items.
  if (random() < 0.06) {
    answers.use_age_first_band = 'pns';
  } else if (random() < 0.9 - risk * 0.6) {
    answers.use_age_first_band = 'never';
  } else {
    const roll = random();
    answers.use_age_first_band = roll < 0.15 ? 'u15' : roll < 0.6 ? 'b15to17' : 'a18';
  }

  const substances: { id: string; base: number }[] = [
    { id: 'use_alcohol_30d', base: 0.55 },
    { id: 'use_cannabis_30d', base: 0.3 },
    { id: 'use_inhalants_30d', base: 0.18 },
    { id: 'use_other_30d', base: 0.22 },
  ];
  for (const substance of substances) {
    if (random() < 0.06) {
      answers[substance.id] = 'pns';
      continue;
    }
    const anyUseProbability = Math.max(0, risk - 0.25) * substance.base * 1.4;
    if (random() < anyUseProbability) {
      answers[substance.id] = String(clamp(1 + Math.floor(random() * random() * 4), 1, 4));
    } else {
      answers[substance.id] = '0';
    }
  }

  return answers;
}

function generateResponses(
  collegeId: string,
  waveId: string,
  plan: WavePlan,
  random: () => number,
): { row: ResponseRow; dateOnly: Date }[] {
  const count = plan.count;
  const ageQuota: Record<string, number> = {
    '18to20': Math.round(count * 0.42),
    '21to23': 0,
    '24plus': Math.max(2, Math.round(count * 0.14)),
  };
  ageQuota['21to23'] = count - ageQuota['18to20'] - ageQuota['24plus'];

  const ages: string[] = [];
  for (const [band, quota] of Object.entries(ageQuota)) {
    for (let i = 0; i < Math.max(0, quota); i += 1) ages.push(band);
  }
  while (ages.length < count) ages.push('21to23');
  ages.length = count;

  const yearQuota = Math.round(count * 0.45);
  const genderQuota = {
    female: Math.round(count * 0.45),
    male: Math.round(count * 0.46),
    other: Math.max(1, Math.round(count * 0.02)),
  };
  const preferCount = Math.max(0, count - genderQuota.female - genderQuota.male - genderQuota.other);

  const start = new Date(`${plan.dateFrom}T00:00:00.000Z`).getTime();
  const end = new Date(`${plan.dateTo}T00:00:00.000Z`).getTime();
  const days = Math.max(1, Math.round((end - start) / 86_400_000));

  return Array.from({ length: count }, (_, index) => {
    const risk = clamp(plan.meanRisk + (random() - 0.5) * 0.42, 0.04, 0.96);
    const answers = generateAnswers(risk, random);
    const row: ResponseRow = {
      ageBand: ages[index % ages.length] ?? '21to23',
      yearBand: index < yearQuota ? 'y3plus' : 'y1to2',
      streamGroup: random() < 0.45 ? 'science' : 'artsCommerceOther',
      gender:
        index < genderQuota.female
          ? 'female'
          : index < genderQuota.female + genderQuota.male
            ? 'male'
            : index < genderQuota.female + genderQuota.male + genderQuota.other
              ? 'other'
              : preferCount > 0
                ? 'preferNotToSay'
                : null,
      answers,
      qualityFlag: computeQualityFlag(answers),
    };
    const dateOnly = new Date(start + Math.floor(random() * (days + 1)) * 86_400_000);
    return { row, dateOnly };
  });
}

/* ------------------------------------------------------------------ */
/* Rule table seed                                                     */
/* ------------------------------------------------------------------ */

export const DEMO_RULES: {
  id: string;
  actionType: string;
  title: string;
  body: string;
  conditions: RuleCondition[];
  order: number;
}[] = [
  {
    id: 'rule-peer-led-skills',
    actionType: 'peer_led_skills',
    title: 'Peer-led skills',
    body: 'Trained peer sessions on coping, social norms and confidential help-seeking. Suggested because peer pressure looks high or refusal confidence looks low in this group.',
    conditions: [
      { indicator: 'peer_pressure', direction: 'risk', comparator: 'GTE', threshold: 55 },
      { indicator: 'refusal_confidence', direction: 'protective', comparator: 'LTE', threshold: 55 },
    ],
    order: 1,
  },
  {
    id: 'rule-family-connection',
    actionType: 'family_connection',
    title: 'Family connection',
    body: 'Opt-in family sessions and simple communication activities. Suggested because family communication or support looks low in this group.',
    conditions: [{ indicator: 'family_communication', direction: 'protective', comparator: 'LTE', threshold: 55 }],
    order: 2,
  },
  {
    id: 'rule-campus-environment',
    actionType: 'campus_environment',
    title: 'Campus environment',
    body: 'Rules review, event safeguards and a clear staff response pathway. Suggested because access looks easy, unsafe events are reported, or policy awareness looks low.',
    conditions: [
      { indicator: 'campus_access', direction: 'risk', comparator: 'GTE', threshold: 55 },
      { indicator: 'campus_safety', direction: 'risk', comparator: 'GTE', threshold: 50 },
      { indicator: 'campus_policy', direction: 'protective', comparator: 'LTE', threshold: 55 },
    ],
    order: 3,
  },
  {
    id: 'rule-service-access',
    actionType: 'service_access',
    title: 'Service access',
    body: 'Warm hand-off to existing counselling and treatment services, plus visible information about the national helpline 14446. Suggested because comfort seeking help or service awareness looks low.',
    conditions: [
      { indicator: 'help_comfort', direction: 'protective', comparator: 'LTE', threshold: 55 },
      { indicator: 'service_awareness', direction: 'protective', comparator: 'LTE', threshold: 55 },
    ],
    order: 4,
  },
];

/* ------------------------------------------------------------------ */
/* Staff accounts                                                      */
/* ------------------------------------------------------------------ */

export const DEMO_PASSWORD = 'demo1234';

const DEMO_USERS = [
  { id: 'user-admin', email: 'admin@swast.demo', name: 'State programme admin', role: 'ADMIN', collegeId: null, districtId: null, centreId: null },
  { id: 'user-focal-1', email: 'focal.bengaluru@swast.demo', name: 'Bengaluru focal person', role: 'FOCAL', collegeId: 'col-sahyadri', districtId: 'dist-bengaluru', centreId: null },
  { id: 'user-focal-2', email: 'focal.tech@swast.demo', name: 'Bengaluru focal person (technology college)', role: 'FOCAL', collegeId: 'col-cauvery', districtId: 'dist-bengaluru', centreId: null },
  { id: 'user-focal-3', email: 'focal.mysuru@swast.demo', name: 'Mysuru focal person', role: 'FOCAL', collegeId: 'col-mysuru-health', districtId: 'dist-mysuru', centreId: null },
  { id: 'user-focal-4', email: 'focal.dharwad@swast.demo', name: 'Dharwad focal person', role: 'FOCAL', collegeId: 'col-dharwad-social', districtId: 'dist-dharwad', centreId: null },
  { id: 'user-district-1', email: 'district.bengaluru@swast.demo', name: 'Bengaluru Urban nodal lead', role: 'DISTRICT', collegeId: null, districtId: 'dist-bengaluru', centreId: null },
  { id: 'user-district-2', email: 'district.mysuru@swast.demo', name: 'Mysuru nodal lead', role: 'DISTRICT', collegeId: null, districtId: 'dist-mysuru', centreId: null },
  { id: 'user-centre-1', email: 'centre.bengaluru@swast.demo', name: 'Bengaluru support centre', role: 'CENTRE', collegeId: null, districtId: 'dist-bengaluru', centreId: 'centre-b1' },
  { id: 'user-centre-2', email: 'centre.mysuru@swast.demo', name: 'Mysuru support centre', role: 'CENTRE', collegeId: null, districtId: 'dist-mysuru', centreId: 'centre-m1' },
];

const DIRECTORY = [
  { id: 'centre-b1', name: 'District Counselling Centre, Bengaluru Urban (DEMO)', type: 'district-centre', districtId: 'dist-bengaluru', notes: 'DEMO ENTRY, verify before use. Placeholder walk-in counselling centre.' },
  { id: 'centre-b2', name: 'Youth Support Centre, Bengaluru Urban (DEMO)', type: 'district-centre', districtId: 'dist-bengaluru', notes: 'DEMO ENTRY, verify before use. Placeholder youth support centre.' },
  { id: 'centre-m1', name: 'District Counselling Centre, Mysuru (DEMO)', type: 'district-centre', districtId: 'dist-mysuru', notes: 'DEMO ENTRY, verify before use. Placeholder walk-in counselling centre.' },
  { id: 'centre-m2', name: 'College Support Cell, Mysuru (DEMO)', type: 'college-cell', districtId: 'dist-mysuru', notes: 'DEMO ENTRY, verify before use. Placeholder college support cell.' },
  { id: 'centre-d1', name: 'District Counselling Centre, Dharwad (DEMO)', type: 'district-centre', districtId: 'dist-dharwad', notes: 'DEMO ENTRY, verify before use. Placeholder walk-in counselling centre.' },
  { id: 'centre-d2', name: 'Youth Support Centre, Dharwad (DEMO)', type: 'district-centre', districtId: 'dist-dharwad', notes: 'DEMO ENTRY, verify before use. Placeholder youth support centre.' },
];

const TARGET_KEYS = [
  'reach_participation',
  'delayed_initiation',
  'any_use_past30',
  'protective_overall',
  'help_access',
];

/* ------------------------------------------------------------------ */
/* Seed                                                                */
/* ------------------------------------------------------------------ */

export async function seedDemoData(prisma: PrismaClient) {
  const random = mulberry32(20261203);

  await prisma.auditLog.deleteMany();
  await prisma.serviceTally.deleteMany();
  await prisma.actionLog.deleteMany();
  await prisma.gateStatus.deleteMany();
  await prisma.scorecardTarget.deleteMany();
  await prisma.waveAggregate.deleteMany();
  await prisma.response.deleteMany();
  await prisma.wave.deleteMany();
  await prisma.user.deleteMany();
  await prisma.college.deleteMany();
  await prisma.serviceDirectoryEntry.deleteMany();
  await prisma.district.deleteMany();
  await prisma.question.deleteMany();
  await prisma.ruleTableEntry.deleteMany();
  await prisma.settings.deleteMany();

  await prisma.settings.create({ data: { id: 1, minCell: 20, retentionDays: 180 } });

  await prisma.question.createMany({
    data: QUESTION_BANK.map((item) => ({
      id: item.id,
      factor: item.factor,
      section: item.section,
      type: item.scale === 'firstUse' ? 'band' : 'scale',
      scale: item.scale,
      direction: item.direction,
      order: item.order,
      required: item.required,
      sensitive: item.sensitive,
      active: true,
    })),
  });

  await prisma.ruleTableEntry.createMany({
    data: DEMO_RULES.map((rule) => ({
      id: rule.id,
      actionType: rule.actionType,
      title: rule.title,
      body: rule.body,
      conditions: JSON.stringify(rule.conditions),
      enabled: true,
      order: rule.order,
    })),
  });

  await prisma.district.createMany({ data: DISTRICTS });

  await prisma.serviceDirectoryEntry.createMany({
    data: DIRECTORY.map((entry, index) => ({
      ...entry,
      isDemo: true,
      phone: null,
      lastVerified: new Date(Date.UTC(2026, 9, 12 + index)),
    })),
  });

  await prisma.college.createMany({
    data: COLLEGES.map((college) => ({
      id: college.id,
      name: college.name,
      districtId: college.districtId,
      enrolledCount: college.enrolledCount,
      isComparison: college.isComparison,
    })),
  });

  await prisma.wave.createMany({
    data: COLLEGES.flatMap((college) =>
      college.waves.map((plan) => ({
        id: `${college.id}-${plan.label.toLowerCase()}`,
        collegeId: college.id,
        label: plan.label,
        status: plan.closedAt ? 'CLOSED' : 'OPEN',
        token: plan.token,
        openedAt: new Date(`${plan.openedAt}T00:00:00.000Z`),
        closedAt: plan.closedAt ? new Date(`${plan.closedAt}T00:00:00.000Z`) : null,
        aggregatedAt: plan.aggregatedAt ? new Date(`${plan.aggregatedAt}T00:00:00.000Z`) : null,
      })),
    ),
  });

  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  await prisma.user.createMany({
    data: DEMO_USERS.map((user) => ({ ...user, passwordHash })),
  });

  for (const college of COLLEGES) {
    for (const plan of college.waves) {
      const waveId = `${college.id}-${plan.label.toLowerCase()}`;
      const generated = generateResponses(college.id, waveId, plan, random);

      await prisma.response.createMany({
        data: generated.map(({ row, dateOnly }) => ({
          collegeId: college.id,
          waveId,
          ageBand: row.ageBand,
          yearBand: row.yearBand,
          streamGroup: row.streamGroup,
          gender: row.gender,
          answers: JSON.stringify(row.answers),
          qualityFlag: row.qualityFlag,
          dateOnly,
        })),
      });

      if (plan.closedAt) {
        const summary = summariseWave(generated.map((item) => item.row));
        await prisma.waveAggregate.create({
          data: {
            waveId,
            payload: JSON.stringify(summary),
            computedAt: new Date(`${plan.aggregatedAt ?? plan.closedAt}T12:00:00.000Z`),
            computedBy: 'demo-seed',
          },
        });
      }
    }
  }

  // Action log examples (support-focused, no individual data).
  await prisma.actionLog.createMany({
    data: [
      {
        collegeId: 'col-sahyadri',
        actionType: 'peer_led_skills',
        description: 'Ran two peer-led sessions on saying no and where to get confidential help.',
        scheduledFor: new Date('2026-08-12T00:00:00.000Z'),
        status: 'DONE',
        notes: 'Session plan adapted from the suggested action. Attendance counted only as a group number.',
      },
      {
        collegeId: 'col-sahyadri',
        actionType: 'service_access',
        description: 'Put helpline 14446 and the campus support cell details on notice boards and the student portal.',
        scheduledFor: new Date('2026-11-25T00:00:00.000Z'),
        status: 'IN_PROGRESS',
        notes: 'Focal person checking the wording with the counsellor before printing.',
      },
      {
        collegeId: 'col-mysuru-health',
        actionType: 'family_connection',
        description: 'Opt-in family communication session planned for the next parent meeting.',
        scheduledFor: new Date('2026-12-10T00:00:00.000Z'),
        status: 'PLANNED',
        notes: 'Opt-in only; no household details collected.',
      },
    ],
  });

  // Scale-gate examples for two pilot colleges.
  await prisma.gateStatus.createMany({
    data: [
      { collegeId: 'col-sahyadri', gateKey: 'need', done: true, evidence: 'T0 findings reviewed with the student welfare committee on 2026-04-02.' },
      { collegeId: 'col-sahyadri', gateKey: 'services', done: true, evidence: 'Counsellor and district centre confirmed a confidential referral pathway.' },
      { collegeId: 'col-sahyadri', gateKey: 'privacy', done: true, evidence: 'Consent and small-cell rules reviewed by the college ethics contact.' },
      { collegeId: 'col-sahyadri', gateKey: 'participation', done: true, evidence: 'T1 participation above the agreed working level.' },
      { collegeId: 'col-mysuru-health', gateKey: 'need', done: true, evidence: 'T0 findings discussed with staff; family communication prioritised.' },
      { collegeId: 'col-dharwad-social', gateKey: 'need', done: true, evidence: 'T0 findings reviewed; T2 participation is too small to interpret.' },
    ],
  });

  await prisma.scorecardTarget.createMany({
    data: COLLEGES.flatMap((college) =>
      TARGET_KEYS.map((metricKey) => ({
        collegeId: college.id,
        metricKey,
        target: 'Set after T0',
      })),
    ),
  });

  // Aggregate service tallies (counts only).
  await prisma.serviceTally.createMany({
    data: [
      { centreId: 'centre-b1', period: '2026-09', contacts: 64, viaCollegeHandoff: 23, followUps: 31 },
      { centreId: 'centre-b1', period: '2026-10', contacts: 71, viaCollegeHandoff: 29, followUps: 38 },
      { centreId: 'centre-b2', period: '2026-10', contacts: 42, viaCollegeHandoff: 12, followUps: 19 },
      { centreId: 'centre-m1', period: '2026-09', contacts: 38, viaCollegeHandoff: 11, followUps: 16 },
      { centreId: 'centre-m1', period: '2026-10', contacts: 44, viaCollegeHandoff: 15, followUps: 21 },
      { centreId: 'centre-d1', period: '2026-10', contacts: 14, viaCollegeHandoff: 5, followUps: 9 },
    ],
  });

  await prisma.auditLog.create({
    data: {
      actorId: 'user-admin',
      actorRole: 'ADMIN',
      action: 'demo.seed',
      entity: 'Dataset',
      meta: JSON.stringify({ responses: COLLEGES.reduce((sum, c) => sum + c.waves.reduce((s, w) => s + w.count, 0), 0) }),
    },
  });

  return {
    districts: DISTRICTS.length,
    colleges: COLLEGES.length,
    responses: COLLEGES.reduce((sum, college) => sum + college.waves.reduce((s, w) => s + w.count, 0), 0),
  };
}
