/**
 * Server-side loaders. They read aggregate inputs from the database and hand
 * them to the pure payload builders, which apply the privacy engine.
 * Nothing in this file returns individual rows to a page or API.
 */

import { prisma } from './db';
import { getSettings } from './settings';
import { parseSummary, summariseWave, type WaveSummary } from './summary';
import { toResponseRow } from './rows';
import { buildCampusDashboard, buildDistrictDashboard, type CampusDashboard, type CampusInput } from './payloads';
import { parseConditions, type SuggestionRule } from './rules';
import { SCALE_GATES } from './constants';
import { metricCell } from './privacy';
import type { WaveIndicatorScores } from './outcomes';

type WaveRecord = {
  id: string;
  label: string;
  status: string;
  aggregate: { payload: string } | null;
  _count: { responses: number };
};

const RESPONSE_SELECT = {
  ageBand: true,
  yearBand: true,
  streamGroup: true,
  gender: true,
  answers: true,
  qualityFlag: true,
} as const;

export async function summaryForWave(wave: WaveRecord): Promise<WaveSummary> {
  // A stored snapshot is authoritative only for a closed wave; an open wave is
  // always recomputed so new responses appear immediately.
  if (wave.status !== 'OPEN' && wave.aggregate) {
    const stored = parseSummary(wave.aggregate.payload);
    if (stored) return stored;
  }
  const rows = await prisma.response.findMany({ where: { waveId: wave.id }, select: RESPONSE_SELECT });
  return summariseWave(rows.map(toResponseRow));
}

export async function loadRules(): Promise<SuggestionRule[]> {
  const rules = await prisma.ruleTableEntry.findMany({ orderBy: { order: 'asc' } });
  return rules.map((rule) => ({
    id: rule.id,
    actionType: rule.actionType,
    title: rule.title,
    body: rule.body,
    conditions: parseConditions(rule.conditions),
    enabled: rule.enabled,
    order: rule.order,
  }));
}

function pickWave(waves: WaveRecord[], label?: string): WaveRecord | null {
  if (waves.length === 0) return null;
  if (label) {
    const match = waves.find((wave) => wave.label === label);
    if (match) return match;
  }
  const open = [...waves].reverse().find((wave) => wave.status === 'OPEN');
  return open ?? waves[waves.length - 1];
}

export async function loadCollegeDashboard(
  collegeId: string,
  waveLabel?: string,
): Promise<{
  dashboard: CampusDashboard;
  waves: { label: string; status: string }[];
  minCell: number;
  waveScores: WaveIndicatorScores[];
} | null> {
  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    include: { district: { select: { name: true } } },
  });
  if (!college) return null;

  const settings = await getSettings();
  const waves = await prisma.wave.findMany({
    where: { collegeId },
    orderBy: { label: 'asc' },
    include: { aggregate: { select: { payload: true } }, _count: { select: { responses: true } } },
  });
  const current = pickWave(waves, waveLabel);
  if (!current) return null;

  const index = waves.findIndex((wave) => wave.id === current.id);
  const previous = index > 0 ? waves[index - 1] : null;
  const t0 = waves.find((wave) => wave.label === 'T0') ?? null;

  const summaries = new Map<string, WaveSummary>();
  for (const wave of waves) {
    summaries.set(wave.id, await summaryForWave(wave));
  }

  const targets = await prisma.scorecardTarget.findMany({ where: { collegeId }, select: { metricKey: true, target: true } });

  const input: CampusInput = {
    college: {
      id: college.id,
      name: college.name,
      districtName: college.district.name,
      enrolledCount: college.enrolledCount,
      isComparison: college.isComparison,
      recommendation: college.recommendation,
    },
    wave: { id: current.id, label: current.label, status: current.status },
    summary: summaries.get(current.id) ?? summariseWave([]),
    previous:
      previous && summaries.get(previous.id)
        ? {
            wave: { id: previous.id, label: previous.label, status: previous.status },
            summary: summaries.get(previous.id)!,
          }
        : null,
    trend: waves.map((wave) => ({ label: wave.label, summary: summaries.get(wave.id) ?? summariseWave([]) })),
    rules: await loadRules(),
    targets,
    t0Summary: t0 ? summaries.get(t0.id) ?? null : null,
    t0Label: 'T0',
    minCell: settings.minCell,
  };

  // Indicator cells per wave, in the same privacy-filtered shape the payload
  // builders return. Ordered as loaded (oldest to newest) so the outcome loop
  // can compare an action's baseline with the latest later wave.
  const waveScores: WaveIndicatorScores[] = waves.map((wave) => {
    const summary = summaries.get(wave.id) ?? summariseWave([]);
    return {
      waveLabel: wave.label,
      status: wave.status,
      cells: Object.fromEntries(
        summary.indicators.map((indicator) => [
          indicator.key,
          metricCell(indicator.key, indicator.label, indicator.n, indicator.value, settings.minCell),
        ]),
      ),
    };
  });

  return {
    dashboard: buildCampusDashboard(input),
    waves: waves.map((wave) => ({ label: wave.label, status: wave.status })),
    minCell: settings.minCell,
    waveScores,
  };
}

export async function loadCollegeWaves(collegeId: string) {
  const settings = await getSettings();
  const waves = await prisma.wave.findMany({
    where: { collegeId },
    orderBy: { label: 'asc' },
    include: { _count: { select: { responses: true } } },
  });
  return {
    minCell: settings.minCell,
    waves: waves.map((wave) => ({
      id: wave.id,
      label: wave.label,
      status: wave.status,
      token: wave.token,
      openedAt: wave.openedAt,
      closedAt: wave.closedAt,
      responses: wave._count.responses,
      responsesSuppressed: wave._count.responses < settings.minCell,
    })),
  };
}

export async function loadDistrictDashboard(districtId: string, waveLabel?: string) {
  const district = await prisma.district.findUnique({ where: { id: districtId }, select: { id: true, name: true } });
  if (!district) return null;
  const settings = await getSettings();

  const colleges = await prisma.college.findMany({
    where: { districtId },
    orderBy: { name: 'asc' },
    include: {
      district: { select: { name: true } },
      waves: {
        orderBy: { label: 'asc' },
        include: { aggregate: { select: { payload: true } }, _count: { select: { responses: true } } },
      },
      gates: true,
      targets: true,
    },
  });

  // Choose a shared wave label: the most advanced open wave across the district.
  const labels = colleges.flatMap((college) =>
    college.waves.filter((wave) => wave.status === 'OPEN').map((wave) => wave.label),
  );
  const sharedLabel = waveLabel ?? labels.sort().at(-1) ?? 'T2';

  const inputs = [];
  for (const college of colleges) {
    const current = pickWave(college.waves, sharedLabel);
    if (!current) continue;
    const index = college.waves.findIndex((wave) => wave.id === current.id);
    const previous = index > 0 ? college.waves[index - 1] : null;
    const t0 = college.waves.find((wave) => wave.label === 'T0') ?? null;

    inputs.push({
      college: {
        id: college.id,
        name: college.name,
        districtName: college.district.name,
        enrolledCount: college.enrolledCount,
        isComparison: college.isComparison,
        recommendation: college.recommendation,
      },
      wave: { id: current.id, label: current.label, status: current.status },
      summary: await summaryForWave(current),
      previous: previous ? await summaryForWave(previous) : null,
      previousLabel: previous?.label ?? null,
      t0Summary: t0 ? await summaryForWave(t0) : null,
      t0Label: 'T0',
      targets: college.targets.map((target) => ({ metricKey: target.metricKey, target: target.target })),
      gates: SCALE_GATES.map((gate) => {
        const row = college.gates.find((status) => status.gateKey === gate.key);
        return { key: gate.key, done: row?.done ?? false, evidence: row?.evidence ?? null };
      }),
    });
  }

  const tallies = await prisma.serviceTally.findMany({
    where: { centre: { districtId } },
    include: { centre: { select: { name: true, type: true, isDemo: true, lastVerified: true } } },
    orderBy: [{ period: 'desc' }, { centre: { name: 'asc' } }],
  });

  const dashboard = buildDistrictDashboard({
    district,
    waveLabel: sharedLabel,
    colleges: inputs,
    tallies: tallies.map((tally) => ({
      centreName: tally.centre.name,
      centreType: tally.centre.type,
      period: tally.period,
      contacts: tally.contacts,
      viaCollegeHandoff: tally.viaCollegeHandoff,
      followUps: tally.followUps,
      isDemo: tally.centre.isDemo,
      lastVerified: tally.centre.lastVerified ? tally.centre.lastVerified.toISOString().slice(0, 10) : null,
    })),
    minCell: settings.minCell,
  });

  return {
    dashboard,
    waveLabel: sharedLabel,
    recommendations: colleges.map((college) => ({
      id: college.id,
      name: college.name,
      recommendation: college.recommendation,
      note: college.recommendationNote,
      gatesDone: college.gates.filter((gate) => gate.done).length,
    })),
  };
}

export async function loadCentreTallies(centreId: string) {
  const settings = await getSettings();
  const centre = await prisma.serviceDirectoryEntry.findUnique({
    where: { id: centreId },
    select: { id: true, name: true, type: true, district: { select: { name: true } } },
  });
  if (!centre) return null;
  const tallies = await prisma.serviceTally.findMany({
    where: { centreId },
    orderBy: { period: 'desc' },
  });
  return { centre, tallies, minCell: settings.minCell };
}
