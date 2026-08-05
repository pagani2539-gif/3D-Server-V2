# API/Web Folder Migration Baseline

## Scope

This baseline protects externally visible behavior while the repository layout
is migrated from a root API plus `client/` to separate `api/` and `web/`
packages.

The folder migration moves source/configuration ownership only. Runtime data
stays under the service-root `public/` directory; PM2 is not restarted and the
service is not deployed as part of this work.

## Current and target layouts

Legacy layout:

```text
<service>/
  src/
  dist/
  client/
  public/
```

Migrated layout:

```text
<service>/
  api/
    src/
    dist/
    package.json
    package-lock.json
    tsconfig.json
  web/
  public/
```

`public/` intentionally remains at the service root during the migration.
The root `package.json` is now an orchestration package for both services.
The web dependency boundary is complete: `socket.io-client` is declared and
installed in `web/`. The API dependency tree is installed in `api/`, including
Backend `socket.io` and its transitive `socket.io-client`. Root-level backend
smoke scripts were moved to `api/scripts/`; the remaining root migration gate
uses only built-in Node modules. The old root `node_modules/` was removed
during the Phase 7 cutover.

## Stable roots

| Root | Current value | Target value |
| --- | --- | --- |
| `SERVICE_ROOT` | repository root | repository root |
| `API_ROOT` | repository root | `<repository>/api` |
| `PUBLIC_ROOT` | `<repository>/public` | unchanged |
| `ASSET_ROOT` | `<repository>/src/asset` | `<repository>/api/src/asset` |

Database and integration values such as `public/sensor/pcd/...`,
`public/sensor/img/...`, and `public/lpr/images/...` remain relative stored
paths. Only filesystem access is resolved to an absolute path.

## Ports and processes

| Component | Contract |
| --- | --- |
| API | port `3210`, PM2 name `3d-api` |
| Web production | port `3220`, PM2 name `3d-web` |
| Web development | port `3221` |
| FTP | environment-controlled port and existing authentication behavior |

## HTTP route prefixes

The mounted prefixes are:

```text
/address
/api
/auth
/category
/contact
/content
/counter
/file
/notification
/overview-snapshot
/parking
/product
/provice
/public
/report
/report-3d
/sensor
/sensor-3d
/setting
/setting-device
/setting-third-party
/slide
/user
```

Route names, HTTP methods, query/body parameters, status codes, and response
shapes are outside the folder-migration change scope.

## Socket.IO contract

The current emitted event names are:

```text
data
graph
station
summary-type
```

Event names, payload shapes, transaction count, and ordering must not change.

## WIM contract

The folder migration must retain the existing POST destination lookup and these
payload mappings:

| Field | Source |
| --- | --- |
| `Id` | `id` |
| `pcdImg` | `pathPCDImage` |
| `lpr` | `pathImage` |
| `licensePlateNumber` | `license_plate` |
| `licensePlateProvince` | `province` |
| `lane` | `lane` |
| `vehicleType` | `typeCar` |
| `timeStamp` | `timestamp` converted to Unix milliseconds |
| `width` | `width` |
| `height` | `hight` |
| `length` | `long` |
| `stationId` | `stationId` |
| `stationIp` | `stationIp` |

One normally completed transaction must continue to produce exactly one WIM
send in the existing transaction order, after required PCD/LPR/OCR data is
complete.

## FTP and file contracts

- FTP root remains `SERVICE_ROOT`.
- The existing initial directory remains `../public/sensor/pcd`.
- FTP protocol, commands, authentication, and PCD naming are unchanged.
- `/public` continues to serve `PUBLIC_ROOT`.
- Stored paths continue to use forward slashes and the `public/...` prefix.
- Source assets are resolved through `ASSET_ROOT`.

## Automated gate

After compiling the API, run:

```powershell
npm.cmd run test:migration-contract
```

The gate checks the mounted route prefixes, ports, PM2 process names,
Socket.IO event names, WIM mappings, WIM POST call, FTP roots, runtime path
resolution, stored path format, and required source assets.

## Baseline validation

Before the preparatory migration refactor:

- Node.js: `24.18.0`
- Backend TypeScript compile: passed
- Frontend Jest: 8 suites and 28 tests passed
- Next.js production build: passed
- Vehicle-class map smoke: passed
- Vehicle-class MongoDB summary smoke: passed
- Overview MongoDB summary smoke: passed

Live Sensor, FTP upload, OCR, Socket.IO client, and WIM destination tests remain
controlled integration gates and must be run before deployment. The migration
does not authorize sending test WIM payloads or restarting production.

## Migration result

Phase 0 through Phase 4 completed:

- Backend source, compiled output, package manifest, lockfile, and TypeScript
  configuration are owned by `api/`.
- Frontend source, compiled output, package manifest, lockfile, and Next.js
  configuration are owned by `web/`.
- Runtime roots are centralized in `api/src/config/runtime-paths.ts`.
- Express static files resolve through `PUBLIC_ROOT`.
- FTP root resolves through stable `SERVICE_ROOT`; its initial directory is
  unchanged.
- PCD, LPR, overview image, crop, report, XML, JSON, and PDF filesystem access
  resolves through the centralized roots.
- MongoDB and WIM path values retain the `public/...` format.
- Unreachable legacy PCD download code after an unconditional return was
  removed; the active FTP readiness flow is unchanged.
- The migration contract gate passed with 23 mounted route prefixes, four
  Socket.IO event names, and all 13 WIM fields.
- Backend typecheck and build passed.
- Frontend Jest passed with 8 suites and 28 tests.
- Next.js production build passed.
- Read-only vehicle-class and overview HTTP/MongoDB smoke tests passed.

Validation after the physical folder move:

- API typecheck: passed.
- API build: passed.
- Web Jest: 8 suites and 28 tests passed.
- Web production build: passed.
- Web resolves `socket.io-client` from `web/node_modules`.
- Migration contract gate: passed with 23 mounted route prefixes, four
  Socket.IO events, and all 13 WIM fields.
- Overview and vehicle-class live route smokes: passed.
- MongoDB summary and `explain()` smokes: passed; the tested lane/timestamp
  query used `lane_1_timestamp_-1` and examined 50 keys/50 documents in 2 ms.

## Phase 7 cutover result

- The old PM2 entries `3d-api` and `3D-web` were stopped and removed; `Lpr`
  was left untouched.
- PM2 now runs `3d-api` from `api/dist/server.js` and `3d-web` from
  `web/node_modules/next/dist/bin/next` with both processes online.
- The root `node_modules/` directory was removed after API and web dependency
  trees were installed from their committed lockfiles.
- PM2 process state was saved with `Lpr`, `3d-api`, and `3d-web`.
- Web returned HTTP 200 on port 3220. The API summary endpoint returned HTTP
  200 with contract `overview.v1` and live total `2561`.

No Sensor connection change, FTP upload, OCR request, or WIM test delivery was
performed.
