# Progress analytics methodology

## Product boundary

Premium analytics are descriptive views of completed, non-warm-up workout
data. They do not predict hypertrophy, recovery, readiness, fatigue, or injury.
They never modify ECT. ECT remains the versioned structural estimate described
by the model documentation.

The implementation intentionally uses quantities the user actually records:

- completed workouts;
- completed non-warm-up working sets;
- recorded load volume (`weight_kg × repetitions`) only where both values are
  present;
- recorded-load highs per exercise;
- the existing per-muscle ECT and weekly target completion values.

The 2026 ACSM resistance-training position stand supports tracking weekly
training volume while emphasizing that programming should remain goal- and
person-specific. Systematic reviews also support working-set count as a useful,
practical hypertrophy-volume measure when other training variables are held
reasonably consistent. These sources do not validate this app's ECT values as
physiological measurements.

Research anchors:

- [ACSM 2026 resistance-training position stand](https://pubmed.ncbi.nlm.nih.gov/41843416/)
- [2026 dose-response meta-regressions for weekly volume and frequency](https://pubmed.ncbi.nlm.nih.gov/41343037/)
- [Systematic review of total sets as a hypertrophy-volume measure](https://pubmed.ncbi.nlm.nih.gov/30063555/)
- [Dose-response meta-analysis of weekly sets and hypertrophy](https://pubmed.ncbi.nlm.nih.gov/27433992/)

## Comparable periods

Comparisons never put a partial current period against a complete earlier
period.

- **Week to date:** Monday at 00:00 through the current local date/time versus
  the same elapsed Monday-to-date interval seven days earlier.
- **Month to date:** the first day of the current month through the current
  local date/time versus the same elapsed day and time in the previous calendar
  month. The comparison day is clipped when the previous month is shorter.
- **4/8/12-week chart:** calendar weeks begin Monday. The last bar is explicitly
  marked as the partial current week.
- **Completed-week average:** the selected 4, 8, or 12 complete weeks before the
  current week. The partial current week is excluded.

The client uses the device's local time zone, which is also synchronized to the
user's Supabase settings and used by the database's history policy.

## Stimulus distribution

The Premium “stimulus distribution” view reuses the engine's existing weekly
status ranges:

- below target: less than 80%;
- on target: 80–110%;
- above target: more than 110%.

This is coverage relative to configured ECT targets, not a diagnosis of
anatomical imbalance. The model does not distinguish left from right and the UI
must never imply that it does.

## Metrics deliberately excluded

The app does not calculate an acute:chronic workload ratio or translate recent
changes into injury-risk advice. Published methodological critiques show that
causal or predictive interpretations of that ratio are not established and can
create statistical artifacts:

- [Acute:Chronic Workload Ratio: Conceptual Issues and Fundamental Pitfalls](https://pubmed.ncbi.nlm.nih.gov/32502973/)
- [Time to Dismiss ACWR and Its Underlying Theory](https://pubmed.ncbi.nlm.nih.gov/33332011/)

The app also avoids estimated 1RM, growth forecasts, recovery scores, and AI
recommendations until each has a separately reviewed product definition and a
complete implementation.
