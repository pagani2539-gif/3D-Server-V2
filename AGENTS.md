# AGENTS.md

## Scope

These instructions apply to the entire `3Dservice` repository.

## Project context

This is a legacy TypeScript 3D vehicle-processing service running on the intentionally selected Node.js 24 runtime. It:

- receives 3D Sensor events over TCP/XML
- downloads PCD files from the Sensor through authenticated HTTP
- reads LPR and overview camera images and calls OCR
- stores 3D transactions in MongoDB
- publishes local web updates through Socket.IO
- provides local 3D dashboard, transaction, report, health, user, and configuration APIs

The product is intentionally 3D-only. WIM/Central, Parking, Counter, CMS/catalog, and other business-system integrations are retired and must not be reintroduced without explicit owner approval.

## Required reading before 3D processing changes

Read these documents before editing Sensor, PCD, MongoDB reporting, Socket.IO, LPR, OCR, or Overview code:

1. `docs/3D_PERFORMANCE_OPTIMIZATION_PLAN.md`
2. `docs/WIM_COMPATIBILITY_CONTRACT.md` (retirement and egress boundary)
3. `docs/PERFORMANCE_TEST_CHECKLIST.md`

## Hard compatibility constraints

Do not change any of the following incidentally:

- TCP/XML protocol received from the 3D Sensor
- PCD HTTP login/download behavior, paths, naming, identity validation, or stored path format
- existing active HTTP route names, query parameters, or externally consumed response shapes
- Socket.IO event names or payload shapes
- LPR, OCR, or Overview behavior and stored paths
- transaction ordering and one-record-per-intended-input behavior
- Node.js runtime range (`>=24 <25`)

Do not add outbound delivery of transaction data to WIM/Central, Parking, Counter, or another business system without explicit owner approval and a dedicated contract review.

## Performance workflow

1. Inspect the real code path and current Git diff before proposing an edit.
2. Capture or review baseline timing before changing behavior.
3. Make one optimization phase at a time.
4. Preserve active external payloads with golden before/after comparisons.
5. Verify transaction count and ordering.
6. Run the relevant items in `docs/PERFORMANCE_TEST_CHECKLIST.md`.
7. Report measured results and remaining bottlenecks separately.
8. Keep each phase independently reviewable and reversible.

Do not claim an optimization is successful based only on code inspection. Use production-like PCD files and report median/p95 when runtime access is available.

## Known bottlenecks

- PCD readiness and processing in `src/service/sensor3d.service.ts`
- duplicate filtering in `src/controller/sensor3d.controller.ts`
- report queries in `src/service/report3d.service.ts`
- OCR HTTP calls on the transaction critical path
- PCD parsing and synchronous chart rendering sharing one Node.js process with HTTP and Socket.IO
- incomplete MongoDB compound-index coverage

Treat these as investigation leads and re-measure before and after edits.

## Safe optimization boundaries

Normally acceptable when observable results remain identical:

- removing redundant internal loops
- precomputing loop constants
- consolidating equivalent MongoDB queries into one aggregation
- adding verified indexes
- caching immutable transformed PCD results
- improving Sensor HTTP file readiness without changing naming or identity checks
- adding structured stage timing

Require explicit user approval before changing Sensor protocol, PCD HTTP authentication/download semantics, transaction triggers, OCR/LPR/Overview failure semantics, or any active external payload/route contract.

## Important source locations

- Sensor TCP flow: `api/src/feature/stream-3d.feature.ts`
- PCD HTTP client: `api/src/service/pcd-http.service.ts`
- 3D transaction processing: `api/src/service/sensor3d.service.ts`
- PCD API: `api/src/controller/sensor3d.controller.ts`
- MongoDB transaction stream and Socket.IO emits: `api/src/feature/transit-data.feature.ts`
- Reports: `api/src/service/report3d.service.ts` and `api/src/service/report3d-query.service.ts`
- LPR/Overview snapshots: `api/src/service/camera-snapshot.service.ts`
- Transaction schema: `api/src/model/transaction-3d.model.ts`
- Local station configuration: `api/src/service/station-config.service.ts`
- Process configuration: `pm2.yaml`

## Build and validation

Preferred checks:

- repository TypeScript compiler configuration
- PCD endpoint output against representative golden files
- Socket.IO payload snapshots
- exactly one MongoDB transaction per intended input
- fast, slow, partial, missing, and mismatched Sensor HTTP PCD responses
- OCR/LPR/Overview success and failure cases
- large PCD files and simultaneous lanes
- no retired outbound business-integration calls in runtime source

Do not install or update dependencies without user approval.

## Git and editing safety

- Preserve unrelated user changes in a dirty worktree.
- Do not stage, commit, push, deploy, or restart production unless explicitly requested.
- Do not combine protocol changes, dependency upgrades, or broad unrelated refactors with a performance optimization.
- Before a broad commit, confirm the intended staging scope with the user.
- Document measured user-visible impact, not only implementation diff.
