import type { ResponseRow } from './scoring';

type StoredResponse = {
  ageBand: string;
  yearBand: string;
  streamGroup: string;
  gender: string | null;
  answers: string;
  qualityFlag: boolean;
};

export function parseAnswers(json: string): Record<string, string> {
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
        .slice(0, 60),
    );
  } catch {
    return {};
  }
}

export function toResponseRow(row: StoredResponse): ResponseRow {
  return {
    ageBand: row.ageBand,
    yearBand: row.yearBand,
    streamGroup: row.streamGroup,
    gender: row.gender,
    answers: parseAnswers(row.answers),
    qualityFlag: row.qualityFlag,
  };
}
