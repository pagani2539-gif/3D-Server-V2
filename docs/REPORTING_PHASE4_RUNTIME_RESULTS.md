# Reporting Phase 4 — Export and Manual Summary History

> Historical record: Manual Summary History was later retired. The current report uses system-derived LPR counts and no longer exposes `/report-3d/lpr-summary`.

## Scope

- CSV export requests every server-side Search API page using the active date, lane, plate, province, vehicle type, LPR, and data-quality filters.
- Export is generated in the browser and does not mutate MongoDB or the transaction collection.
- Manual Summary History reads the existing authenticated `GET /report-3d/lpr-summary` route after load and after a successful save.

## Compatibility

The existing `POST /report-3d/lpr-summary` and `GET /report-3d/lpr-summary` contracts remain unchanged. No Sensor, FTP, Socket.IO, or WIM behavior was changed.

## Verification

- `npx.cmd tsc --noEmit` — passed.
- Client Jest — 7 suites, 21 tests passed.
- `npm.cmd run build` in `client` — passed with Next.js static generation.
- Export pagination and history calls are covered by `DashboardApi.test.js`.

## MongoDB smoke test

The compiled query service was called directly against the local MongoDB without restarting Port 3210. For `23-07-2026 00:00` through `24-07-2026 23:59`:

- Summary returned 3,525 transactions.
- LPR-complete filter returned 3,109 transactions.
- Combined `lpr_complete` + `needs_review` search returned 14 transactions; the first page returned 5.
- Overview evidence was present on the first combined result through the Overview link fallback.
- Quality totals were 61 missing PCD, 0 missing LPR, 0 missing Overview, 249 missing OCR, and 415 missing province.

## Operational note

The backend service process on Port 3210 was not restarted during implementation. The new query source must be deployed/restarted through the approved procedure before Phase 3/4 backend changes are live. Export and history UI should be tested against the authenticated deployed service before release.
