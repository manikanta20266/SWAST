'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import en from '@/i18n/en.json';
import kn from '@/i18n/kn.json';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { Dictionary, Locale } from '@/i18n';
import {
  AGE_BANDS,
  GENDERS,
  QUESTION_BANK,
  SCALE_OPTIONS,
  STREAM_GROUPS,
  SURVEY_SECTIONS,
  YEAR_BANDS,
  questionsForSection,
  type QuestionDef,
} from '@/lib/questionBank';
import { NOT_DIAGNOSIS } from '@/lib/constants';

type Bands = { ageBand: string; yearBand: string; streamGroup: string; gender: string };
type Status = 'survey' | 'thanks' | 'error';

const DICTIONARIES: Record<Locale, Dictionary> = { en, kn: kn as unknown as Dictionary };
const TOTAL_STEPS = SURVEY_SECTIONS.length + 1;

const BAND_OPTIONS = {
  ageBand: [...AGE_BANDS],
  yearBand: [...YEAR_BANDS],
  streamGroup: [...STREAM_GROUPS],
  gender: [...GENDERS],
};

function Choice({
  name,
  value,
  checked,
  onChange,
  label,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <label
      className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-left text-base font-medium text-ink transition-colors ${
        checked ? 'border-2 border-primary bg-primary-soft' : 'border-line bg-white hover:border-primary/50'
      }`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="h-5 w-5 shrink-0 accent-[#1B5E43]"
      />
      <span>{label}</span>
    </label>
  );
}

function QuestionBlock({
  question,
  dict,
  value,
  onAnswer,
}: {
  question: QuestionDef;
  dict: Dictionary;
  value: string | undefined;
  onAnswer: (code: string) => void;
}) {
  const questionText = (dict.survey.q as unknown as Record<string, string>)[question.id] ?? question.id;
  const optionGroups = dict.survey.options as unknown as Record<string, Record<string, string>>;
  const options = SCALE_OPTIONS[question.scale].map((code) => ({
    code,
    label: optionGroups[question.scale]?.[code] ?? code,
  }));

  return (
    <fieldset className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <legend className="px-1 text-base font-semibold text-ink">{questionText}</legend>
      <div className="mt-3 space-y-2">
        {options.map((option) => (
          <Choice
            key={option.code}
            name={question.id}
            value={option.code}
            checked={value === option.code}
            onChange={onAnswer}
            label={option.label}
          />
        ))}
        {question.sensitive ? (
          <button
            type="button"
            onClick={() => onAnswer('pns')}
            aria-pressed={value === 'pns'}
            className={`min-h-11 w-full rounded-xl border px-3 py-2 text-sm font-semibold ${
              value === 'pns'
                ? 'border-2 border-primary bg-primary-soft text-primary-dark'
                : 'border-dashed border-line bg-white text-muted hover:border-primary/50'
            }`}
          >
            {dict.common.preferNotToSay}
          </button>
        ) : null}
      </div>
    </fieldset>
  );
}

export function SurveyFlow({
  token,
  collegeName,
  districtName,
  waveLabel,
  initialLocale,
}: {
  token: string;
  collegeName: string;
  districtName: string;
  waveLabel: string;
  initialLocale: Locale;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const dict = DICTIONARIES[locale];
  const [status, setStatus] = useState<Status>('survey');
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [bands, setBands] = useState<Bands>({ ageBand: '', yearBand: '', streamGroup: '', gender: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const section = step > 0 ? SURVEY_SECTIONS[step - 1] : null;
  const sectionQuestions = useMemo(() => (section ? questionsForSection(section.key) : []), [section]);
  const progress = Math.round((step / TOTAL_STEPS) * 100);

  function setBand(key: keyof Bands, value: string) {
    setBands((current) => ({ ...current, [key]: value }));
    setError('');
  }

  function answer(id: string, code: string) {
    setAnswers((current) => ({ ...current, [id]: code }));
    setError('');
  }

  function validateStep(): boolean {
    if (step === 0) {
      if (!bands.ageBand || !bands.yearBand || !bands.streamGroup) {
        setError(dict.common.requiredError);
        return false;
      }
      return true;
    }
    const missing = sectionQuestions.filter((question) => question.required && !answers[question.id]);
    if (missing.length > 0) {
      setError(dict.common.requiredError);
      return false;
    }
    return true;
  }

  function next() {
    if (!validateStep()) return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setStep((current) => Math.min(TOTAL_STEPS - 1, current + 1));
  }

  function back() {
    setError('');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setStep((current) => Math.max(0, current - 1));
  }

  async function submit() {
    if (!validateStep()) return;
    setSubmitting(true);
    setError('');
    const known = new Set(QUESTION_BANK.map((question) => question.id));
    const payloadAnswers = Object.fromEntries(
      Object.entries(answers).filter(([id, code]) => known.has(id) && code.length > 0),
    );
    try {
      const response = await fetch('/api/survey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Never send cookies: the survey route must not see a session.
        credentials: 'omit',
        cache: 'no-store',
        body: JSON.stringify({
          campusToken: token,
          ageBand: bands.ageBand,
          yearBand: bands.yearBand,
          streamGroup: bands.streamGroup,
          gender: bands.gender || null,
          answers: payloadAnswers,
        }),
      });
      if (!response.ok) {
        setStatus('error');
        return;
      }
      setStatus('thanks');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      setStatus('error');
    } finally {
      setSubmitting(false);
    }
  }

  if (status === 'thanks') {
    return (
      <div className="mx-auto max-w-xl px-4 py-10">
        <Card>
          <CardContent className="space-y-4 pt-6">
            <h1 className="text-2xl font-bold">{dict.thanks.title}</h1>
            <p className="text-base text-body">{dict.thanks.body}</p>
            <div className="rounded-xl border border-primary/25 bg-primary-soft p-4">
              <h2 className="text-base font-semibold text-primary-dark">{dict.thanks.supportTitle}</h2>
              <p className="mt-1 text-sm text-body">{dict.thanks.supportBody}</p>
              <Button asChild className="mt-3">
                <Link href="/help" className="no-underline">
                  {dict.thanks.supportCta}
                </Link>
              </Button>
            </div>
            <p className="text-xs text-muted">{dict.thanks.disclaimer}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-xl px-4 py-10">
        <Card>
          <CardContent className="space-y-4 pt-6">
            <h1 className="text-xl font-bold">{dict.thanks.errorTitle}</h1>
            <p className="text-sm text-body">{dict.thanks.errorBody}</p>
            <Button type="button" onClick={() => setStatus('survey')}>
              {dict.thanks.retry}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-muted">
          {collegeName} · {waveLabel}
        </p>
        <div role="group" aria-label={dict.common.language} className="flex gap-1">
          {(['en', 'kn'] as Locale[]).map((key) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={locale === key ? 'default' : 'outline'}
              aria-pressed={locale === key}
              onClick={() => setLocale(key)}
              lang={key}
            >
              {key === 'en' ? 'English' : 'ಕನ್ನಡ'}
            </Button>
          ))}
        </div>
      </div>

      <div className="mb-4 mt-3">
        <div className="flex items-center justify-between text-xs font-semibold text-muted">
          <span>
            {dict.survey.sectionProgress
              .replace('{current}', String(step + 1))
              .replace('{total}', String(TOTAL_STEPS))}
          </span>
          <span>{progress}%</span>
        </div>
        <div
          className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label={dict.survey.sectionProgress
            .replace('{current}', String(step + 1))
            .replace('{total}', String(TOTAL_STEPS))}
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(4, progress)}%` }} />
        </div>
      </div>

      <h1 className="text-xl font-bold sm:text-2xl" lang={locale}>
        {step === 0 ? dict.survey.aboutTitle : dict.survey.section[section!.key]}
      </h1>
      {step === 0 ? (
        <p className="mt-1 text-sm text-muted" lang={locale}>
          {dict.survey.aboutNote}
        </p>
      ) : null}
      {section?.key === 'use' ? (
        <p className="mt-1 text-sm text-muted" lang={locale}>
          {dict.survey.useNote}
        </p>
      ) : null}
      {section && sectionQuestions.some((question) => question.sensitive) && section.key !== 'use' ? (
        <p className="mt-1 text-sm text-muted" lang={locale}>
          {dict.survey.sensitiveNote}
        </p>
      ) : null}

      <div className="mt-4 space-y-4">
        {step === 0 ? (
          <>
            <fieldset className="rounded-2xl border border-line bg-white p-4">
              <legend className="px-1 text-base font-semibold">{dict.survey.ageQuestion}</legend>
              <div className="mt-3 space-y-2">
                {BAND_OPTIONS.ageBand.map((code) => (
                  <Choice
                    key={code}
                    name="ageBand"
                    value={code}
                    checked={bands.ageBand === code}
                    onChange={(value) => setBand('ageBand', value)}
                    label={dict.survey.bands.age[code as keyof typeof dict.survey.bands.age]}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset className="rounded-2xl border border-line bg-white p-4">
              <legend className="px-1 text-base font-semibold">{dict.survey.yearQuestion}</legend>
              <div className="mt-3 space-y-2">
                {BAND_OPTIONS.yearBand.map((code) => (
                  <Choice
                    key={code}
                    name="yearBand"
                    value={code}
                    checked={bands.yearBand === code}
                    onChange={(value) => setBand('yearBand', value)}
                    label={dict.survey.bands.year[code as keyof typeof dict.survey.bands.year]}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset className="rounded-2xl border border-line bg-white p-4">
              <legend className="px-1 text-base font-semibold">{dict.survey.streamQuestion}</legend>
              <div className="mt-3 space-y-2">
                {BAND_OPTIONS.streamGroup.map((code) => (
                  <Choice
                    key={code}
                    name="streamGroup"
                    value={code}
                    checked={bands.streamGroup === code}
                    onChange={(value) => setBand('streamGroup', value)}
                    label={dict.survey.bands.stream[code as keyof typeof dict.survey.bands.stream]}
                  />
                ))}
              </div>
            </fieldset>
            <fieldset className="rounded-2xl border border-line bg-white p-4">
              <legend className="px-1 text-base font-semibold">
                {dict.survey.genderQuestion} <span className="text-sm font-normal text-muted">({dict.common.optional})</span>
              </legend>
              <div className="mt-3 space-y-2">
                {BAND_OPTIONS.gender.map((code) => (
                  <Choice
                    key={code}
                    name="gender"
                    value={code}
                    checked={bands.gender === code}
                    onChange={(value) => setBand('gender', value)}
                    label={dict.survey.bands.gender[code as keyof typeof dict.survey.bands.gender]}
                  />
                ))}
              </div>
            </fieldset>
          </>
        ) : (
          sectionQuestions.map((question) => (
            <QuestionBlock
              key={question.id}
              question={question}
              dict={dict}
              value={answers[question.id]}
              onAnswer={(code) => answer(question.id, code)}
            />
          ))
        )}
      </div>

      {error ? (
        <Alert variant="warning" className="mt-4">
          {error}
        </Alert>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-3">
        {step > 0 ? (
          <Button type="button" variant="outline" onClick={back}>
            {dict.common.back}
          </Button>
        ) : null}
        {step < TOTAL_STEPS - 1 ? (
          <Button type="button" onClick={next} className="flex-1">
            {dict.common.next}
          </Button>
        ) : (
          <Button type="button" onClick={submit} disabled={submitting} className="flex-1">
            {submitting ? dict.common.submitting : dict.common.submit}
          </Button>
        )}
      </div>
      <p className="mt-4 text-center text-xs text-muted">{NOT_DIAGNOSIS}</p>
    </div>
  );
}
