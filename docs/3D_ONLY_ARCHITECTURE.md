# 3D-only system architecture and data flow

## Product boundary

The system owns the complete local 3D vehicle record: Sensor events, PCD, LPR, OCR, Overview image, station metadata, MongoDB reporting, API, Socket.IO, and Web UI. It does not deliver transaction data to WIM/Central, Parking, Counter, or another business system.

## Runtime services

| Service | Port | Role |
| --- | ---: | --- |
| `3d-api` | 3210 | Sensor processing, MongoDB, authenticated APIs, reports, health, and Socket.IO |
| `3d-web` | 3220 | Next.js dashboard, transactions, reports, users, and settings |
| MongoDB | 27017 | Local vehicle, user, station, and derived report data |
| OCR/LPR | 5000 by default | External plate-recognition service; not started by `pm2.yaml` |

## Active transaction flow

```mermaid
flowchart LR
  S[3D Sensor TCP/XML] --> B[transit_begin]
  S --> E[transit_end]
  B --> O[Overview snapshot]
  B --> L[LPR image job]
  E --> P[Authenticated PCD HTTP download]
  P --> V[Validate exact PCD trs_id]
  L --> R[OCR]
  O --> A[Transaction assembly]
  V --> A
  R --> A
  A --> M[(MongoDB)]
  M --> Q[Reports and statistics]
  M --> C[MongoDB change stream]
  C --> IO[Socket.IO]
  Q --> W[3D Web]
  IO --> W
```

The PCD path is authenticated HTTP. FTP/FileZilla is not part of the active runtime. HTTP 200 and a returned filename are not sufficient proof of identity; completion requires the PCD header `Main trs_id` to equal the requested Sensor transit ID.

## Sensor events

| Event | Current role |
| --- | --- |
| `heartbeat` | Updates operational Sensor/lane state; does not create a vehicle transaction |
| `sensor_status` | Updates alarms and Sensor state; does not create a vehicle transaction |
| `traffic_status` | Updates live traffic state; does not create a vehicle transaction |
| `transit_begin` | Starts correlation and image capture for one intended vehicle |
| `transit_end` | Supplies final measurements/classification and starts exact PCD completion |
| `transit_discard` | Records/updates operational discard state; never creates a completed vehicle transaction |

Replay coverage for these event types uses the sanitized fixture at `api/test/fixtures/sensor-live-replay.xml`. Production Sensor protocol and payload shapes must not be changed from documentation cleanup.

## Persisted data

The main transaction record retains the evidence used by Dashboard, Transactions, Reports, and detail views:

- Sensor/vehicle ID, lane, timestamp, station code/name/IP
- PCD file path and generated PCD image path
- LPR source image, OCR crop, plate, and province
- Overview capability/image link
- length, width, height, and speed
- source and PCD classifications, mapped labels/groups
- source/PCD/expected direction and wrong-way candidate

Operational Sensor events and processing-run state use their dedicated models. Derived daily report summaries are stored separately and never replace or rewrite `transaction_3ds`.

## Configuration ownership

- The repository-root `.env` supplies machine/runtime configuration.
- `station_config` supplies local station identity.
- Device/lane settings supply Sensor, camera, and PCD endpoints.
- MongoDB stores data locally on the Server machine by default.
- Historical collections are not dropped automatically.

## Compatibility boundaries

- Preserve Sensor TCP/XML and PCD HTTP behavior, naming, identity validation, and stored paths.
- Preserve active HTTP routes and consumed response shapes.
- Preserve Socket.IO events `data`, `graph`, `station`, and `summary-type`.
- Preserve LPR, OCR, and Overview correlation with the correct transaction/lane.
- One intended completed input creates exactly one MongoDB transaction.
- Do not add outbound business-system delivery without explicit owner approval and a dedicated contract review.

## Possible future improvements

The following are proposals, not claims about current behavior:

- richer lane-health history and retention controls
- a begin → end → exact PCD → LPR → OCR → completed quality funnel
- additional wrong-way, stop-and-go, height-alarm, headway, and gap analytics
- deeper raw Sensor class versus PCD class diagnostics

Any implementation must follow `docs/3D_PERFORMANCE_OPTIMIZATION_PLAN.md` and `docs/PERFORMANCE_TEST_CHECKLIST.md`.
