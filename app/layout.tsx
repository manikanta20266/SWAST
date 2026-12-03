import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { DemoBanner } from '@/components/demo-banner';
import { SiteHeader } from '@/components/site-header';
import { HELPLINE, NOT_DIAGNOSIS } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Project SWAST — anonymous youth substance-use prevention pilot',
  description:
    'A locally governed, anonymous measurement-and-response tool for colleges. Synthetic demo data; not a clinical or surveillance tool.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        <DemoBanner />
        <SiteHeader />
        <main id="main">{children}</main>
        <footer className="mt-16 border-t border-line bg-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted">
            <p className="max-w-3xl">
              Project SWAST is a prevention and navigation tool for colleges. It is{' '}
              <strong className="text-ink">not a clinical tool</strong>, not a surveillance tool and not an enforcement
              tool. {NOT_DIAGNOSIS}
            </p>
            <p>
              Support: national helpline{' '}
              <a className="font-semibold text-primary" href={`tel:${HELPLINE}`}>
                {HELPLINE}
              </a>
              . Please read the{' '}
              <Link className="font-semibold text-primary" href="/help">
                support page
              </Link>{' '}
              for what is and is not available.
            </p>
            <p className="text-xs">
              Synthetic demo build. No analytics, no third-party trackers, no advertising. Survey answers are stored
              without names, logins or device identifiers.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
