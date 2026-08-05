# AGENTS.md

## Scope

These instructions apply to the entire `3Dservice` repository.

## Project context

This is a legacy TypeScript 3D vehicle-processing service running on the
intentionally selected Node.js 24 runtime. It:

- receives 3D Sensor events over TCP/XML
- receives PCD files through FTP
- reads LPR images and calls OCR
- stores transactions in MongoDB
- publishes web updates through Socket.IO
- sends completed 3D transaction data to the WIM/central system

Performance work must preserve all external integration contracts.

## Required reading before performance changes

Read these documents before editing 3D processing, PCD, MongoDB reporting, Socket.IO, FTP, or WIM code:

1. `docs/3D_PERFORMANCE_OPTIMIZATION_PLAN.md`
2. `docs/WIM_COMPATIBILITY_CONTRACT.md`
3. `docs/PERFORMANCE_TEST_CHECKLIST.md`

If a requested change conflicts with the WIM compatibility contract, stop and ask the user for explicit direction. Do not infer permission to change the integration.

## Hard compatibility constraints

Do not change any of the following as part of performance work:

- TCP/XML protocol received from the 3D Sensor
- FTP protocol, authentication behavior, commands, paths, or PCD naming convention
- existing HTTP route names, query parameters, or externally consumed response shapes
- Socket.IO event names or payload shapes
- WIM/central destination lookup, HTTP method, payload field names, field types, units, or meanings
- the rule that a normal completed transaction is sent to WIM exactly once
- transaction ordering relied on by WIM

Never send WIM data before required PCD, LPR, and OCR-derived values are complete.

The current WIM payload contract includes:

- `Id`
- `pcdImg`
- `lpr`
- `licensePlateNumber`
- `licensePlateProvince`
- `lane`
- `vehicleType`
- `timeStamp` in Unix milliseconds
- `width`
- `height`
- `length`
- `stationId`
- `stationIp`

## Performance workflow

1. Inspect the real code path and current Git diff before proposing an edit.
2. Capture or review baseline timing before changing behavior.
3. Make one optimization phase at a time.
4. Preserve external payloads with golden before/after comparisons.
5. Verify WIM send count and ordering, not only payload shape.
6. Run the relevant items in `docs/PERFORMANCE_TEST_CHECKLIST.md`.
7. Report measured results and remaining bottlenecks separately.
8. Keep each phase independently reviewable and reversible.

Do not claim an optimization is successful based only on code inspection. Use production-like PCD files and report median/p95 when runtime access is available.

## Known bottlenecks

- `src/service/sensor3d.service.ts` has a fixed 4,000 ms delay before PCD processing.
- `src/controller/sensor3d.controller.ts` performs redundant O(n squared) duplicate filtering.
- `src/service/report3d.service.ts` performs sequential vehicle-type and hourly count queries.
- Counter and OCR HTTP calls are on the transaction critical path.
- PCD parsing and synchronous chart rendering share one Node.js process with HTTP and Socket.IO.
- MongoDB indexes do not cover all common compound lookups.

Treat these as investigation leads. Re-measure them before and after edits.

## Safe optimization boundaries

Normally acceptable when externally observable results remain identical:

- removing redundant internal loops
- precomputing loop constants
- consolidating equivalent MongoDB queries into one aggregation
- adding verified indexes
- caching immutable transformed PCD results
- detecting local file readiness after the existing FTP upload instead of sleeping for a fixed duration
- adding structured stage timing

Require explicit user approval before:

- changing Sensor or FTP behavior
- moving WIM delivery to a different trigger
- changing retry, timeout, or failure semantics that may affect WIM delivery
- sending incomplete data earlier for perceived web speed
- changing any external payload or route contract

## Important source locations

- Sensor TCP flow: `src/feature/stream-3d.feature.ts`
- FTP server: `src/ftp/server.ts`
- 3D processing and WIM mapping: `src/service/sensor3d.service.ts`
- PCD API: `src/controller/sensor3d.controller.ts`
- MongoDB transaction stream and Socket.IO emits: `src/feature/transit-data.feature.ts`
- Report queries: `src/service/report3d.service.ts`
- HTTP wrapper: `src/common/http-service.ts`
- Transaction schema: `src/model/transaction-3d.model.ts`
- Process configuration: `pm2.yaml`

## Build and validation

The project keeps a legacy TypeScript/dependency stack but intentionally targets
Node.js 24 (`>=24 <25`). Do not change that runtime range, or upgrade dependencies,
as an incidental part of performance work. Treat any future runtime migration as
a dedicated, explicitly approved change. See `docs/NODE24_RUNTIME.md`.

Preferred checks:

- use the repository's existing TypeScript compiler configuration
- compare PCD endpoint output against golden representative files
- compare Socket.IO payload snapshots
- compare sanitized WIM requests field-by-field
- verify exactly one MongoDB transaction and one WIM send per intended input
- test fast, slow, partial, and missing FTP uploads
- test large PCD files and simultaneous lanes

Do not install or update dependencies without user approval.

## Git and editing safety

- Preserve unrelated user changes in a dirty worktree.
- Do not stage, commit, push, deploy, or restart production unless explicitly requested.
- Do not combine protocol changes, dependency upgrades, or broad refactors with a performance optimization.
- Before a broad commit, confirm the intended staging scope with the user.
- Document the measured user-visible impact, not only the implementation diff.

