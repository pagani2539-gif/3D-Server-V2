# Reporting Phase 2 Runtime Results

Validated on the source compiled with Node.js 24 against the live MongoDB
database. The observed counts are from live data and can increase between runs.

## Test window

`23-07-2026 00:00` to `24-07-2026 23:59` (`Asia/Bangkok`)

## Correctness

| Check | Result |
| --- | ---: |
| Legacy transaction count | 3451 |
| Summary total | 3451 |
| Search total | 3451 |
| Search page 1 | 50 items |
| Search page 2 | 50 items |
| Page overlap | none |
| LPR complete | 3042 |
| LPR incomplete | 167 |
| LPR not read | 242 |
| `lpr_complete` filter total | 3042 |
| Filtered page validity | all sampled rows valid |

## Timing

Measured 30 rounds after 3 warm-up rounds:

| Query | Median | P95 | Max |
| --- | ---: | ---: | ---: |
| Summary, all lanes | 414.02 ms | 488.63 ms | 492.06 ms |
| Search, all lanes, page 1 | 377.06 ms | 413.57 ms | 419.50 ms |

## Explain results

Before the compound indexes, a time-range plus Lane query used `timestamp_1`
and examined the whole time-range set (about 3451 documents for about 1846
Lane 1 results).

The verified indexes were created in MongoDB:

- `lane_1_timestamp_-1`
- `typeCar_1_timestamp_-1`

After index creation:

- Lane 1 used `lane_1_timestamp_-1`, examined 1850 and returned 1850,
  execution time 6 ms.
- Type 4 used `typeCar_1_timestamp_-1`, examined 76 and returned 76,
  execution time 1 ms.

## Phase 2 sign-off

Backend implementation, MongoDB correctness, pagination behavior, explain
verification, timing measurement, and compound-index validation are complete.

The existing process on port 3210 was not restarted. It still serves the old
compiled build, so exposing the new routes on that process is a separate
deployment/restart action.
