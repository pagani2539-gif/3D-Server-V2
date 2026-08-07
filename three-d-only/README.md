# 3D-only service foundation

This is the isolated foundation for the replacement 3D service. It is not
wired into the legacy `api/` application and it does not read FTP/FileZilla
directories.

## Current scope

- TCP/XML frame extraction for the observed LaserTransversal events
- transit correlation by Sensor `id`
- explicit transit state machine
- authenticated HTTP PCD retrieval through `file_pcd_download.php?id=<id>`
- PCD header identity validation using `Main trs_id`
- bounded PCD readiness retries with explicit `PCD_FAILED` outcome
- repository contract with version checks for idempotent state persistence
- Mongo collection adapter contract with unique identity indexes
- runtime Mongo lifecycle with environment-only configuration and ping health check
- first end-to-end internal flow from Sensor event persistence through exact PCD verification
- PCD ASCII validation/point parsing after exact identity verification
- ID-based PCD artifact storage boundary without timestamp or FTP/FileZilla paths
- native Mongo factory and `/health/live` / `/health/ready` endpoint contract
- read-only transaction API at `/3d/transits/:sensorId/:transitId`
- structured stage logging without credentials
- unit tests for fragmented XML, duplicate events, discard, and PCD mismatch

## Deliberate exclusions

- FTP/FileZilla
- timestamp or filename-based matching
- MongoDB
- Socket.IO/frontend emit
- LPR/OCR/overview camera
- WIM delivery

Those integrations will only be added after the core identity and readiness
behavior is stable and tested.

## Local verification

The repository's existing TypeScript toolchain can compile this isolated
project without changing the legacy project. From the repository root:

```powershell
node api/node_modules/typescript/bin/tsc -p three-d-only/tsconfig.json
node --test three-d-only/dist/test/*.test.js
```

The native MongoDB driver is installed only in this isolated project. No
dependency in the legacy `api/` project was changed.

The native Mongo driver is declared and installed in `package.json` for the
new project. It has not been connected to a production MongoDB during this
session.

## Start in shadow mode

Build the isolated service, provide the required values through a secure
environment or secret store, and keep WIM disabled:

```powershell
node api/node_modules/typescript/bin/tsc -p three-d-only/tsconfig.json
$env:THREE_D_WIM_ENABLED='false'
node three-d-only/dist/runtime/main.js
```

The service refuses to start when MongoDB, Sensor, PCD, or artifact-root
configuration is missing. It starts the read-only API and health endpoints,
persists candidate transactions in the configured Mongo collection, and does
not send WIM or use FTP/FileZilla.

## Controlled Sensor smoke test

After compiling, the TCP-only smoke test can run without MongoDB or PCD calls:

```powershell
$env:THREE_D_SMOKE_DURATION_MS='30000'
node three-d-only/scripts/live-sensor-smoke.mjs
```

The test only observes XML events and then disconnects. It does not write
transactions, download PCD files, or change Sensor settings.

The one-shot PCD smoke test requires credentials through process environment:

```powershell
$env:THREE_D_PCD_USER='admin'
$env:THREE_D_PCD_PASSWORD='use-secret-from-secure-input'
node three-d-only/scripts/live-pcd-smoke.mjs
```

It requests only the first observed `transit_end` and performs no retry.

The end-to-end smoke test runs the new in-memory flow with up to three PCD
attempts. It does not write MongoDB or emit frontend/WIM data:

```powershell
node three-d-only/scripts/live-flow-smoke.mjs
```

## Runtime configuration

The runtime requires these values and does not provide database credentials or
host defaults:

```text
THREE_D_MONGO_URI=mongodb://user:password@host:27017
THREE_D_MONGO_DB=three_d
THREE_D_MONGO_COLLECTION=three_d_transits
```

Application configuration also requires explicit Sensor, PCD credential, and
artifact-root values. WIM defaults to disabled and must be explicitly enabled
after the canary gates pass.
