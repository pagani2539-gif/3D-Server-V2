# Reporting Phase 3 — Frontend Inspection and Data Quality

## Scope

Phase 3 adds inspection workflows on top of the Phase 2 Summary/Search APIs:

- advanced filters for plate, province, vehicle type, data status, lane, and time range;
- server-side pagination remains the source of truth for the transaction table;
- a keyboard-accessible transaction detail drawer with LPR, crop, Overview, and PCD evidence;
- clickable Data Quality Center issue rows for missing LPR, PCD, Overview, OCR, and province evidence;
- combined LPR and transaction-quality filters in the report query service.

## Compatibility

No legacy report route, Sensor/FTP contract, Socket.IO event, or WIM payload was changed. The Phase 2 endpoints accept the new optional filter fields; existing callers can continue using `status` and the original date/lane fields.

The current service process was not restarted during this phase. The source and client build contain the changes, but the live Port 3210 process must be restarted through the normal deployment procedure before the new backend routes/filters are available there.

## Verification

- `npx.cmd tsc --noEmit` — passed.
- Client Jest — 7 suites, 20 tests passed.
- `npm.cmd run build` in `client` — passed with Next.js static generation.
- `git diff --check` — passed; only normal CRLF normalization warnings were reported.

## Remaining before production use

- rebuild/restart the backend through the approved service procedure;
- run the compatibility checklist against the live service;
- measure Phase 3 filtered Summary/Search median and p95 after deployment;
- add Export and Manual Summary History in the next phase.
