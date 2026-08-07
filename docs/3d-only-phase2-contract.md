# 3D-only Project - Phase 2 Contract and State Machine

Date: 2026-08-06
Sensor evidence: `192.168.121.103:12876`
Observed Sensor: `LaserTransversal`, firmware `12.92.8`, LaserLink `v2.54.1`

This document records the design contract derived from the raw XML capture,
Sensor log, authenticated PCD checks, and the current Node.js implementation.
It is a design artifact only. No production code, Sensor configuration, FTP
setting, or FileZilla setting was changed while producing this document.

## 1. Confirmed source contract

The Sensor sends XML messages over TCP. The observed event types are:

| Event | Role | Identity |
|---|---|---|
| `heartbeat` | Liveness signal, approximately every 30 seconds | none |
| `sensor_status` | Sensor health/status snapshot | none; source timestamp may be stale |
| `traffic_status` | Lane traffic status snapshot | none; source timestamp may be stale |
| `transit_begin` | Starts a vehicle transit | `id` |
| `transit_end` | Completes a valid vehicle transit | `id` |
| `transit_discard` | Invalidates a transit | `id` |

The same transit is correlated by the XML attribute `id`. Message order is not
the identity mechanism because multiple lanes/transits can overlap.

The 5-minute raw capture contained 75 events: 29 `transit_begin`, 19
`transit_end`, 10 `transit_discard`, 10 `heartbeat`, 5 `sensor_status`, and 2
`traffic_status`.

## 2. Authoritative identity rules

The new service must use the following identity chain:

```text
XML transit_begin.id / transit_end.id
        ==
PCD header Main trs_id
```

The XML `id` is the primary `scanId`/`transitId`. A PCD is accepted only when
the parsed PCD header contains `trs_id` equal to that ID.

The following values are metadata only and must never be used to pair a PCD:

- `time_iso`, `time_iso_ms`, Unix timestamps
- generated filename
- rotating filename such as `transit_4.pcd`
- filesystem mtime
- directory date/lane structure
- a row/link in the Sensor Transits Log
- FileZilla/FTP arrival order

## 3. State machine

Every `transitId` is represented by one durable state record. The allowed
states are:

```text
RECEIVED_BEGIN
    -> DISCARDED                  when transit_discard arrives
    -> WAITING_END                when begin is stored

WAITING_END
    -> END_RECEIVED               when matching transit_end arrives
    -> DISCARDED                  when transit_discard arrives

END_RECEIVED
    -> WAITING_PCD                when PCD is absent, incomplete, or mismatched
    -> PCD_VERIFIED               when PCD header trs_id equals transitId

WAITING_PCD
    -> WAITING_PCD                after retry with no exact match
    -> PCD_VERIFIED               after exact header match
    -> PCD_FAILED                 after bounded retry/retention deadline
    -> DISCARDED                  if a discard event is received

PCD_VERIFIED
    -> PROCESSING                 after the artifact is readable and validated

PROCESSING
    -> COMPLETED                  after persistence and required derived data
    -> PROCESSING_FAILED          on a recoverable/unrecoverable processing error

DISCARDED / PCD_FAILED / PROCESSING_FAILED / COMPLETED
    -> terminal for normal processing
```

Rules:

1. `transit_discard` is terminal for normal processing and can never produce a
   completed transaction.
2. `transit_end` without `transit_begin` is accepted as an orphan end record,
   but remains `END_RECEIVED` until the domain policy decides whether it can be
   processed. It must not be matched by timestamp.
3. A mismatch is observable and retryable, but is never silently replaced by
   the latest file.
4. Each state transition is idempotent by `(sensorId, lane, transitId)`.
5. Only `PCD_VERIFIED` may enter processing. Only `COMPLETED` may trigger the
   completed frontend/WIM behavior.

## 4. PCD artifact contract

The PCD adapter may use the Sensor HTTP endpoint and authentication session,
but the adapter must hide those details from the domain layer.

Minimum adapter result:

```text
requestedTransitId
httpStatus
contentType
contentLength
responseFilename       // diagnostic metadata only
sha256
pcdHeader.trsId
pcdHeader.pcdName
pcdHeader.fields
artifactState           // exact-match | mismatch | missing | invalid | error
receivedAt
durationMs
```

Acceptance rules:

- HTTP status is recorded as transport metadata, not as PCD identity. The
  observed Sensor endpoint can return a valid PCD body with HTTP `302`.
- Any valid PCD body with an incorrect `trs_id` is `mismatch`, not success.
- A valid PCD body with a `302` status can be accepted as an artifact only
  after header/body validation; the non-2xx status remains visible in logs.
- Empty body, HTML login page, unavailable text, invalid PCD header, or zero
  points is not a valid artifact.
- A filename is stored for diagnostics but is never used as identity.
- A retry may request the same ID again, but every response must be revalidated
  from the PCD header.
- The adapter must not read a local FTP/FileZilla directory in the new core
  flow.

## 5. Event payload boundaries

### Required domain fields from `transit_begin`

- `transitId` from `id`
- `sensorId`
- lane and `lane_id`
- source timestamps for display/measurement only
- begin speed when present
- trigger flags when present
- raw XML and receive time for audit/debugging

### Required domain fields from `transit_end`

- `transitId`, lane, `lane_id`
- source timestamps and receive time
- speed, height, width, length
- reflection index/position
- gap, headway, occupancy
- classification, class ID, class name
- position, direction
- wrong-way, stop-and-go, height-alarm flags
- axle and double-axle values
- trigger IDs/flags when present

### Status fields

Heartbeat, sensor status, and traffic status are operational telemetry. They
must be stored/logged separately from vehicle transactions. Their timestamps
must not affect transaction or PCD matching because the capture showed stale
status timestamps.

## 6. Emit policy

The new service must separate progress events from completed data:

| Condition | Frontend behavior |
|---|---|
| begin received | optional progress event only |
| end received, PCD not verified | status/pending event; no completed payload |
| PCD mismatch | diagnostic/status event; no completed payload |
| PCD verified and processing active | optional processing status |
| all required data persisted | one completed event |
| discard | discarded status only |
| retry deadline exceeded | failed status only |

The completed payload is emitted once, after the exact PCD identity check and
required persistence have succeeded. Reconnects, duplicate XML packets, and
retries must not create duplicate completed events.

## 7. What the old code currently does differently

The old flow has several identity/readiness hazards that the new design must
remove rather than carry forward:

- It creates a PCD database row and filename at `transit_begin` before the
  actual PCD bytes have been verified.
- It looks up PCD using `{ id, lane }` and latest `stamp`, which can select an
  older rotating file when the file content does not match the requested ID.
- It can save the transaction and later backfill PCD asynchronously, so a
  transaction may be completed before PCD verification.
- It derives filenames and directories from timestamps, which is suitable for
  storage organization but not identity.
- It still contains FTP/FileZilla-era local path assumptions and a configured
  `pcdServer` value that is not the authoritative active retrieval contract.
- It starts LPR/overview work at `transit_begin`; those concerns must remain
  adapters in the new project and must not determine 3D completion.

## 8. Phase 2 exit criteria

Phase 2 is considered complete when the team approves this contract:

- one canonical `transitId` identity rule;
- explicit states and terminal outcomes;
- exact PCD header validation rule;
- no timestamp/filename/mtime/FileZilla pairing;
- clear pending/mismatch/failure behavior;
- one-time completed emit boundary;
- raw payload retention and structured stage logs defined.

Phase 3 can then implement the new 3D-only project without importing the old
FTP/file-watcher flow.
