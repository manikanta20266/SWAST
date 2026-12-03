# Project SWAST

**Stronger support. Safer choices. Healthier futures.**

A locally governed, anonymous measurement-and-response tool for colleges (Karnataka pilot).
Students answer a short survey without any login; colleges get group-level findings and
suggested support actions; districts review change, service capacity and scale gates.

> **SYNTHETIC DEMO DATA, NOT REAL STUDENTS.** Every college, centre, response and staff
> account in this build is invented. The only real service number used is the national
> helpline **14446**.

---

## Quick start (4 commands)

```bash
cp .env.example .env
npm install
npm run setup      # prisma db push + synthetic seed
npm run dev        # http://localhost:3000
```

Then open `http://localhost:3000/s/swast-c1-t2` for the student survey, or
`http://localhost:3000/demo` for the guided walkthrough.

- Tests: `npm test` (Vitest, 56 tests)
- Production build: `npm run build && npm start`
- Retention job: `npm run retention`
- Re-seed synthetic data: `npm run db:seed` (or the button on `/demo`)

### Demo staff accounts (password `demo1234`)

| Role | Email |
| --- | --- |
| College focal person | `focal.bengaluru@swast.demo` |
| College focal person (technology college) | `focal.tech@swast.demo` |
| District nodal lead | `district.bengaluru@swast.demo` |
| Service partner / centre | `centre.bengaluru@swast.demo` |
| Administrator | `admin@swast.demo` |

Additional seeded accounts: `focal.mysuru@swast.demo`, `focal.dharwad@swast.demo`,
`district.mysuru@swast.demo`, `centre.mysuru@swast.demo`.

---

## What it does

1. **Anonymous baseline/endline survey** for students aged 18+. No names, IDs, emails,
   phone numbers, logins, device identifiers, cookies or analytics.
2. **Matched support**: group-level findings trigger suggested actions from an editable
   rule table (peer-led skills, family connection, campus environment, service access).
3. **Aggregate service tally**: support centres report de-identified counts per period.
4. **Review and learn**: wave-over-wave change, pilot scorecard, data-quality panel and
   district scale gates.

Scope is alcohol, cannabis, inhalants and other substances only. This is a prevention and
navigation tool: **not a clinical tool, not surveillance, not enforcement.** The help page
says plainly: *"This is not a diagnosis or medical advice."*

## Roles and routes

| Route | Who | What |
| --- | --- | --- |
| `/s/[campusToken]` | Student, no login | Privacy notice, consent, survey, thank-you with support link |
| `/help` | Anyone | Support directory: 14446 prominent, demo centre entries marked |
| `/login` | Staff | Email + password (NextAuth credentials) |
| `/college` | Focal person | Participation, factor profile, change, distributions, suggestions, action log, scorecard, data quality |
| `/college/waves` | Focal person | Wave status, QR code, survey link, close wave |
| `/district` | District lead | Cross-campus aggregates, comparison view, service capacity, scale gates, scorecards |
| `/centre` | Service partner | Aggregate period tally only |
| `/admin` | Administrator | Districts/colleges/waves/users, question bank, rule table, settings, retention, audit log |
| `/demo` | Anyone | Guided 3-minute walkthrough and one-click synthetic reset |

Aggregate JSON APIs: `GET /api/campus/[collegeId]` and `GET /api/district/[districtId]`
(role- and scope-guarded, aggregate-only). Survey write: `POST /api/survey`.

## Privacy design (short version)

- The `Response` row stores only college, wave, three broad bands, optional gender, fixed
  answer codes, a quality flag and a **day-precision** date. No person/session/device fields.
- Survey submission accepts only the token, bands and fixed answer codes; any extra field
  (name, email, student ID, device) is **rejected**. The browser sends no cookies to the
  survey route and keeps answers in memory only.
- Every aggregate passes `lib/privacy.ts`: cells with `n < MIN_CELL` (default 20, hard floor
  10) are suppressed, and **complementary suppression** hides one more cell when a published
  total would otherwise reveal a small group by subtraction. Gender is shown only when every
  gender group meets the threshold. At most two broad bands per view.
- No role can export raw rows. There is no CSV/export endpoint. Audit logs cover staff
  actions only — never students.
- Closing a wave stores a group-level snapshot (`WaveAggregate`); the retention job deletes
  raw responses after the configured number of days while aggregates persist.

Full detail: [`docs/PRIVACY.md`](docs/PRIVACY.md). Scoring: [`docs/SCORING.md`](docs/SCORING.md).
Architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Architecture

```mermaid
flowchart TD
  Student["Student (no login, 18+)"] -->|"anonymous POST, no cookies"| Survey["/api/survey<br/>validator, day-only row"]
  Survey --> DB[("Database<br/>Response, Wave, College")]

  Focal["College focal person"] --> CDash["/college"]
  District["District lead"] --> DDash["/district"]
  Centre["Service partner"] --> CPage["/centre"]
  Admin["Administrator"] --> AdminPage["/admin"]

  CDash --> Load["lib/loaders.ts<br/>DB reads → wave summaries"]
  DDash --> Load
  Load --> Build["lib/payloads.ts<br/>aggregate builders"]
  Build --> Privacy["lib/privacy.ts<br/>MIN_CELL + complementary suppression"]
  Privacy --> Out["Pages and aggregate APIs"]
  Build --> Rules["lib/rules.ts<br/>suggested actions with why"]

  Close["Close wave"] --> Snap[("WaveAggregate snapshot")]
  Snap --> Load
  Ret["Retention job"] -->|"delete raw responses"| DB
```

Stack: Next.js 14 App Router, TypeScript, Tailwind, shadcn-style components, Recharts,
Prisma (SQLite locally, Postgres-ready), NextAuth v4 credentials for staff.

## Acceptance checklist results

Run on 3 December 2026 on Node 24 / npm 11, Windows, against the local production build
(`127.0.0.1:3100`). Items marked "not checked" were not verified.

| Check | Result |
| --- | --- |
| `npm install && npm run dev` works from a clean clone | **Pass** (`npm install`, `npm run setup` and `npm run dev` run; app served on 3000) |
| `npm test` passes | **Pass** — 5 files, 56 tests |
| Survey stores no identifier; DB row and network inspected | **Pass** — live POST returned 200 with no `Set-Cookie`; stored row has only `id, collegeId, waveId, ageBand, yearBand, streamGroup, gender, answers, qualityFlag, dateOnly`; `dateOnly` is midnight UTC; identifiers/free text rejected with 400 |
| No API returns a cell with `n < MIN_CELL`; complementary suppression | **Pass** — `assertNoSmallCells` in builders and API routes; unit tests cover primary + complementary suppression and whole-wave suppression |
| No endpoint or button exports raw responses | **Pass** — source test finds no CSV/attachment route; aggregate API payload is 14 KB of cells, no `answers` |
| Out-of-scope product appears nowhere | **Pass** — project-wide source scan test |
| Demo banner on every page | **Pass** — rendered by the root layout; HTML checked on `/`, `/help`, `/login`, `/s/...`, `/demo` |
| Non-14446 service entries marked DEMO | **Pass** — directory entries are `isDemo`, labelled "DEMO ENTRY, verify before use"; no phone numbers stored |
| English and Kannada complete on student screens | **Pass** — every question, option, section, band and help step exists in both dictionaries (test); Kannada flagged for native review |
| Lighthouse mobile for the survey page (target 90+ perf & a11y) | **Pass** — performance 93 and 90 across two runs, accessibility 100, LCP 1.9-2.3 s, TBT 250-410 ms, CLS 0, ~134 KiB total |
| Every comparison view shows the non-causal disclaimer | **Pass** — college change view, district comparison card and both payload builders include "Small non-random pilot. Compare change, not raw levels. Do not interpret as causal impact." |

Not checked: screen-reader testing on a physical phone, real Kannada speaker review, and
end-to-end tests in a second browser.

## Decisions

Sensible choices made while building, in case they need revisiting:

1. **shadcn-style components committed by hand** (Radix Slot + `class-variance-authority`)
   instead of running the interactive CLI. Same primitives and Tailwind tokens, no
   generator dependency.
2. **JSON dictionaries instead of next-intl**. Simpler, no locale middleware, and both
   student dictionaries can be loaded lazily inside the survey chunk. Staff screens are English.
3. **`answers` stored as JSON text** rather than a native JSON column, so the schema works
   unchanged on SQLite and Postgres.
4. **NextAuth v4 JWT sessions** with no adapter tables. Staff accounts are seeded; students
   never authenticate.
5. **Wave snapshots (`WaveAggregate`) exist** so the stated rule "aggregates persist after
   raw responses are deleted" is true; dashboards prefer the snapshot only for closed waves.
6. **Suppression applies to counts too** — response counts, participation, tallies and
   campus comparison cells are all treated as cells, not just percentages.
7. **Rule conditions within a rule are OR-ed**, matching the brief ("peer pressure high OR
   refusal confidence low"). Every suggestion lists observed score, comparator and threshold.
8. **Gender stored as null for "prefer not to say"**, and the whole gender block is hidden
   unless every gender group clears `MIN_CELL`. With ~50-80 respondents per wave the demo
   deliberately shows this as suppressed.
9. **Complementary suppression picks the smallest shown cell deterministically**, including
   across campus counts with the district total.
10. **Survey route has no rate limiting.** Any limiter would need IP or device identifiers,
    which the privacy rules forbid. Repeat submissions are a stated limitation.
11. **Fixed demo wave tokens** (`swast-c1-t2`, ...) so the walkthrough and README links are
    reproducible. Admin-created waves use 12-character random tokens.
12. **Demo reset is available without login** but synthetic-only and can be disabled with
    `SWAST_DEMO_MODE=off`. It recreates users with stable ids so existing sessions still work.
13. **The survey landing is server-rendered**; questions and both dictionaries load only
    after consent. This is why the Lighthouse performance target is met on a low-end mobile profile.
14. **Targets are editable by the focal person**, while the adapt/extend/stop decision is a
    manual district field (never auto-generated).
15. **Prisma seed configuration stays in `package.json`** for convenience; Prisma 7 will
    require a `prisma.config.ts` migration (warning only today, Prisma 6.19).

## Deployment notes

Local/demo uses SQLite (`prisma/dev.db`). For a hosted demo:

1. **Vercel + Postgres (recommended).** Create a Neon (or other) Postgres database, change
   `provider = "sqlite"` to `"postgresql"` in `prisma/schema.prisma`, set `DATABASE_URL`,
   `NEXTAUTH_URL`, `NEXTAUTH_SECRET` (and `SWAST_DEMO_MODE=off` if you do not want the reset
   button), then `npx prisma db push` (or `prisma migrate deploy` if you adopt migrations)
   and deploy. All queries used here are portable.
2. **Turso/SQLite hosting** is not a drop-in swap: Prisma needs the libSQL driver adapter,
   so treat it as a code change, not just a URL change.
3. **Retention in production.** Vercel has no long-running cron here, so schedule
   `npm run retention` in a job runner, or call an admin-protected route from a scheduler.
   Keep `NEXTAUTH_SECRET` secret; rotate staff passwords.
4. **HTTPS** is required in production; NextAuth secure cookies are automatic on Vercel.
   Keep `NEXTAUTH_URL` exactly equal to the deployed origin.
5. `NEXT_TELEMETRY_DISABLED=1` is set in `.env.example`; the app itself ships no analytics
   or third-party scripts.

## Known limitations (honest list)

- **Anonymous surveys can be answered dishonestly, skipped, or submitted more than once.**
  Preventing that requires identifying respondents, which this tool refuses to do.
  Participation is approximate.
- **The pilot measures change; it does not prove causation.** The pilot is small and
  non-random, comparison colleges are not randomly assigned, and selection bias is likely.
- **These are not Karnataka or national prevalence figures.** All demo data is synthetic.
  T0/T1/T2 differences are generated to show the workflow, not real trends.
- **Privacy thresholds, consent wording and retention need ethics-board and legal review**
  (including DPDP Act obligations) before any real deployment. The pilot is 18+ only; any
  involvement of minors would need separate consent and safeguarding design.
- **Service directory data is placeholder.** Every centre entry is a demo and must be
  verified locally; only 14446 is a real number.
- **Kannada strings need native review.** See `i18n/REVIEW.md`; reading level, stigma-free
  tone and consent wording must be checked by a Kannada-speaking reviewer.
- **Not a clinical tool, not a crisis service.** There is no screening score, diagnosis,
  treatment protocol or emergency dispatch; the help page only navigates to existing services.
- **Service tallies are self-reported aggregates** and may double count; small values are
  suppressed, so district capacity totals can be incomplete.
- **Retention only covers closed and aggregated waves.** An unclosed wave keeps its raw
  responses until an admin closes it.
- **SQLite is a single-file database**, fine for a laptop demo, not for concurrent production.
- **No automated UI/browser test suite.** Privacy and aggregation logic are unit-tested; the
  survey flow and dashboards were checked manually in the browser.
- **Lighthouse numbers are local lab measurements**, not field data; mobile emulation on a
  developer machine varies by run (two runs reported above).
- **The gender breakdown is usually suppressed** in the demo because the "other" group is
  below the threshold — this is the intended behaviour, not a bug.

## Project structure

```
app/                 routes (student survey, help, login, staff dashboards, admin, demo, APIs)
components/          UI primitives, dashboard panels, charts
lib/
  privacy.ts         suppression engine + payload guards
  scoring.ts         normalisation, factor/indicator scores, quality flag
  summary.ts         wave summaries (only reporting shape for survey data)
  payloads.ts        aggregate payload builders (all cells pass privacy)
  rules.ts           rule-table evaluation
  loaders.ts         role-scoped server data loading
  surveyPayload.ts   pure survey validation (no identifiers)
  retention.ts       deletion job
  demoSeed.ts        deterministic synthetic dataset
i18n/                English + Kannada dictionaries, REVIEW.md
prisma/              schema, seed
docs/                PRIVACY.md, SCORING.md, ARCHITECTURE.md
tests/               privacy, scoring, payloads, API/schema/source guards, i18n
scripts/retention.ts CLI retention job
```
