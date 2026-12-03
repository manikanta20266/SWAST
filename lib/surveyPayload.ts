/**
 * Pure validation for the anonymous survey submission.
 *
 * By construction this accepts only: a campus token, three broad bands, an
 * optional gender code and fixed answer codes from the question bank. It has no
 * field for a name, student ID, email, phone number, device, session, timing or
 * IP, and any extra top-level field is rejected rather than ignored.
 */

import {
  AGE_BANDS,
  GENDERS,
  QUESTION_MAP,
  SCALE_OPTIONS,
  STREAM_GROUPS,
  YEAR_BANDS,
} from './questionBank';

export type SurveySubmission = {
  campusToken: string;
  ageBand: string;
  yearBand: string;
  streamGroup: string;
  gender: string | null;
  answers: Record<string, string>;
};

export type ValidationResult =
  | { ok: true; data: SurveySubmission }
  | { ok: false; error: string };

const ALLOWED_FIELDS = new Set(['campusToken', 'ageBand', 'yearBand', 'streamGroup', 'gender', 'answers']);

export function validateSurveySubmission(raw: unknown, activeIds: Set<string>): ValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'invalid body' };
  const data = raw as Record<string, unknown>;

  for (const field of Object.keys(data)) {
    if (!ALLOWED_FIELDS.has(field)) {
      return { ok: false, error: `unexpected field: ${field}` };
    }
  }

  const token = typeof data.campusToken === 'string' ? data.campusToken.trim() : '';
  if (!token || token.length > 80) return { ok: false, error: 'invalid campus token' };

  const { ageBand, yearBand, streamGroup, gender } = data;
  if (typeof ageBand !== 'string' || !AGE_BANDS.includes(ageBand as (typeof AGE_BANDS)[number])) {
    return { ok: false, error: 'invalid age band' };
  }
  if (typeof yearBand !== 'string' || !YEAR_BANDS.includes(yearBand as (typeof YEAR_BANDS)[number])) {
    return { ok: false, error: 'invalid year band' };
  }
  if (typeof streamGroup !== 'string' || !STREAM_GROUPS.includes(streamGroup as (typeof STREAM_GROUPS)[number])) {
    return { ok: false, error: 'invalid stream group' };
  }
  if (gender !== null && gender !== undefined && gender !== '') {
    if (typeof gender !== 'string' || !GENDERS.includes(gender as (typeof GENDERS)[number])) {
      return { ok: false, error: 'invalid gender' };
    }
  }

  if (!data.answers || typeof data.answers !== 'object' || Array.isArray(data.answers)) {
    return { ok: false, error: 'invalid answers' };
  }

  const answers: Record<string, string> = {};
  for (const [id, value] of Object.entries(data.answers as Record<string, unknown>)) {
    const question = QUESTION_MAP[id];
    if (!question || !activeIds.has(id)) return { ok: false, error: `unknown question: ${id}` };
    if (typeof value !== 'string') return { ok: false, error: `invalid answer for ${id}` };
    if (value === 'pns') {
      if (!question.sensitive) return { ok: false, error: `prefer-not-to-say not allowed for ${id}` };
      answers[id] = value;
      continue;
    }
    if (!SCALE_OPTIONS[question.scale].includes(value)) return { ok: false, error: `invalid answer code for ${id}` };
    answers[id] = value;
  }

  const missing = Object.values(QUESTION_MAP).filter(
    (question) => activeIds.has(question.id) && question.required && !answers[question.id],
  );
  if (missing.length > 0) return { ok: false, error: 'incomplete survey' };

  return {
    ok: true,
    data: {
      campusToken: token,
      ageBand,
      yearBand,
      streamGroup,
      gender: gender === 'preferNotToSay' || !gender ? null : (gender as string),
      answers,
    },
  };
}
