# Sensor PCD Investigation - Evidence and Vendor Questions

Date: 2026-08-06
Sensor: 192.168.121.103
TCP port: 12876
Observed mode: LaserTransversal
Observed firmware/version: 12.92.8
LaserLink web UI: v2.54.1, SN: 241144T

## Scope

This is an investigation record only. No Sensor configuration, FTP setting,
production source code, or FileZilla setting was changed during the checks.

## Evidence from sensor_status XML

- `mode="LaserTransversal"`
- `version="12.92.8"`
- Main, transversal laser, and longitudinal driver reported `ready`.
- `pcd_time="20616ms"` was reported by the Sensor.
- Laser data stream reported 8 missed samples out of 1,295,531 received.
- Point pool was `175488/200000`.
- Frame pool was `2537/3000`.
- Transit pool reported `(B0+A0+E6+)14/20`.
- Sensor-level transit detection reported `count=1585`, `discard=1349`.
- The lane summary reported `transits count=1585`, `discard=535`; the difference
  needs vendor clarification because these counters appear to have different
  scopes.

## Evidence from sensor log

The supplied log contains:

- 549 `Transit end` records.
- 178 `Transit discard` records.
- 180 PCD errors.
- All observed PCD errors use:

```text
PCD: Error, cannot write transit #<id> file (full write queue)
```

This is at least 32.8% of the observed `Transit end` records with an explicit
PCD write failure in this log. The percentage is a diagnostic ratio, not a
claim about all Sensor history.

## Evidence from direct authenticated PCD checks

The authenticated endpoint is:

```text
GET /file_pcd_download.php?id=<transit id>
```

The endpoint returns an octet-stream and a rotating filename such as
`transit_2.pcd`. The internal PCD header contains `Main trs_id` and `pcd_name`.

Observed behavior:

- The HTTP request can return `200` even when the returned PCD `trs_id` does
  not equal the requested transit id.
- The same request can return a previous transit from the same rotating slot.
- The response can change to another PCD while retrying the same requested id.
- A Transits Log row can show a `3D_file` link while the downloaded PCD still
  has a different `Main trs_id`.
- Therefore HTTP status, filename, Transits Log link, and timestamp are not
  sufficient evidence of exact PCD identity.

The safe verification rule is:

```text
XML transit id === PCD header Main trs_id
```

Anything else must be classified as pending, mismatch, missing, or failed;
it must not be emitted as a completed 3D transaction.

## Questions for COMARK/vendor

1. What is the exact product model corresponding to serial `241144T`,
   LaserLink `v2.54.1`, and firmware `12.92.8`?
2. Is `file_pcd_download.php?id=<id>` an exact transit lookup or a rotating
   buffer/slot lookup?
3. What does the `id` parameter represent: transit id, slot index, lane index,
   or another internal identifier?
4. Is there an API parameter or endpoint that downloads a PCD by exact
   `transit id` or exact `pcd_name`?
5. What is the size and retention policy of the PCD rotating buffer?
6. What does `full write queue` mean operationally, and which queue is full?
7. Does the PCD writer queue share resources with FTP upload, HTTP download,
   or the XML event producer?
8. What is the expected maximum PCD creation time for this exact firmware and
   the current `Maximum frames=50` setting?
9. What is the supported behavior when PCD creation fails: is there a retry,
   a failure event, or a status field that identifies the failure?
10. Which Sensor/PCD settings are recommended for high traffic when exact
    PCD retention is required?
11. Can PCD creation/write queue metrics be exported through the status XML,
    communication log, or another read-only API?
12. Are the `sensor.time` and `timestamp.last_update` fields expected to use
    different clocks or update schedules?

## Acceptance criteria before production design

- Vendor confirms the exact model and firmware contract.
- A supported exact PCD lookup method is documented.
- At least 20 normal transit samples achieve 100% XML-id to PCD-trs_id match.
- PCD creation latency is measured with median and p95 under representative
  traffic.
- PCD write queue failures are either eliminated or exposed as a deterministic
  failure state.
- `transit_discard` never produces a completed transaction.
- No production system emits a transaction when PCD identity is unverified.
