'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n';

// The survey questions, question bank and both dictionaries load only after the
// student consents. The landing itself is server-rendered, so this island stays
// tiny on low-end phones.
const SurveyFlow = dynamic(() => import('./survey-flow').then((mod) => mod.SurveyFlow), {
  ssr: false,
  loading: () => <p className="py-3 text-sm text-muted">Loading survey…</p>,
});

export function ConsentStart({
  token,
  locale,
  collegeName,
  districtName,
  waveLabel,
  consentLabel,
  startLabel,
}: {
  token: string;
  locale: Locale;
  collegeName: string;
  districtName: string;
  waveLabel: string;
  consentLabel: string;
  startLabel: string;
}) {
  const [consent, setConsent] = useState(false);
  const [started, setStarted] = useState(false);

  if (started) {
    return (
      <SurveyFlow
        token={token}
        collegeName={collegeName}
        districtName={districtName}
        waveLabel={waveLabel}
        initialLocale={locale}
      />
    );
  }

  return (
    <>
      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl bg-canvas p-3" lang={locale}>
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-[#1B5E43]"
        />
        <span className="text-sm font-medium text-ink">{consentLabel}</span>
      </label>
      <Button type="button" className="mt-4 w-full" disabled={!consent} onClick={() => setStarted(true)}>
        {startLabel}
      </Button>
    </>
  );
}
