# Measurement Statistics — Phase 0–4 Status

This is the implementation status for the measurement-statistics workstream. It is additive and does not replace the existing reporting, Socket.IO, Sensor/FTP, or WIM contracts.

## Phase 0 — Data meaning

Completed:

- Stored dimensions are treated as millimetres (`long`, `width`, `hight`) and displayed as metres by dividing by `1000`.
- Stored speed is treated as `km/h` and is not converted.
- `complete`, `zero`, `missing`, and `invalid` are mutually exclusive.
- Averages, minimums, maximums, and histograms use only `complete` records.
- The legacy PDF path was aligned from `/100` to `/1000` and its dimension headings now include `(m)`.

Pending owner decision:

- Threshold values per metric, Lane, and vehicle class. No threshold is enabled by default until an owner supplies the value, unit, effective date, and approval.

## Phase 1 — Backend and baseline

Completed:

- Additive statistics and paginated transaction endpoints.
- Totals, coverage, histogram, Lane, vehicle-class, previous-period comparison, and speed/size correlation output.
- Read-only `explain()` script: `api/scripts/measurement-report-explain.js`.
- Read-only latency/invariant script: `api/scripts/measurement-report-benchmark.ps1`.

Observed local explain result for a Lane/time query:

- Index: `lane_1_timestamp_-1`
- Returned: 50
- Keys examined: 50
- Documents examined: 50
- Execution time: 2 ms

The approved cutover has now made the measurement route live on port 3210. A
current HTTP sample is recorded by `api/scripts/measurement-report-benchmark.ps1`.
The before/after comparison against an archived pre-optimization API sample is
still required before declaring production performance passed.

Latest post-cutover sample (`2026-07-31`, 3 rounds, API `3210`, data through
`2026-07-30`):

| Window | Total | Complete | Median | P95 |
| --- | ---: | ---: | ---: | ---: |
| 1 day | 2,561 | 2,482 | 105.13 ms | 124.29 ms |
| 7 days | 18,630 | 17,952 | 683.70 ms | 698.33 ms |
| 30 days | 82,758 | 37,602 | 2,461.09 ms | 2,585.83 ms |
| 180 days | 436,618 | 37,602 | 11,196.86 ms | 11,845.76 ms |

All four windows passed status-partition, histogram, Lane-total, and
vehicle-class-total invariants. These are post-cutover measurements only; they
do not replace the required archived before/after comparison.

## Phase 2 — Report UI

Completed:

- `?report=measurements` tab with KPI, metric selector, histogram, trend, Lane/Class tables, responsive layout, Thai/English copy, and keyboard-accessible controls.
- Histogram and trend each expose a screen-reader table alternative.
- Comparison and correlation summaries are shown when returned by the API.

## Phase 3 — Drill-down and export

Completed:

- Server-paginated issue table.
- Existing Transaction Detail dialog opens from an issue row.
- Separate Summary CSV and issue-record CSV.
- Print view includes selected time range, Lane/group filters, units, and complete sample count.
- Empty values render as `—`.

## Phase 4 — Advanced analytics

Implemented:

- Optional previous-period comparison (`comparePrevious`).
- Exact Pearson correlation for speed versus length, width, and height over complete records.
- Trend coverage and issue counts for sensor-quality review.

Pending:

- Exact P50/P95. Daily Summary v1 is implemented for count, quality, average,
  minimum, maximum, trend, Lane, and class aggregates, but deliberately does
  not store percentile sketches. The Composite API reports this capability as
  unavailable instead of fabricating or silently substituting a value.
- Threshold-based Lane/class alerts after owner approval.
- Formal sensor-quality change detection baseline and alert policy.

## Acceptance gates

- Status partition and histogram/lane/class totals are checked by the benchmark script.
- Existing Summary/Search, Socket.IO events, and WIM payload mapping remain unchanged.
- Production performance is not marked passed until live HTTP median/p95 is captured for 1-day, 7-day, 30-day, and long-range windows before/after the backend optimization.
