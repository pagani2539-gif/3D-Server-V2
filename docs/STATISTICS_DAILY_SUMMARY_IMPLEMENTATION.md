# Statistics Daily Summary and Composite API

Status: implemented and locally validated on 2026-08-04.

## Outcome

Statistics use an explicit `Asia/Bangkok` calendar range and one `asOf`
snapshot per request. The UI defaults to the current day and shows hourly,
daily, or monthly buckets according to the selected range. No rolling
seven-day average is used.

Historical acceleration is additive:

- source transactions remain in `transaction_3ds` and are never updated by the
  reporting materializer;
- `report_daily_summaries` stores derived hour/station/lane/class aggregates;
- `report_daily_summary_runs` is the completeness manifest for each Bangkok
  date;
- only closed Bangkok days can be materialized;
- the current/open day always reads raw transactions;
- a closed range uses Daily Summary only when every date has a `complete`
  manifest and the derived total matches the manifest source total;
- unsupported filters, partial days, incomplete coverage, or parity failure
  automatically fall back to raw aggregation.

The scheduled materializer runs at `00:10 Asia/Bangkok` for the previous closed
day. An operator can rebuild a date or range with:

```text
npm run statistics:materialize -- --date 2026-08-03
npm run statistics:materialize -- --from 2026-07-05 --to 2026-08-03
```

Rebuilds only replace stale rows in the two derived reporting collections.
They do not backfill or modify historical transaction documents.

## Additive API

`POST /report-3d/statistics-overview`

The request keeps the existing reporting date format and accepts additive
`asOf`, `stationId`, `lane`, `typeCar`, `detailedClassCode`, and `groupBy`
filters. The response includes traffic/LPR/quality, vehicle-class,
measurement, and Overview sections from one snapshot.

`source.mode` reports `raw` or `daily-summary`; `fallbackReason` explains why a
raw fallback occurred. Existing routes and response shapes are unchanged.

## Data correctness

Materialized range: 2026-07-05 through 2026-08-03 (30 closed days).

- Every day passed `raw total = manifest sourceCount = derived total`.
- 2026-08-03: 2,665 raw transactions, 195 derived rows.
- Traffic/LPR, vehicle class, and measurement aggregates passed field-level
  parity against the raw services.
- Current-day read-only audit at `2026-08-04T13:51:13.258Z` passed all daily,
  lane, class, LPR-status, and measurement-status invariants with 2,484 records.

## Performance

Seven rounds, local MongoDB, payload-equivalent raw services versus Composite
API:

| Range | Raw median | Raw p95 | Daily Summary median | Daily Summary p95 |
| --- | ---: | ---: | ---: | ---: |
| 1 closed day | 418.48 ms | 623.99 ms | 18.22 ms | 86.40 ms |
| 30 closed days | 10,211.95 ms | 11,040.84 ms | 412.71 ms | 620.91 ms |

The 30-day median improved by about 96%. Current-day requests intentionally use
raw data so live inserts remain visible up to the shared `asOf` snapshot.

## Explicitly unavailable statistics

The API does not fabricate these values:

- exact P50/P95: Daily Summary v1 does not store percentile sketches;
- threshold alerts: no owner-approved threshold table exists;
- WIM delivery success: delivery-result telemetry is not persisted for
  reporting;
- lane/system uptime: transaction activity is not uptime telemetry.

Each appears in `capabilities` with `available: false` and a reason.

## Compatibility

This work does not change Sensor TCP/XML, FTP behavior, PCD naming, Socket.IO
events or payloads, WIM trigger/method/destination/payload/count/order, or the
legacy HTTP routes. No service restart or deployment was performed.
