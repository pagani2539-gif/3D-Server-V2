# Reporting Phase 6 — Sign-off Checklist

Use this document during handoff. A checked item must include evidence or a linked log.

## Reporting implementation

- [x] Summary/Search API implemented and live-tested.
- [x] Server pagination verified with no overlap.
- [x] Advanced filters and Data Quality filters verified.
- [x] Detail Drawer and evidence fallback implemented.
- [x] CSV Export uses system-derived report counts.
- [x] Manual Summary UI and API code removed; historical MongoDB documents were not deleted.
- [x] Reports Hub separates Transaction Report from LPR Summary Report.
- [x] Transaction filters/state are isolated from Manual LPR filters/state.
- [x] Client tests, TypeScript compile, and production build passed.
- [x] Live smoke script added: `api/scripts/reporting-live-smoke.ps1`.
- [x] Rebuilt web process restarted and Port 3220 returned HTTP 200 for the Reports query URL.

## Local compatibility evidence

- [x] `api/scripts/compatibility-harness.js` verifies HTTP/report/measurement contracts and current PCD response shape.
- [x] In-process WIM mock verifies the complete fixture sends exactly once and three incomplete PCD/LPR/OCR fixtures send zero times.
- [x] API/Web migration contract verifies 23 mounted routes, four Socket.IO event names, and all 13 WIM fields.

## Release gates deferred from Phase 5

- [ ] WIM test endpoint/mock attached.
- [ ] WIM payload snapshot matches the compatibility contract.
- [ ] Complete transaction sends exactly once.
- [ ] Incomplete PCD/LPR/OCR transaction sends zero times.
- [ ] Socket.IO snapshots match: `summary-type`, `station`, `graph`, `data`.
- [ ] Sensor/FTP normal, slow, partial, missing, malformed, and large PCD cases pass in staging.
- [ ] Historical `EADDRINUSE` handoff log reviewed.
- [ ] 3D owner sign-off.
- [ ] Web owner sign-off.
- [ ] WIM owner sign-off.
- [ ] Operations sign-off.

## Release decision

Current decision: **Handoff ready; production release not approved until all deferred gates above are checked.**

## How to run the read-only smoke check

```powershell
.\api\scripts\reporting-live-smoke.ps1 -BaseUrl http://127.0.0.1:3210 -StartDate '23-07-2026 00:00' -StopDate '24-07-2026 23:59' -Rounds 10
```

Add `-Token '<token>'` when the environment requires authentication. The script only reads report endpoints and exits with code 1 if legacy parity or pagination checks fail.
