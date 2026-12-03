/**
 * Aggregate payload builders. Every numeric cell shown to a human or returned
 * by an API is produced here, through the privacy engine.
 *
 * These functions are pure so tests can prove that no payload ever contains a
 * cell below MIN_CELL and that complementary suppression is applied.
 */

import {
  NON_CAUSAL_DISCLAIMER,
  PRIVACY_SUMMARY,
  SCALE_GATES,
  SYNTHETIC_BANNER,
} from './constants';
import {
  assertNoSmallCells,
  buildDistribution,
  countSuppressedCells,
  differenceCell,
  metricCell,
  percent,
  suppressWithTotal,
  toSafeCell,
  type BandKey,
  type Distribution,
  type RawCell,
  type SafeCell,
} from './privacy';
import { evaluateRules, type Suggestion, type SuggestionRule } from './rules';
import { AGE_BANDS, GENDERS, STREAM_GROUPS, YEAR_BANDS } from './questionBank';
import type { RawScore } from './scoring';
import type { WaveSummary } from './summary';

export type CollegeMeta = {
  id: string;
  name: string;
  districtName: string;
  enrolledCount: number;
  isComparison: boolean;
  recommendation: string | null;
};

export type WaveMeta = { id: string; label: string; status: string };

export type GateRow = { key: string; label: string; hint: string; done: boolean; evidence: string | null };

export type TargetRow = { metricKey: string; target: string };

const BAND_OPTIONS: Record<'ageBand' | 'yearBand' | 'streamGroup' | 'gender', { key: string; label: string }[]> = {
  ageBand: [
    { key: '18to20', label: '18-20' },
    { key: '21to23', label: '21-23' },
    { key: '24plus', label: '24+' },
  ],
  yearBand: [
    { key: 'y1to2', label: '1st-2nd year' },
    { key: 'y3plus', label: '3rd year or above' },
  ],
  streamGroup: [
    { key: 'science', label: 'Science / Technology' },
    { key: 'artsCommerceOther', label: 'Arts / Commerce / Other' },
  ],
  gender: GENDERS.map((key) => ({
    key,
    label:
      key === 'female' ? 'Female' : key === 'male' ? 'Male' : key === 'other' ? 'Other' : 'Prefer not to say',
  })),
};

export function cellFromScore(raw: RawScore, minCell: number, label?: string, key?: string): SafeCell {
  return metricCell(key ?? raw.key, label ?? raw.label, raw.n, raw.value, minCell);
}

function countCell(key: string, label: string, n: number, minCell: number): SafeCell {
  return toSafeCell({ key, label, n, value: n }, minCell);
}

function distributionFor(
  band: 'ageBand' | 'yearBand' | 'streamGroup',
  counts: Record<string, number>,
  totalN: number,
  minCell: number,
): Distribution {
  const options = BAND_OPTIONS[band];
  const parts: RawCell[] = options.map((option) => {
    const n = counts[option.key] ?? 0;
    return { key: `${band}.${option.key}`, label: option.label, n, value: percent(n, totalN) };
  });
  const total: RawCell = { key: `${band}.total`, label: 'All respondents', n: totalN, value: totalN };
  return buildDistribution(band, bandLabel(band), parts, minCell, total);
}

function bandLabel(band: BandKey | string): string {
  return band === 'ageBand'
    ? 'Age band'
    : band === 'yearBand'
      ? 'Year of study'
      : band === 'streamGroup'
        ? 'Stream group'
        : band === 'gender'
          ? 'Gender'
          : band;
}

export type GenderBlock =
  | { shown: true; distribution: Distribution }
  | { shown: false; reason: string; cells: SafeCell[] };

function genderBlock(summary: WaveSummary, minCell: number): GenderBlock {
  const counts = summary.distributions.gender;
  const totalN = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const options = BAND_OPTIONS.gender;
  const cells = options.map((option) => {
    const n = counts[option.key] ?? 0;
    return toSafeCell(
      { key: `gender.${option.key}`, label: option.label, n, value: percent(n, totalN) },
      minCell,
    );
  });
  const anyHidden = cells.some((cell) => cell.suppressed);
  if (anyHidden || totalN < minCell) {
    return {
      shown: false,
      reason: 'Gender breakdown is only shown when every gender group meets the minimum group size.',
      cells: [],
    };
  }
  return { shown: true, distribution: buildDistribution('gender', 'Gender', cells.map((cell) => ({
    key: cell.key,
    label: cell.label,
    n: cell.n ?? 0,
    value: cell.value,
  })), minCell, { key: 'gender.total', label: 'All respondents', n: totalN, value: totalN }) };
}

export type CampusDashboard = {
  kind: 'campus';
  banner: string;
  college: CollegeMeta;
  wave: WaveMeta;
  participation: SafeCell;
  responseCount: SafeCell;
  factorProfile: { risk: SafeCell[]; protective: SafeCell[] };
  change: {
    risk: SafeCell[];
    protective: SafeCell[];
    previous: { risk: SafeCell[]; protective: SafeCell[] };
    previousWaveLabel: string | null;
  };
  distributions: {
    ageBand: Distribution;
    yearBand: Distribution;
    streamGroup: Distribution;
    gender: GenderBlock;
  };
  trend: { label: string; responses: SafeCell; risk: SafeCell; protective: SafeCell }[];
  use: {
    delayedInitiation: SafeCell;
    anyPast30: SafeCell;
    bySubstance: SafeCell[];
    delayedByAge: SafeCell[];
  };
  dataQuality: {
    minCell: number;
    consistencyFlagRate: SafeCell;
    suppressedCells: number;
    responseCount: SafeCell;
    note: string;
  };
  suggestions: Suggestion[];
  scorecard: ScorecardRow[];
  disclaimer: string;
  privacyNotice: string;
};

export type ScorecardRow = {
  key: string;
  label: string;
  baseline: SafeCell | null;
  current: SafeCell;
  target: string;
  note?: string;
};

function targetFor(targets: TargetRow[], metricKey: string): string {
  return targets.find((target) => target.metricKey === metricKey)?.target || 'Set after T0';
}

function delayedRow(
  label: string,
  key: string,
  t0: RawScore | undefined,
  current: RawScore | undefined,
  minCell: number,
  targets: TargetRow[],
): ScorecardRow {
  return {
    key,
    label,
    baseline: t0 ? metricCell(`${key}.t0`, `${label} (T0)`, t0.n, t0.value, minCell) : null,
    current: current
      ? metricCell(key, label, current.n, current.value, minCell)
      : metricCell(key, label, 0, null, minCell),
    target: targetFor(targets, key.startsWith('delayed') ? 'delayed_initiation' : key),
    note: 'Percent of respondents with this answer.',
  };
}

export function buildScorecard(input: {
  t0: WaveSummary | null;
  current: WaveSummary;
  t0Label: string;
  currentLabel: string;
  enrolledCount: number;
  targets: TargetRow[];
  minCell: number;
}): ScorecardRow[] {
  const { t0, current, enrolledCount, targets, minCell } = input;
  const rows: ScorecardRow[] = [];

  rows.push({
    key: 'reach_participation',
    label: 'Reach and participation (% of enrolled)',
    baseline: t0
      ? metricCell('reach_participation.t0', 'Participation (T0)', t0.responses, percent(t0.responses, enrolledCount), minCell)
      : null,
    current: metricCell(
      'reach_participation',
      'Participation (current)',
      current.responses,
      percent(current.responses, enrolledCount),
      minCell,
    ),
    target: targetFor(targets, 'reach_participation'),
    note: 'Denominator is the enrolled count entered by the college.',
  });

  const delayedKeys = ['delayed_initiation', 'delayed_18to20', 'delayed_21to23', 'delayed_24plus'];
  const delayedLabels = ['Delayed initiation: never used (all)', 'Never used, age 18-20', 'Never used, age 21-23', 'Never used, age 24+'];
  const currentDelayed = [
    current.use.delayed,
    ...current.use.delayedByAge,
  ];
  const t0Delayed = t0 ? [t0.use.delayed, ...t0.use.delayedByAge] : [];
  delayedKeys.forEach((key, index) => {
    rows.push(
      delayedRow(delayedLabels[index], key, t0Delayed[index], currentDelayed[index], minCell, targets),
    );
  });

  for (const substance of current.use.bySubstance) {
    const baseline = t0?.use.bySubstance.find((row) => row.key === substance.key);
    rows.push({
      key: substance.key,
      label: `Past 30 days: any ${substance.label.toLowerCase()} use`,
      baseline: baseline
        ? metricCell(`${substance.key}.t0`, `${substance.label} (T0)`, baseline.n, baseline.value, minCell)
        : null,
      current: metricCell(substance.key, substance.label, substance.n, substance.value, minCell),
      target: targetFor(targets, 'any_use_past30'),
      note: 'Percent of respondents answering this item who reported any use.',
    });
  }

  const protectiveBaseline = t0?.overall.protective;
  rows.push({
    key: 'protective_overall',
    label: 'Overall protective factor score (higher is better)',
    baseline: protectiveBaseline
      ? metricCell('protective_overall.t0', 'Protective score (T0)', protectiveBaseline.n, protectiveBaseline.value, minCell)
      : null,
    current: metricCell(
      'protective_overall',
      'Protective score (current)',
      current.overall.protective.n,
      current.overall.protective.value,
      minCell,
    ),
    target: targetFor(targets, 'protective_overall'),
    note: 'Mean of normalised protective items, 0-100.',
  });

  const helpCell = (summary: WaveSummary | null, suffix: string): SafeCell | null => {
    if (!summary) return null;
    const comfort = summary.indicators.find((row) => row.key === 'help_comfort');
    const awareness = summary.indicators.find((row) => row.key === 'service_awareness');
    if (!comfort || !awareness) return null;
    if (comfort.value === null || awareness.value === null) {
      return metricCell(`help_access${suffix}`, 'Help access', Math.min(comfort.n, awareness.n), null, minCell);
    }
    return metricCell(
      `help_access${suffix}`,
      'Help access and 14446 awareness',
      Math.min(comfort.n, awareness.n),
      Number(((comfort.value + awareness.value) / 2).toFixed(1)),
      minCell,
    );
  };

  rows.push({
    key: 'help_access',
    label: 'Help access: comfort seeking help and 14446 awareness (higher is better)',
    baseline: helpCell(t0, '.t0'),
    current: helpCell(current, '') ?? metricCell('help_access', 'Help access', 0, null, minCell),
    target: targetFor(targets, 'help_access'),
    note: 'Average of comfort seeking help and service/helpline awareness.',
  });

  return rows;
}

export type CampusInput = {
  college: CollegeMeta;
  wave: WaveMeta;
  summary: WaveSummary;
  previous: { wave: WaveMeta; summary: WaveSummary } | null;
  trend: { label: string; summary: WaveSummary }[];
  rules: SuggestionRule[];
  targets: TargetRow[];
  t0Summary: WaveSummary | null;
  t0Label: string;
  minCell: number;
};

export function buildCampusDashboard(input: CampusInput): CampusDashboard {
  const { college, wave, summary, previous, trend, rules, targets, t0Summary, minCell } = input;

  const factorRisk = summary.factors.risk.map((row) =>
    metricCell(`risk.${row.key}`, row.label, row.n, row.value, minCell),
  );
  const factorProtective = summary.factors.protective.map((row) =>
    metricCell(`protective.${row.key}`, row.label, row.n, row.value, minCell),
  );

  const previousRisk = previous
    ? previous.summary.factors.risk.map((row) =>
        metricCell(`previous.risk.${row.key}`, row.label, row.n, row.value, minCell),
      )
    : [];
  const previousProtective = previous
    ? previous.summary.factors.protective.map((row) =>
        metricCell(`previous.protective.${row.key}`, row.label, row.n, row.value, minCell),
      )
    : [];

  const changeRisk = summary.factors.risk.map((row, index) => {
    const prev = previous?.summary.factors.risk[index];
    return differenceCell(
      factorRisk[index],
      prev ? metricCell(`risk.${prev.key}.prev`, prev.label, prev.n, prev.value, minCell) : null,
      `change.risk.${row.key}`,
      row.label,
    );
  });
  const changeProtective = summary.factors.protective.map((row, index) => {
    const prev = previous?.summary.factors.protective[index];
    return differenceCell(
      factorProtective[index],
      prev ? metricCell(`protective.${prev.key}.prev`, prev.label, prev.n, prev.value, minCell) : null,
      `change.protective.${row.key}`,
      row.label,
    );
  });

  const indicatorCells: Record<string, SafeCell> = {};
  for (const indicator of summary.indicators) {
    indicatorCells[indicator.key] = metricCell(indicator.key, indicator.label, indicator.n, indicator.value, minCell);
  }
  const suggestions = evaluateRules(rules, indicatorCells);

  const participation = metricCell(
    'participation',
    'Participation rate',
    summary.responses,
    percent(summary.responses, college.enrolledCount),
    minCell,
  );

  const dashboard: CampusDashboard = {
    kind: 'campus',
    banner: SYNTHETIC_BANNER,
    college,
    wave,
    participation,
    responseCount: countCell('responses', 'Responses this wave', summary.responses, minCell),
    factorProfile: { risk: factorRisk, protective: factorProtective },
    change: {
      risk: changeRisk,
      protective: changeProtective,
      previous: { risk: previousRisk, protective: previousProtective },
      previousWaveLabel: previous?.wave.label ?? null,
    },
    distributions: {
      ageBand: distributionFor('ageBand', summary.distributions.ageBand, summary.responses, minCell),
      yearBand: distributionFor('yearBand', summary.distributions.yearBand, summary.responses, minCell),
      streamGroup: distributionFor('streamGroup', summary.distributions.streamGroup, summary.responses, minCell),
      gender: genderBlock(summary, minCell),
    },
    trend: trend.map((item) => {
      const risk = metricCell(`trend.${item.label}.risk`, item.label, item.summary.overall.risk.n, item.summary.overall.risk.value, minCell);
      return {
        label: item.label,
        responses: countCell(`trend.${item.label}.responses`, item.label, item.summary.responses, minCell),
        risk,
        protective: metricCell(
          `trend.${item.label}.protective`,
          item.label,
          item.summary.overall.protective.n,
          item.summary.overall.protective.value,
          minCell,
        ),
      };
    }),
    use: {
      delayedInitiation: metricCell(
        'delayed_initiation',
        'Never used any substance',
        summary.use.delayed.n,
        summary.use.delayed.value,
        minCell,
      ),
      anyPast30: metricCell(
        'any_use_past30',
        'Any substance use in the past 30 days',
        summary.use.anyPast30.n,
        summary.use.anyPast30.value,
        minCell,
      ),
      bySubstance: summary.use.bySubstance.map((row) =>
        metricCell(row.key, row.label, row.n, row.value, minCell),
      ),
      delayedByAge: summary.use.delayedByAge.map((row) =>
        metricCell(`delayed.${row.key}`, `Never used, age ${row.label}`, row.n, row.value, minCell),
      ),
    },
    dataQuality: {
      minCell,
      consistencyFlagRate: metricCell('quality', 'Consistency flag rate', summary.quality.n, summary.quality.value, minCell),
      suppressedCells: 0,
      responseCount: countCell('quality.responses', 'Responses', summary.responses, minCell),
      note: 'Consistency flags mark unlikely answer patterns. They are reported, never used to silently discard responses.',
    },
    suggestions,
    scorecard: buildScorecard({
      t0: t0Summary,
      current: summary,
      t0Label: input.t0Label,
      currentLabel: wave.label,
      enrolledCount: college.enrolledCount,
      targets,
      minCell,
    }),
    disclaimer: NON_CAUSAL_DISCLAIMER,
    privacyNotice: PRIVACY_SUMMARY,
  };

  dashboard.dataQuality.suppressedCells = countSuppressedCells(dashboard);
  assertNoSmallCells(dashboard, minCell);
  return dashboard;
}

export type DistrictCollegeRow = {
  college: CollegeMeta;
  wave: WaveMeta;
  participation: SafeCell;
  responses: SafeCell;
  overallRisk: SafeCell;
  overallProtective: SafeCell;
  changeRisk: SafeCell;
  changeProtective: SafeCell;
  gatesDone: number;
  gatesTotal: number;
  scorecard: ScorecardRow[];
};

export type ComparisonRow = { metric: string; pilot: SafeCell; comparison: SafeCell; note: string };

export type DistrictDashboard = {
  kind: 'district';
  banner: string;
  district: { id: string; name: string };
  waveLabel: string;
  colleges: DistrictCollegeRow[];
  districtTotals: { responses: SafeCell; overallRisk: SafeCell; overallProtective: SafeCell; collegeCount: number };
  comparison: { available: boolean; rows: ComparisonRow[]; pilotCount: number; comparisonCount: number };
  serviceCapacity: {
    centres: {
      name: string;
      type: string;
      period: string;
      contacts: SafeCell;
      viaCollegeHandoff: SafeCell;
      followUps: SafeCell;
      isDemo: boolean;
      lastVerified: string | null;
    }[];
    totals: { contacts: SafeCell; viaCollegeHandoff: SafeCell; followUps: SafeCell } | null;
  };
  gates: { collegeId: string; collegeName: string; gates: GateRow[] }[];
  disclaimer: string;
  privacyNotice: string;
  minCell: number;
};

export type DistrictInput = {
  district: { id: string; name: string };
  waveLabel: string;
  colleges: {
    college: CollegeMeta;
    wave: WaveMeta;
    summary: WaveSummary;
    previous: WaveSummary | null;
    previousLabel: string | null;
    t0Summary: WaveSummary | null;
    t0Label: string;
    targets: TargetRow[];
    gates: { key: string; done: boolean; evidence: string | null }[];
  }[];
  tallies: {
    centreName: string;
    centreType: string;
    period: string;
    contacts: number;
    viaCollegeHandoff: number;
    followUps: number;
    isDemo: boolean;
    lastVerified: string | null;
  }[];
  minCell: number;
};

function aggregateScore(summaries: WaveSummary[], dimension: 'risk' | 'protective'): RawScore {
  const values = summaries
    .map((summary) => summary.overall[dimension])
    .filter((row) => row.value !== null && row.n > 0);
  if (values.length === 0) return { key: `agg.${dimension}`, label: dimension, n: 0, value: null };
  const value = values.reduce((sum, row) => sum + (row.value ?? 0), 0) / values.length;
  return {
    key: `agg.${dimension}`,
    label: dimension,
    n: Math.min(...values.map((row) => row.n)),
    value: Number(value.toFixed(1)),
  };
}

function meanChange(
  items: { summary: WaveSummary; previous: WaveSummary | null }[],
  dimension: 'risk' | 'protective',
): { n: number; value: number | null } {
  const diffs = items
    .filter((item) => item.previous !== null)
    .map((item) => {
      const current = item.summary.overall[dimension];
      const previous = item.previous!.overall[dimension];
      const n = Math.min(current.n, previous.n);
      return { n, diff: (current.value ?? 0) - (previous.value ?? 0) };
    })
    .filter((item) => item.n > 0);
  if (diffs.length === 0) return { n: 0, value: null };
  return {
    n: Math.min(...diffs.map((item) => item.n)),
    value: Number((diffs.reduce((sum, item) => sum + item.diff, 0) / diffs.length).toFixed(1)),
  };
}

export function buildDistrictDashboard(input: DistrictInput): DistrictDashboard {
  const { district, colleges, tallies, minCell, waveLabel } = input;

  const counts: RawCell[] = colleges.map((item) => ({
    key: `college.${item.college.id}`,
    label: item.college.name,
    n: item.summary.responses,
    value: item.summary.responses,
  }));
  const totalCount = counts.reduce((sum, cell) => sum + cell.n, 0);
  const suppressedCounts = suppressWithTotal(
    counts,
    { key: 'district.total', label: 'All pilot colleges', n: totalCount, value: totalCount },
    minCell,
  );
  const countByCollegeId = new Map(suppressedCounts.cells.map((cell) => [cell.key.replace('college.', ''), cell]));

  const rows: DistrictCollegeRow[] = colleges.map((item) => {
    const countCellValue = countByCollegeId.get(item.college.id);
    const hideRow = !countCellValue || countCellValue.suppressed;
    const suppressed = (cell: SafeCell): SafeCell =>
      hideRow
        ? { key: cell.key, label: cell.label, n: null, value: null, suppressed: true, note: 'Not shown (group too small)' }
        : cell;

    const riskRaw = item.summary.overall.risk;
    const protectiveRaw = item.summary.overall.protective;
    const currentRisk = suppressed(
      metricCell(`college.${item.college.id}.risk`, 'Overall risk (lower is better)', riskRaw.n, riskRaw.value, minCell),
    );
    const currentProtective = suppressed(
      metricCell(
        `college.${item.college.id}.protective`,
        'Overall protective (higher is better)',
        protectiveRaw.n,
        protectiveRaw.value,
        minCell,
      ),
    );
    const previousRisk = item.previous
      ? metricCell(
          `college.${item.college.id}.risk.prev`,
          'Previous overall risk',
          item.previous.overall.risk.n,
          item.previous.overall.risk.value,
          minCell,
        )
      : null;
    const previousProtective = item.previous
      ? metricCell(
          `college.${item.college.id}.protective.prev`,
          'Previous overall protective',
          item.previous.overall.protective.n,
          item.previous.overall.protective.value,
          minCell,
        )
      : null;

    return {
      college: item.college,
      wave: item.wave,
      responses: countCellValue
        ? suppressed(countCellValue)
        : { key: 'responses', label: 'Responses', n: null, value: null, suppressed: true },
      participation: suppressed(
        metricCell(
          `college.${item.college.id}.participation`,
          'Participation',
          item.summary.responses,
          percent(item.summary.responses, item.college.enrolledCount),
          minCell,
        ),
      ),
      overallRisk: currentRisk,
      overallProtective: currentProtective,
      changeRisk: differenceCell(currentRisk, previousRisk, `college.${item.college.id}.change.risk`, 'Change in risk'),
      changeProtective: differenceCell(
        currentProtective,
        previousProtective,
        `college.${item.college.id}.change.protective`,
        'Change in protective',
      ),
      gatesDone: item.gates.filter((gate) => gate.done).length,
      gatesTotal: SCALE_GATES.length,
      scorecard: buildScorecard({
        t0: item.t0Summary,
        current: item.summary,
        t0Label: item.t0Label,
        currentLabel: item.wave.label,
        enrolledCount: item.college.enrolledCount,
        targets: item.targets,
        minCell,
      }),
    };
  });

  const pilotColleges = colleges.filter((item) => !item.college.isComparison);
  const comparisonColleges = colleges.filter((item) => item.college.isComparison);

  const pilotAggregate = aggregateScore(pilotColleges.map((item) => item.summary), 'risk');
  const comparisonAggregate = aggregateScore(comparisonColleges.map((item) => item.summary), 'risk');
  const comparisonAvailable = comparisonColleges.length > 0;

  const comparisonRows: ComparisonRow[] = comparisonAvailable
    ? [
        {
          metric: 'Change in overall risk score (lower is better)',
          pilot: metricCell(
            'comparison.pilot.change.risk',
            'Pilot colleges',
            meanChange(pilotColleges, 'risk').n,
            meanChange(pilotColleges, 'risk').value,
            minCell,
          ),
          comparison: metricCell(
            'comparison.comparison.change.risk',
            'Comparison colleges',
            meanChange(comparisonColleges, 'risk').n,
            meanChange(comparisonColleges, 'risk').value,
            minCell,
          ),
          note: 'Difference between the two most recent waves.',
        },
        {
          metric: 'Change in overall protective score (higher is better)',
          pilot: metricCell(
            'comparison.pilot.change.protective',
            'Pilot colleges',
            meanChange(pilotColleges, 'protective').n,
            meanChange(pilotColleges, 'protective').value,
            minCell,
          ),
          comparison: metricCell(
            'comparison.comparison.change.protective',
            'Comparison colleges',
            meanChange(comparisonColleges, 'protective').n,
            meanChange(comparisonColleges, 'protective').value,
            minCell,
          ),
          note: 'Difference between the two most recent waves.',
        },
      ]
    : [];

  const centreCells = tallies.map((tally) => ({
    name: tally.centreName,
    type: tally.centreType,
    period: tally.period,
    isDemo: tally.isDemo,
    lastVerified: tally.lastVerified,
    contacts: metricCell(`tally.${tally.centreName}.${tally.period}.contacts`, 'Contacts received', tally.contacts, tally.contacts, minCell),
    viaCollegeHandoff: metricCell(
      `tally.${tally.centreName}.${tally.period}.via`,
      'Came via college hand-off',
      tally.viaCollegeHandoff,
      tally.viaCollegeHandoff,
      minCell,
    ),
    followUps: metricCell(
      `tally.${tally.centreName}.${tally.period}.followUps`,
      'Follow-up sessions held',
      tally.followUps,
      tally.followUps,
      minCell,
    ),
  }));

  const tallyTotal = (pick: (tally: DistrictInput['tallies'][number]) => number, key: string, label: string) => {
    const total = tallies.reduce((sum, tally) => sum + pick(tally), 0);
    return metricCell(key, label, total, total, minCell);
  };

  const dashboard: DistrictDashboard = {
    kind: 'district',
    banner: SYNTHETIC_BANNER,
    district,
    waveLabel,
    colleges: rows,
    districtTotals: {
      responses: countCell('district.responses', 'Responses across pilot colleges', totalCount, minCell),
      overallRisk: metricCell('district.risk', 'Overall risk (lower is better)', pilotAggregate.n, pilotAggregate.value, minCell),
      overallProtective: metricCell(
        'district.protective',
        'Overall protective (higher is better)',
        aggregateScore(pilotColleges.map((item) => item.summary), 'protective').n,
        aggregateScore(pilotColleges.map((item) => item.summary), 'protective').value,
        minCell,
      ),
      collegeCount: colleges.length,
    },
    comparison: {
      available: comparisonAvailable,
      rows: comparisonRows,
      pilotCount: pilotColleges.length,
      comparisonCount: comparisonColleges.length,
    },
    serviceCapacity: {
      centres: centreCells,
      totals:
        tallies.length > 0
          ? {
              contacts: tallyTotal((tally) => tally.contacts, 'tally.total.contacts', 'Contacts received'),
              viaCollegeHandoff: tallyTotal((tally) => tally.viaCollegeHandoff, 'tally.total.via', 'Came via college hand-off'),
              followUps: tallyTotal((tally) => tally.followUps, 'tally.total.followUps', 'Follow-up sessions held'),
            }
          : null,
    },
    gates: colleges.map((item) => ({
      collegeId: item.college.id,
      collegeName: item.college.name,
      gates: SCALE_GATES.map((gate) => ({
        key: gate.key,
        label: gate.label,
        hint: gate.hint,
        done: item.gates.find((row) => row.key === gate.key)?.done ?? false,
        evidence: item.gates.find((row) => row.key === gate.key)?.evidence ?? null,
      })),
    })),
    disclaimer: NON_CAUSAL_DISCLAIMER,
    privacyNotice: PRIVACY_SUMMARY,
    minCell,
  };

  assertNoSmallCells(dashboard, minCell);
  return dashboard;
}

export { SCALE_GATES } from './constants';
