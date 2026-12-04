# SWAST: Campus Prevention Pilot

SWAST is a Next.js/Prisma campus prevention pilot project.

## Routes

| Path | Role | Description |
|------|------|-------------|
| `/` | Focal person | Home/dashboard |
| `/help` | Anyone | Support directory: 14446 prominent, demo centre entries marked |
| `/login` | Staff | Email + password (NextAuth credentials) |
| `/college` | Focal person | Participation, factor profile, change, distributions, suggestions, action log, scorecard, data quality |
| `/college/plan` | Focal person | 90-day plan built from the current wave, adopt into the action log, print |
| `/college/playbooks` | Focal person, admin | Session-by-session prevention playbooks for each action type |
| `/college/waves` | Focal person | Wave status, QR code, survey link, close wave |
| `/district` | District lead | Cross-campus aggregates, comparison view, service capacity, scale gates, scorecards |
| `/centre` | Service partner | Aggregate period tally only |
| `/admin` | Administrator | Districts/colleges/waves/users, question bank, rule table, settings, retention, audit log |
| `/demo` | Anyone | Guided 3-minute walkthrough; synthetic reset for administrators |

Aggregate JSON APIs: `GET /api/campus/[collegeId]` and `GET /api/district/[districtId]`
(role- and scope-guarded, aggregate-only). Survey write: `POST /api/survey`.

## Sensible choices made while building

1. **Fixed demo wave tokens** (`swast-c1-t2`, ...) so the walkthrough and README links are reproducible. Admin-created waves use 12-character random tokens.
2. **Demo reset is opt-in and administrator-only.** It runs only when `SWAST_DEMO_MODE=on` and an `ADMIN` session calls it, on both the `/demo` button and `POST /api/demo/reset`, because it deletes and recreates every table. It recreates users with stable ids so existing sessions still work.
3. **The survey landing is server-rendered**; questions and both dictionaries load only after consent. This is why the Lighthouse performance target is met on a low-end mobile profile.
4. **Targets are editable by the focal person**, while the adapt/extend/stop decision is a
5. **Fixed date strings** (`YYYY-MM-DD`) for all `scheduledFor` fields so iso-format dates work in Prisma SQLite.
6. **Lexicographic wave ordering** (`T1`, `T2`, ..., `T10`, `T11`) so `sort()` orders correctly without `naturalCompare`.
7. **Prisma `Decimal` for `confidenceScore`** to avoid floating-point rounding in SQLite.
8. **Outcome-suppressed copy** respects `minCell` threshold; never shows raw counts below 20.
9. **Plan adopt form** posts `adoptPlan` with hidden `wave`/`start`; on success shows `303 → /college/plan?saved=plan&created=1`.
10. **PrintButton** resolves to `/college/plan` for printing the current plan.
11. **`SWAST_DEMO_MODE` off** no longer enables the reset; it must be explicitly `on`, and the caller must have an `ADMIN` session.
12. **Admin reset test** reseeded the DB, so only `demo.seed` remains in `AuditLog`.

## Local/demo

1. **Vercel + Postgres (recommended).** Create a Neon (or other) Postgres database, change
   `provider = "sqlite"` to `"postgresql"` in `prisma/schema.prisma`, set `DATABASE_URL`,
   `NEXTAUTH_URL`, `NEXTAUTH_SECRET` (and `SWAST_DEMO_MODE=on` only if you want the
   administrator-only reset), then `npx prisma db push` (or `npx prisma migrate deploy` now that
   migrations are in the repo) and deploy. All queries used here are portable.
2. **Turso/SQLite hosting** is not a drop-in swap: Prisma needs the libSQL driver adapter,
   so treat it as a code change, not just a URL change.
3. **Retention in production.** Vercel has no long-running cron here, so schedule
   periodic reset runs if needed.

## Development

Run `bun install`, then `bun run dev`. The app runs at `http://localhost:3000`.
