# Measurement Statistics Data Contract

## Purpose

This document defines the additive reporting contract for vehicle length, width, height, and speed. It does not change the Sensor, FTP, Socket.IO, or WIM contracts.

## Display units

| Metric | Stored transaction field | Stored unit | Report/API unit |
| --- | --- | --- | --- |
| Length | `long` | millimetres (`mm`) | metres (`m`) |
| Width | `width` | millimetres (`mm`) | metres (`m`) |
| Height | `hight` | millimetres (`mm`) | metres (`m`) |
| Speed | `speed` | kilometres per hour (`km/h`) | kilometres per hour (`km/h`) |

Dimensions are converted by dividing the stored millimetre value by `1000`. Speed is not converted.

## Threshold ownership

Thresholds are a separate operational decision from the measurement-unit contract. The report must not silently classify a value as out-of-range until the system owner approves the threshold table. The implementation will therefore keep threshold fields optional and disabled by default; approved values must identify the metric, lane, vehicle class (if applicable), unit, lower/upper bound, effective date, and owner.

## Measurement status

The report classifies each transaction using all four fields:

- `complete`: length, width, height, and speed are finite and greater than zero.
- `zero`: at least one field is exactly zero, and no field is negative.
- `missing`: at least one field is null, absent, or cannot be converted to a number, and no field is negative or zero.
- `invalid`: at least one field is negative.

Only `complete` records are included in average, minimum, maximum, and distribution statistics. The total and data-quality counts include every transaction in the selected range.

## Additive endpoints

- `POST /report-3d/measurement-statistics` returns KPI totals, coverage, average/minimum/maximum values, histogram distributions, time trend, lane comparison, vehicle-class comparison, units, and the contract version.
- `POST /report-3d/measurement-transactions/search` returns paginated transaction details with `measurementIssue` for quality review.

Both endpoints reuse the existing date, time, lane, vehicle type, and authentication conventions. Existing report endpoints remain unchanged.

## Compatibility and limitations

- WIM continues to receive the existing legacy field mapping and original field types/units.
- The report intentionally does not expose a percentile field yet. MongoDB 4.2 does not provide a native percentile accumulator; exact average/minimum/maximum values and fixed histograms are used until a percentile strategy is approved and measured.
- Any future unit or status-definition change requires updating this contract and the report acceptance checks together.

## Acceptance invariants

- `complete + zero + missing + invalid = total` for every filtered report.
- Each metric's `sampleCount` is at most `complete`.
- Distribution bucket totals equal that metric's complete sample count.
- Every displayed dimension value has the suffix `m`; every displayed speed has the suffix `km/h`.

## Snapshot and zero-filled trend rules

- The optional ISO `asOf` filter caps the effective stop time so totals, trend buckets, issue pages, and exports can share one stable snapshot.
- Hour/day/month trends use `Asia/Bangkok` and include empty calendar buckets with zero totals and null metric aggregates.
- Current-period comparison uses the effective duration after applying `asOf`; this prevents a partial current day from being compared with a full previous day.
- These calculations are read-only and never rewrite legacy zero, negative, missing, or otherwise invalid source measurements.
