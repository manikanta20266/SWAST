'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Dictionary, Locale } from '@/i18n';
import { HELPLINE } from '@/lib/constants';

type Entry = {
  id: string;
  name: string;
  type: string;
  district: string;
  lastVerified: string | null;
  isDemo: boolean;
};

export function HelpContent({ dictionaries, entries }: { dictionaries: Record<Locale, Dictionary>; entries: Entry[] }) {
  const [locale, setLocale] = useState<Locale>('en');
  const dict = dictionaries[locale];
  const isKn = locale === 'kn';

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl" lang={locale}>
          {dict.help.title}
        </h1>
        <div role="group" aria-label={dict.common.language} className="flex gap-2">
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

      <p className="mt-3 text-base text-body" lang={locale}>
        {dict.help.intro}
      </p>

      <Card className="mt-6 border-primary/30 bg-primary-soft/60">
        <CardHeader>
          <CardTitle lang={locale}>{dict.help.helplineTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-body" lang={locale}>
            {dict.help.helplineBody}
          </p>
          <Button asChild size="lg">
            <a href={`tel:${HELPLINE}`} className="no-underline">
              <Phone aria-hidden="true" className="h-5 w-5" />
              {dict.help.call}
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle lang={locale}>{dict.help.stepsTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3">
            {(dict.help.steps as string[]).map((step, index) => (
              <li key={step} className="flex gap-3 text-sm" lang={locale}>
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-dark"
                >
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <section className="mt-8" aria-labelledby="directory-title">
        <h2 id="directory-title" className="text-xl font-bold" lang={locale}>
          {dict.help.directoryTitle}
        </h2>
        <p className="mt-1 text-sm text-muted" lang={locale}>
          {dict.help.directoryNote}
        </p>
        <div className="mt-3 space-y-3">
          {entries.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-sm text-muted" lang={locale}>
                {dict.help.empty}
              </CardContent>
            </Card>
          ) : (
            entries.map((entry) => (
              <Card key={entry.id}>
                <CardContent className="flex flex-col gap-2 pt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-ink">{entry.name}</h3>
                    {entry.isDemo ? (
                      <Badge variant="warning" lang={isKn ? 'kn' : 'en'}>
                        {dict.help.demoEntry}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted">
                    {entry.district} · {entry.type}
                  </p>
                  <p className="text-xs text-muted">
                    {dict.help.verified}: {entry.lastVerified ?? '—'}
                  </p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>

      <div className="mt-8 rounded-xl border border-line bg-white p-4 text-sm text-body">
        <p lang={locale}>{dict.help.disclaimer}</p>
        <p className="mt-2 text-xs text-muted">{dict.help.disclaimer}</p>
      </div>

      <div className="mt-6">
        <Link className="text-sm font-semibold text-primary underline underline-offset-4" href="/" lang={locale}>
          {dict.help.backHome}
        </Link>
      </div>
    </div>
  );
}
