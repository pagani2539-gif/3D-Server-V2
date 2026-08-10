# 3D performance and compatibility checklist

## Static and automated checks

- [ ] API TypeScript typecheck passes.
- [ ] API and Web production builds pass.
- [ ] Web unit tests pass.
- [ ] Migration-contract smoke test passes.
- [ ] Active route prefixes match the 3D-only allowlist.
- [ ] Runtime source contains no retired WIM/Central, Parking, Counter, or generic third-party sender.

## Sensor and transaction correctness

- [ ] `transit_begin` and `transit_end` correlate to the correct lane and vehicle ID.
- [ ] One intended input creates exactly one MongoDB transaction.
- [ ] Transaction ordering is unchanged under simultaneous lanes.
- [ ] Station identity comes from `station_config` and is present on new transactions.

## PCD HTTP

- [ ] Sensor authentication succeeds with the configured credentials.
- [ ] Exact transaction/file identity is validated before accepting content.
- [ ] Fast, slow, partial, missing, stale, and mismatched responses are tested.
- [ ] Large representative PCD files preserve point data and generated image output.
- [ ] Stored PCD/image paths match golden fixtures.

## LPR, OCR, and Overview

- [ ] LPR source image belongs to the same transaction/lane.
- [ ] OCR success, unreadable plate, timeout, and failure cases are tested.
- [ ] OCR crop and province/plate fields remain correctly mapped.
- [ ] Overview enabled, disabled, delayed, unavailable, and timeout cases are tested.

## API, reports, and realtime UI

- [ ] Active HTTP route names and consumed response shapes are unchanged.
- [ ] Socket.IO events remain `data`, `graph`, `station`, and `summary-type`.
- [ ] Dashboard, transactions, reports, health, and settings load with all configured lanes.
- [ ] Report totals equal lane/type/time breakdown totals.

## Performance evidence

- [ ] Record sample size, environment, median, p95, and failure count.
- [ ] Compare before/after PCD, OCR, MongoDB, and total transaction duration.
- [ ] Record remaining bottlenecks separately from completed improvements.
