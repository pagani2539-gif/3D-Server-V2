# Reporting Phase 5 — Compatibility and Regression Results

## Read-only verification

The compiled reporting service was called directly against the local MongoDB without restarting Port 3210. For `23-07-2026 00:00` through `24-07-2026 23:59`:

- Legacy `Report3DService.getTransaction` count: 3,535.
- New Summary total: 3,535.
- New Search total: 3,535; page size 50; 71 pages.
- Lane 1: legacy 1,873, Summary 1,873.
- Lane 2: legacy 1,662, Summary 1,662.
- The new combined `lpr_complete + needs_review` filter returned 14 records and preserved Overview link evidence.

## Contract checks

- Node.js: v24.18.0.
- TypeScript compile: passed.
- Client tests: 7 suites, 21 tests passed.
- Client production build: passed.
- Legacy transaction routes remain registered, including `/transaction` and `/transaction-summary`. The retired `/lpr-summary` manual-summary route is no longer registered.
- Socket.IO event names remain `summary-type`, `station`, `graph`, and `data`.
- WIM mapping remains the existing field set: `Id`, `pcdImg`, `lpr`, `licensePlateNumber`, `licensePlateProvince`, `lane`, `vehicleType`, `timeStamp`, `width`, `height`, `length`, `stationId`, and `stationIp`.

## Release gate still open

## Live verification after approved restart

- Restarted only PM2 `3d-api`; `3D-web` and `Lpr` were not restarted.
- `3d-api` is online on Node.js v24.18.0, and PID 14396 owns Port 3210.
- Root health response returned HTTP 200.
- Live Summary total: 3,542; live legacy transaction total: 3,542; live Search total: 3,542.
- Search page 1/page 2 returned 50 records each with zero overlap.
- Combined `lpr_complete + needs_review`: 14 records.
- Vehicle type 7 filter: 1,885 records.
- `missing_ocr` filter: 249 records; `needs_review` filter: 430 records.
- The former Manual Summary History check is retired with the feature; historical `lpr_summary` documents are preserved.
- Live performance, 30 measured rounds after 3 warmups: Summary median 427.02 ms/p95 490.79 ms; Search median 440.93 ms/p95 473.70 ms.

## Release gate still open

The PM2 restart and live report checks passed. Full release sign-off still requires authenticated response snapshots, Socket.IO payload snapshots, WIM send count/order, and Sensor/FTP slow/partial-input cases. The restart also recorded a historical `EADDRINUSE` during the handoff, but the current process is online and owns Port 3210; this should be reviewed in the deployment log before production sign-off.
