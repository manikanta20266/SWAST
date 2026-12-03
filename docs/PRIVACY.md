# Privacy design

Project SWAST is built as an aggregate measurement tool. The privacy rules below
are implemented in `lib/privacy.ts` and enforced by `lib/payloads.ts`, which is the
only place dashboard cells and API aggregates are produced.

## What is never collected

- Names, student IDs, roll numbers, emails, phone numbers, addresses.
- Logins, sessions or device identifiers for survey respondents. Students have no
  accounts at all.
- IP addresses, user agents, precise timestamps, referral tokens or unique survey
  links per student.
- Free-text answers. Every survey item has a fixed answer code.

The `Response` model contains only: `collegeId`, `waveId`, `ageBand`, `yearBand`,
`streamGroup`, optional `gender`, `answers` (fixed codes), `qualityFlag` and a
day-precision `dateOnly`. There is no relation to a person, session or device.

`tests/api.test.ts` asserts the `Response` field set and that every API route that
mentions `answers` is the survey write route.

## Survey submission

- The browser keeps answers in memory only. No `localStorage`, `sessionStorage`,
  cookies or IndexedDB are used.
- `fetch` is called with `credentials: 'omit'`, so even a staff session cookie is
  not sent to the survey route.
- The route reads no cookies, writes no access log with IP/User-Agent, and accepts
  only `campusToken`, three broad bands, optional gender and fixed answer codes.
  Any extra field (a name, an email, a device id) is rejected, not ignored.
- It stores `dateOnly` (UTC midnight), never a wall-clock timestamp.
- No analytics, tag managers, advertising SDKs or third-party scripts are shipped.

## Small-cell suppression

`MIN_CELL` defaults to 20 and cannot be configured below 10.

1. **Primary suppression.** Any cell whose contributing count `n < MIN_CELL` is
   returned with `n = null`, `value = null`, and a display note
   "Not shown (group too small)". This applies to percentages, factor scores,
   response counts, participation rates and service tallies.
2. **Complementary suppression.** If a group is suppressed but the published total
   and the other shown cells would allow subtracting it back out, another cell is
   suppressed. The implementation chooses the smallest shown cell deterministically.
   This is applied to band distributions (with published total) and to campus
   comparisons across a district (with the district total).
3. **Gender.** The gender breakdown is shown only when every displayed gender group
   meets `MIN_CELL`. Otherwise the whole block is replaced by an explanation.
4. **Bands.** Only broad bands are available: age (18-20, 21-23, 24+), year of study
   (1st-2nd, 3rd+), stream (Science/Tech, Arts/Commerce/Other), and optional gender.
   `assertBandLimit` throws if more than two bands are combined in one view.
5. **Change cells.** A change is shown only when both waves are independently shown.
6. **Rule suggestions.** A suppressed score can never trigger a suggestion.

`assertNoSmallCells` walks every payload before it is returned and throws on any
`n < MIN_CELL` or a suppressed cell that still carries a value. Tests call it on
campus and district payloads, including a wave where the whole campus is below the
threshold.

## Identity separation and audit

- Staff accounts are separate from survey data. The audit log records staff actions
  (dashboard views, settings changes, action-log edits, gate updates, retention
  runs) with `actorId`, role, action and entity. It never records students or survey
  routes.
- No role can export raw rows. There is no CSV, spreadsheet or attachment route in
  the app. The aggregate APIs return the same privacy-filtered payloads as the pages.
- Campuses see only their own data; district leads see only their district; service
  partners see only their centre.

## Retention

- Closing a wave computes a `WaveSummary` and stores it in `WaveAggregate`.
- `npm run retention`, or the admin button, deletes raw responses from waves that
  were closed **and** aggregated at least `retentionDays` ago (default 180). The
  stored aggregate remains, so dashboards keep showing group-level change.
- An open wave is never deleted. Waves that are never closed are retained
  indefinitely; closing is an explicit decision.

## Threats this design does not remove

- Anonymous surveys can be submitted more than once, and answers can be dishonest.
  Preventing that would require identifying respondents, which this tool refuses.
  Participation is therefore approximate and reported as such.
- Very small campuses can still be identifiable in principle even with suppressed
  cells, especially if paired with external knowledge. This is why comparison is
  change-focused and thresholds must be agreed with an ethics board.
- Aggregate counts of service contacts are self-reported and may double count.
- No system can promise that a person cannot be inferred from context; the tool
  reduces accidental disclosure and makes deduction harder.

## Before any real deployment

Confirm `MIN_CELL`, retention days, consent wording, band definitions and the
service directory with an institutional ethics board and legal advice, including
DPDP Act obligations and consent requirements. This demo uses synthetic data only.
