# Architecture

## Stack

- Next.js 14 App Router, React 18, TypeScript
- Tailwind CSS with shadcn-style components (Radix Slot + class-variance-authority)
- Recharts for factor and trend charts
- Prisma ORM with SQLite locally (Postgres-ready schema)
- NextAuth v4 credentials provider for staff sessions (JWT, no adapter tables)

## Data flow

```mermaid
flowchart TD
  Student["Student (no login, 18+)"] -->|"anonymous POST, credentials omitted"| Survey["/api/survey<br/>validator + day-only row"]
  Survey --> DB[("Database<br/>Response, Wave, College")]

  Focal["College focal person"] --> CDash["/college"]
  District["District nodal lead"] --> DDash["/district"]
  Centre["Service partner"] --> CPage["/centre"]
  Admin["Administrator"] --> AdminPage["/admin"]

  CDash --> Load["lib/loaders.ts<br/>DB reads → summaries"]
  DDash --> Load
  CPage --> Load
  Load --> Build["lib/payloads.ts<br/>aggregate builders"]
  Build --> Privacy["lib/privacy.ts<br/>MIN_CELL + complementary suppression"]
  Privacy --> Views["Aggregate-only pages and /api/campus, /api/district"]
  Build --> Rules["lib/rules.ts<br/>suggestions with why"]

  Close["Wave close"] --> Snapshot[("WaveAggregate<br/>group-level snapshot")]
  Snapshot --> Build
  Ret["Retention job<br/>npm run retention"] -->|"delete raw responses"| DB
```

## Modules

| Path | Purpose |
| --- | --- |
| `lib/privacy.ts` | Suppression engine, band limit, payload guards |
| `lib/scoring.ts` | Normalisation, factor/indicator scores, quality flag |
| `lib/summary.ts` | Wave summaries; the only shape survey data takes for reporting |
| `lib/payloads.ts` | Pure payload builders; every displayed cell passes privacy |
| `lib/rules.ts` | Rule-table parsing and evaluation |
| `lib/loaders.ts` | Server data loading, scope-aware pages |
| `lib/surveyPayload.ts` | Pure survey validation (no identifiers) |
| `lib/retention.ts` | Deletion job shared by CLI and admin button |
| `lib/demoSeed.ts` | Deterministic synthetic dataset |

## Roles

| Role | Scope | Can see |
| --- | --- | --- |
| `FOCAL` | One college | Own college aggregates, actions, waves |
| `DISTRICT` | One district | District aggregates, comparison, gates, tallies |
| `CENTRE` | One service centre | Own centre tallies |
| `ADMIN` | Statewide | Setup, settings, rules, retention, audit |

Staff routes are guarded in `middleware.ts` and again in server components/actions.
API routes re-check scope, so a focal person cannot query another campus.
