# 3D-only system architecture and data flow

## Product boundary

The system owns the complete local 3D vehicle record: Sensor events, PCD, LPR, OCR, Overview image, station metadata, MongoDB reporting, API, Socket.IO, and Web UI. It does not deliver data to WIM/Central, Parking, Counter, or another business system.

## Runtime flow

```mermaid
flowchart LR
  S[3D Sensor TCP/XML] --> B[transit_begin]
  S --> E[transit_end]
  B --> O[Overview snapshot]
  B --> L[LPR image job]
  E --> P[Authenticated PCD HTTP download]
  P --> V[Validate PCD trs_id]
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

The PCD path is HTTP. FTP/FileZilla is not part of the active runtime flow.

## Raw Sensor evidence reviewed

Source: `docs/3d-sensor-live-2026-08-06.log`.

Observed event types:

| Event | Observed fields | Current role | Useful additional display |
| --- | --- | --- | --- |
| `sensor_status` | `status`, `alarms`, `tailgate_mode`, `photocell_status`, Sensor ID/type, timestamps | not persisted | Sensor state, active alarms, photocell/tailgate state, last status time |
| `heartbeat` | Sensor ID/type and timestamps | not persisted | last seen, connection age, heartbeat gaps, lane online/offline confidence |
| `traffic_status` | `status`, `avg_speed`, `lane`, timestamps | not persisted | live lane state and Sensor-reported average speed |
| `transit_begin` | `id`, `lane`, `lane_id`, timestamps, speed, radar/longitudinal/double triggers | starts image/PCD correlation | processing age, active vehicle per lane, trigger source |
| `transit_discard` | IDs, lane, timestamps, trigger flags | ignored as a completed transaction | discard count/rate and cleanup of pending jobs; never create a transaction |
| `transit_end` | dimensions, speed, classification, class name, direction, gap, headway, occupancy, reflectivity, position, wrong-way, stop-and-go, height alarm, axles, trigger flags | selected dimensions/class/direction are stored | headway/gap, occupancy duration, alarm flags, raw class comparison, raw-vs-PCD dimensions |

The sample also proves that HTTP 200 does not guarantee identity: the PCD endpoint returned rotating files whose `Main trs_id` differed from the requested transit ID. Completion must therefore continue to require exact `trs_id` equality.

## Current transaction data retained

The transaction collection keeps local evidence and derived values used by Dashboard, Transactions, Reports, and detail views:

- Sensor/vehicle ID, lane, timestamp, station code/name/IP
- PCD file and generated PCD image paths
- LPR source image, OCR crop, plate, and province
- Overview capability/image link
- length, width, height, speed
- source and PCD classifications, mapped class labels/groups
- source/PCD/expected direction and wrong-way candidate

## Recommended additive telemetry model

Do not overload the completed transaction document with every heartbeat. Add a time-series-style `sensor_telemetry` collection with short retention for `heartbeat`, `sensor_status`, and `traffic_status`, keyed by Sensor ID, configured lane, event timestamp, and event type. Store discard events in a separate compact operational-event collection or daily counters.

Recommended UI additions, in order:

1. Lane health: last heartbeat, last status, connection age, active alarms, and confidence source.
2. Data-quality funnel: begin → end → exact PCD → LPR → OCR → completed, including discard and mismatch counts.
3. Traffic safety: wrong-way, stop-and-go, height alarm, headway, and gap trends.
4. Classification quality: raw Sensor class versus PCD class and mapped display class.
5. Correlation diagnostics: requested transit ID versus returned PCD `trs_id`, retry count, and readiness latency.

## Refactor boundaries implemented

- Dedicated `station_config` replaces runtime dependence on Parking settings.
- Runtime WIM/Central, Parking, Counter, and third-party triggers are removed.
- Legacy CMS/catalog/contact/address/slide/upload and Parking routes/modules are removed.
- `/file/download-file` remains only as the backward-compatible downloader for PDFs created by the 3D report endpoint; upload and image-library operations are removed.
- OCR, LPR, Overview, Sensor TCP/XML, PCD HTTP, MongoDB, reports, health, users, Socket.IO, and Web UI remain.
- Historical database collections are left intact; no production data is dropped automatically.
