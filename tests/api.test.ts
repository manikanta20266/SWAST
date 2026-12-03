import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { QUESTION_BANK } from '../lib/questionBank';
import { validateSurveySubmission } from '../lib/surveyPayload';

const ACTIVE = new Set(QUESTION_BANK.map((question) => question.id));

function validAnswers(): Record<string, string> {
  const answers: Record<string, string> = {};
  for (const question of QUESTION_BANK) {
    if (!question.required) continue;
    if (question.scale === 'firstUse') continue;
    answers[question.id] = question.scale === 'frequency' || question.scale === 'friends' ? '2' : '3';
  }
  return answers;
}

function submission(overrides: Record<string, unknown> = {}) {
  return {
    campusToken: 'swast-c1-t2',
    ageBand: '18to20',
    yearBand: 'y1to2',
    streamGroup: 'science',
    gender: 'preferNotToSay',
    answers: validAnswers(),
    ...overrides,
  };
}

describe('survey submission validator', () => {
  it('accepts a complete anonymous submission', () => {
    const result = validateSurveySubmission(submission(), ACTIVE);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.answers.use_alcohol_30d).toBeUndefined();
      expect(Object.keys(result.data)).toEqual([
        'campusToken',
        'ageBand',
        'yearBand',
        'streamGroup',
        'gender',
        'answers',
      ]);
    }
  });

  it('rejects every individual identifier field', () => {
    for (const field of ['name', 'email', 'phone', 'studentId', 'rollNumber', 'deviceId', 'sessionId', 'ip', 'timestamp']) {
      const result = validateSurveySubmission(submission({ [field]: 'x' }), ACTIVE);
      expect(result.ok, field).toBe(false);
      if (!result.ok) expect(result.error).toContain('unexpected field');
    }
  });

  it('rejects unknown questions and free-text answers', () => {
    const unknown = validateSurveySubmission(
      submission({ answers: { ...validAnswers(), free_text_comment: 'anything' } }),
      ACTIVE,
    );
    expect(unknown.ok).toBe(false);

    const freeText = validateSurveySubmission(
      submission({ answers: { ...validAnswers(), ind_stress: 'I feel terrible' } }),
      ACTIVE,
    );
    expect(freeText.ok).toBe(false);
  });

  it('rejects prefer-not-to-say on a non-sensitive item', () => {
    const result = validateSurveySubmission(
      submission({ answers: { ...validAnswers(), peer_support: 'pns' } }),
      ACTIVE,
    );
    expect(result.ok).toBe(false);
  });

  it('rejects incomplete surveys and invalid bands', () => {
    const incompleteAnswers = { ...validAnswers() };
    delete incompleteAnswers.ind_coping;
    expect(validateSurveySubmission(submission({ answers: incompleteAnswers }), ACTIVE).ok).toBe(false);
    expect(validateSurveySubmission(submission({ ageBand: '17' }), ACTIVE).ok).toBe(false);
    expect(validateSurveySubmission(submission({ ageBand: '14to17' }), ACTIVE).ok).toBe(false);
    expect(validateSurveySubmission(submission({ yearBand: 'phd' }), ACTIVE).ok).toBe(false);
    expect(validateSurveySubmission(submission({ gender: 'unknown' }), ACTIVE).ok).toBe(false);
    expect(validateSurveySubmission(submission({ campusToken: '' }), ACTIVE).ok).toBe(false);
  });

  it('rejects deactivated questions', () => {
    const result = validateSurveySubmission(submission(), new Set(['peer_support']));
    expect(result.ok).toBe(false);
  });
});

describe('schema privacy', () => {
  const schema = readFileSync('prisma/schema.prisma', 'utf8');
  const responseBlock = schema.match(/model Response \{([\s\S]*?)\n\}/)?.[1] ?? '';
  const fields = responseBlock
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('//') && !line.startsWith('@@'))
    .map((line) => line.split(/\s+/)[0]);

  it('keeps only college, wave, broad bands, answers, flag and day precision', () => {
    expect(new Set(fields)).toEqual(
      new Set([
        'id',
        'collegeId',
        'college',
        'waveId',
        'wave',
        'ageBand',
        'yearBand',
        'streamGroup',
        'gender',
        'answers',
        'qualityFlag',
        'dateOnly',
      ]),
    );
  });

  it('has no person, session, device, network or contact fields', () => {
    for (const banned of ['user', 'session', 'device', 'ip', 'email', 'phone', 'name', 'cookie', 'agent', 'referral']) {
      expect(responseBlock.toLowerCase()).not.toMatch(new RegExp(`\\b${banned}\\w*\\s+[A-Z]`));
    }
    expect(responseBlock).not.toMatch(/\bcreatedAt\b/);
  });

  it('keeps the response independent of any person relation', () => {
    expect(responseBlock).not.toContain('User');
    expect(responseBlock).not.toContain('Session');
    expect(responseBlock).not.toContain('Device');
  });
});

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const SOURCE_FILES = [
  ...walk('app'),
  ...walk('components'),
  ...walk('lib'),
  ...walk('i18n'),
  ...walk('docs'),
  'prisma/schema.prisma',
  'prisma/seed.ts',
  'README.md',
]
  .filter((file) => existsSync(file))
  .filter((file) => /\.(ts|tsx|json|md|prisma)$/.test(file));

describe('no raw exports and no forbidden scope', () => {
  it('has no CSV, spreadsheet or attachment export anywhere', () => {
    for (const file of walk('app')) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).not.toMatch(/text\/csv/i);
      expect(source, file).not.toMatch(/Content-Disposition/i);
      expect(source, file).not.toMatch(/application\/vnd\./i);
      expect(source, file).not.toMatch(/\.csv['"`]/i);
    }
  });

  it('never returns survey answers from an API route', () => {
    for (const file of walk('app/api')) {
      if (!file.endsWith('route.ts')) continue;
      const source = readFileSync(file, 'utf8');
      const isSurveyWrite = file.includes('api\\survey') || file.includes('api/survey');
      if (source.includes('answers')) {
        expect(isSurveyWrite, `${file} must not handle answers`).toBe(true);
        expect(source).toContain('validateSurveySubmission');
      }
    }
  });

  it('keeps the out-of-scope product absent from code, seed, UI and docs', () => {
    for (const file of SOURCE_FILES) {
      const source = readFileSync(file, 'utf8').toLowerCase();
      expect(source, file).not.toContain('tobacco');
      expect(source, file).not.toContain('nicotine');
    }
  });

  it('uses supportive, stigma-free language', () => {
    for (const file of SOURCE_FILES) {
      const source = readFileSync(file, 'utf8').toLowerCase();
      expect(source, file).not.toMatch(/\baddicts?\b/);
      expect(source, file).not.toMatch(/\boffenders?\b/);
      expect(source, file).not.toMatch(/\bcaught\b/);
    }
  });

  it('keeps the synthetic-data banner and disclaimers in the shared constants', () => {
    const constants = readFileSync('lib/constants.ts', 'utf8');
    expect(constants).toContain('SYNTHETIC DEMO DATA, NOT REAL STUDENTS');
    expect(constants).toContain('Small non-random pilot');
    expect(constants).toContain('do not interpret as causal impact'.replace('do not', 'Do not'));
    expect(constants).toContain('This is not a diagnosis or medical advice.');
    expect(constants).toContain('14446');
  });
});
