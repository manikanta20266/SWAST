# Scoring and data quality

Implemented in `lib/scoring.ts`. Scores are always group-level; no individual score
is stored, returned or displayed.

## Items and scales

The survey has 29 items: 20 scored items across five factors, 4 paired consistency
items, and 5 optional substance-use items. Every item uses a fixed scale:

| Scale | Codes | Meaning |
| --- | --- | --- |
| `agree` | 1-5 | Strongly disagree → strongly agree |
| `confidence` | 1-5 | Not at all → extremely confident |
| `ease` | 1-5 | Very difficult → very easy |
| `frequency` | 0-4 | Never → very often |
| `friends` | 0-4 | None of them → almost all |
| `firstUse` | `never`, `u15`, `b15to17`, `a18` | Age at first use, optional |

`pns` ("prefer not to say") is allowed only on sensitive items and is excluded from
scoring rather than treated as a zero.

## Normalisation

- Agreement, confidence and ease: `score = (code - 1) / 4 * 100`.
- Frequency and friends: `score = code / 4 * 100`.
- Unanswered and `pns` items are `null` and skipped.

## Direction

Each item has a direction:

- **Risk**: a higher normalised score means more risk (worse).
- **Protective**: a higher normalised score means more protection (better).

For each factor, two group scores are produced:

- `risk factor score` = mean of risk-oriented contributions (protective items are
  flipped with `100 - score`), so **lower is better**.
- `protective factor score` = mean of protective-oriented contributions (risk items
  are flipped), so **higher is better**.

Every chart and table labels its direction.

## Aggregation

1. For each respondent, compute the mean of that factor's answered items (0-100).
2. Take the mean across respondents.
3. `n` is the number of respondents who answered at least one item in that factor.
   If `n < MIN_CELL` the cell is suppressed before display.

This avoids one respondent with many answers dominating a factor.

Factors: peer norms and pressure, family connection, campus environment, individual
coping and knowledge, service access and help-seeking.

## Substance-use metrics

These are reported separately, not folded into factor scores:

- **Delayed initiation**: share of respondents who report never having used any of
  the in-scope substances (`use_age_first_band = never`).
- **Past-30-day use**: share reporting any use (`code > 0`) of each substance, and
  any use of at least one substance.
- Also broken down by age band at T0 for the scorecard.

## Quality flag

Two paired items use forward and reverse wording:

- `consistency_plan_a` / `consistency_plan_b`
- `consistency_refuse_a` / `consistency_refuse_b`

For each pair, inconsistency is `|a - (6 - b)|`, ranging 0-4. If the two pairs sum to
6 or more out of 8, the response is flagged `qualityFlag = true`.

Flags are **reported**, not used to silently discard responses. Each campus-wave
shows the consistency flag rate and the number of suppressed cells. If the response
count is below `MIN_CELL`, the flag rate is suppressed too.

## Rule table

Seeded rules (editable by an admin, thresholds 0-100):

| Action | Conditions (OR) |
| --- | --- |
| Peer-led skills | peer pressure ≥ 55 **or** refusal confidence ≤ 55 |
| Family connection | family communication and support ≤ 55 |
| Campus environment | access ≥ 55 **or** unsafe events ≥ 50 **or** policy awareness ≤ 55 |
| Service access | comfort seeking help ≤ 55 **or** service/helpline awareness ≤ 55 |

A suggestion shows the observed score, the comparator and the threshold, so the
"why" is visible. Suggestions are options, not orders. A suppressed score never
triggers a suggestion, and disabling a rule stops it from firing.

## What the scores are not

- They are not diagnostic cut-offs and not a clinical screen.
- They are not prevalence estimates for Karnataka or India; the demo data is
  synthetic.
- Change between waves is descriptive. The pilot is small and non-random, so do not
  interpret differences as causal impact.
