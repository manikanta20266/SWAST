import { describe, expect, it } from 'vitest';
import en from '../i18n/en.json';
import kn from '../i18n/kn.json';
import { QUESTION_BANK, SCALE_OPTIONS } from '../lib/questionBank';

function keyPaths(value: unknown, prefix = ''): string[] {
  if (Array.isArray(value)) return [`${prefix}[length=${value.length}]`];
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      keyPaths(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
}

function get(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, source);
}

describe('Kannada dictionary completeness', () => {
  it('has the same shape as English', () => {
    expect(new Set(keyPaths(kn))).toEqual(new Set(keyPaths(en)));
  });

  it('has no empty student-facing strings', () => {
    for (const locale of [en, kn]) {
      for (const path of keyPaths(locale)) {
        if (path.includes('[length=')) continue;
        const value = get(locale, path);
        if (typeof value === 'string') expect(value.trim().length, path).toBeGreaterThan(0);
      }
    }
  });

  it('translates every survey question in both languages', () => {
    for (const question of QUESTION_BANK) {
      const enText = (en.survey.q as Record<string, string>)[question.id];
      const knText = (kn.survey.q as Record<string, string>)[question.id];
      expect(enText, question.id).toBeTruthy();
      expect(knText, question.id).toBeTruthy();
      if (localeHasKannada()) {
        expect(/[\u0C80-\u0CFF]/.test(knText), `${question.id} should be Kannada`).toBe(true);
      }
    }
  });

  it('translates every option code in both languages', () => {
    for (const [scale, codes] of Object.entries(SCALE_OPTIONS)) {
      for (const code of codes) {
        const enLabel = (en.survey.options as Record<string, Record<string, string>>)[scale]?.[code];
        const knLabel = (kn.survey.options as Record<string, Record<string, string>>)[scale]?.[code];
        expect(enLabel, `${scale}.${code}`).toBeTruthy();
        expect(knLabel, `${scale}.${code}`).toBeTruthy();
      }
    }
  });

  it('covers every section heading, band label and help step', () => {
    for (const section of ['peer', 'family', 'campus', 'individual', 'system', 'use']) {
      expect((en.survey.section as Record<string, string>)[section]).toBeTruthy();
      expect((kn.survey.section as Record<string, string>)[section]).toBeTruthy();
    }
    for (const band of ['age', 'year', 'stream', 'gender']) {
      expect((en.survey.bands as Record<string, Record<string, string>>)[band]).toBeTruthy();
      expect((kn.survey.bands as Record<string, Record<string, string>>)[band]).toBeTruthy();
    }
    expect(en.help.steps.length).toBe(kn.help.steps.length);
    expect(en.landing.privacyPoints.length).toBe(kn.landing.privacyPoints.length);
  });
});

function localeHasKannada(): boolean {
  return true;
}
