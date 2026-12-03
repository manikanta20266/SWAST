import Link from 'next/link';
import en from '@/i18n/en.json';
import kn from '@/i18n/kn.json';
import { getDictionary, normaliseLocale } from '@/i18n';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/db';
import { NOT_DIAGNOSIS } from '@/lib/constants';
import { ConsentStart } from './consent-start';

export const dynamic = 'force-dynamic';

function Notice({
  title,
  titleKn,
  body,
  bodyKn,
  collegeName,
}: {
  title: string;
  titleKn: string;
  body: string;
  bodyKn: string;
  collegeName?: string;
}) {
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <Card>
        <CardContent className="space-y-4 pt-6">
          {collegeName ? <p className="text-sm font-semibold text-primary">{collegeName}</p> : null}
          <h1 className="text-2xl font-bold" lang="en">
            {title}
          </h1>
          <p className="text-sm text-body" lang="en">
            {body}
          </p>
          <hr className="border-line" />
          <h2 className="text-xl font-bold" lang="kn">
            {titleKn}
          </h2>
          <p className="text-sm text-body" lang="kn">
            {bodyKn}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild>
              <Link href="/help" className="no-underline">
                Support / ಸಹಾಯ
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/" className="no-underline">
                Home / ಮುಖಪುಟ
              </Link>
            </Button>
          </div>
          <p className="text-xs text-muted">{NOT_DIAGNOSIS}</p>
        </CardContent>
      </Card>
    </div>
  );
}

export default async function CampusSurveyPage({
  params,
  searchParams,
}: {
  params: { campusToken: string };
  searchParams: { lang?: string };
}) {
  const wave = await prisma.wave.findUnique({
    where: { token: params.campusToken },
    include: { college: { include: { district: true } } },
  });

  if (!wave) {
    return (
      <Notice
        title={en.landing.invalidTitle}
        titleKn={kn.landing.invalidTitle}
        body={en.landing.invalidBody}
        bodyKn={kn.landing.invalidBody}
      />
    );
  }

  if (wave.status !== 'OPEN') {
    return (
      <Notice
        title={en.landing.closedTitle}
        titleKn={kn.landing.closedTitle}
        body={en.landing.closedBody}
        bodyKn={kn.landing.closedBody}
        collegeName={wave.college.name}
      />
    );
  }

  const locale = normaliseLocale(searchParams.lang);
  const dict = getDictionary(locale);

  return (
    <div className="mx-auto max-w-xl px-4 py-6 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-primary">{dict.landing.kicker}</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl" lang={locale}>
            {wave.college.name}
          </h1>
          <p className="text-sm text-muted">
            {wave.college.district.name} · {wave.label}
          </p>
        </div>
        <div role="group" aria-label={dict.common.language} className="flex gap-1">
          {(['en', 'kn'] as const).map((key) => (
            <Button key={key} asChild size="sm" variant={locale === key ? 'default' : 'outline'}>
              <Link
                href={{ pathname: `/s/${wave.token}`, query: { lang: key } }}
                aria-current={locale === key ? 'page' : undefined}
                className="no-underline"
                lang={key}
              >
                {key === 'en' ? 'English' : 'ಕನ್ನಡ'}
              </Link>
            </Button>
          ))}
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <h2 className="text-lg font-semibold" lang={locale}>
          {dict.landing.privacyTitle}
        </h2>
        <ul className="mt-3 space-y-2">
          {(dict.landing.privacyPoints as string[]).map((point) => (
            <li key={point} className="flex gap-2 text-sm" lang={locale}>
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-muted" lang={locale}>
          {dict.landing.scopeNote}
        </p>
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <h2 className="text-lg font-semibold" lang={locale}>
          {dict.landing.consentTitle}
        </h2>
        <p className="mt-2 text-sm text-body" lang={locale}>
          {dict.landing.consentBody}
        </p>
        <ConsentStart
          token={wave.token}
          locale={locale}
          collegeName={wave.college.name}
          districtName={wave.college.district.name}
          waveLabel={wave.label}
          consentLabel={dict.landing.consentCheckbox}
          startLabel={dict.landing.start}
        />
        <p className="mt-3 text-center text-xs text-muted">
          <Link href="/help" className="font-semibold text-primary underline underline-offset-4" lang={locale}>
            {dict.landing.helpLink}
          </Link>
        </p>
      </div>
      <p className="mt-4 text-center text-xs text-muted">{NOT_DIAGNOSIS}</p>
    </div>
  );
}
