# LPR Summary Enhancement

## Scope

The LPR Summary report now focuses on system-derived reading outcomes and operational analysis. Manual Summary input/history is not part of the current report.

## Additive Summary fields

- `hourly[].successRate`: Complete divided by hourly total.
- `daily[]`: date-level total, Complete, Incomplete, Not read, and success rate.
- `lanes[].lprNotReadRate`: Not read divided by lane total.
- `lanes[].rank`: stable volume rank within the selected range.
- `peak`: hour, count, and success rate for the highest-volume hour.

Existing Summary route, request fields, response fields, transaction routes, Sensor, FTP, Socket.IO, and WIM contracts remain unchanged. The new fields are additive.

## UI additions

- System-derived KPI cards.
- Reading outcome ratio.
- Insight panel for peak hour, busiest lane, and lane with the highest Not-read rate.
- Daily trend chart.
- Hourly stacked outcome chart with read-rate tooltip.
- Lane performance table with volume, read rate, and Not-read rate.

## Validation

- Client Jest: 8 suites, 22 tests passed.
- Client production build: passed.
- Backend TypeScript compile: passed.
- Existing live compatibility smoke test: passed for 24-07-2026, with legacy/summary/search totals all matching at 1,022 records and page overlap at 0.
- Existing live API latency over 10 rounds: Summary median 116.99 ms / p95 130.72 ms; Search median 124.82 ms / p95 148.48 ms.
- MongoDB runtime check: 1,764,283 documents in `transaction_3ds`; the tested date-window aggregation used `timestamp_1`, examined 1,025 keys and 1,025 documents, and reported `executionTimeMillis: 34`.
- The live PM2 processes are still serving the previous build: the current response does not expose the new `daily`, `peak`, hourly `successRate`, lane `lprNotReadRate`, or lane `rank` fields. Final new-field runtime validation requires an explicit restart of `3d-api` and `3D-web`.
