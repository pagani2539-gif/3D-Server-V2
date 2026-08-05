# Reporting Phase 6 — Handoff and Deferred Release Gates

## Decision

The team has explicitly chosen to proceed to Phase 6 while deferring the remaining Phase 5 release-gate checks. Phase 5 is **not marked as passed** and the system must not be described as fully production-approved until the deferred checks are completed.

## Completed so far

- Summary/Search API is live on Port 3210.
- Legacy transaction count and new Summary/Search count matched at 3,542 during live verification.
- Pagination returned 50 records per page with no page overlap.
- Advanced filters and Data Quality filters returned expected results.
- Detail Drawer and CSV Export are implemented. Manual Summary was retired because the report now uses system-derived counts only.
- Reports UI is now split into separate Transaction Report and LPR Summary Report views under a Reports Hub; their filters and state are independent.
- Live performance sample: Summary median 427.02 ms / p95 490.79 ms; Search median 440.93 ms / p95 473.70 ms.
- PM2 `3d-api` was restarted with user approval; `3D-web` and `Lpr` were not restarted.
- PM2 `3D-web` was subsequently restarted with user approval; Port 3220 root and `?report=transactions` both returned HTTP 200.

## Deferred work from Phase 5

1. A real WIM staging destination or externally reachable mock endpoint is still required. The local in-process harness now verifies payload mapping, complete-send count `1`, and incomplete-send count `0`; it does not verify the live destination, ordering across real transactions, or network failure behavior.
2. Capture and compare Socket.IO snapshots for `summary-type`, `station`, `graph`, and `data`.
3. Run Sensor/FTP regression in staging or an isolated test instance: normal, slow, partial, missing, malformed, and large PCD files.
4. Review the historical `EADDRINUSE` entry recorded during the approved PM2 handoff. Current `3d-api` is online and owns Port 3210.
5. Re-run the full compatibility checklist and obtain 3D, Web, WIM, and Operations sign-off.

## Phase 6 handoff tasks

- Keep the [rollout runbook](REPORTING_ROLLOUT_RUNBOOK.md) as the execution procedure.
- Use the [Phase 6 sign-off checklist](REPORTING_PHASE6_SIGNOFF.md) to record evidence and owners.
- Run the read-only [live smoke script](../api/scripts/reporting-live-smoke.ps1) before and after an approved restart.

The script was executed successfully after the approved restart with a 3-round live sample: legacy/Summary/Search totals were all 3,566, pagination overlap was 0, Summary median/p95 was 491.32/515.98 ms, and Search median/p95 was 519.76/591.17 ms.

The rebuilt web process is online on Port 3220. Historical proxy `ECONNREFUSED` entries in the web log correspond to the API handoff window; the current web process reports `Ready`.
- Attach the WIM mock/staging URL and expected payload snapshot before WIM testing.
- Attach Socket.IO before/after snapshots.
- Record Sensor/FTP fixture names and staging process/port.
- Re-open Phase 5 before production release and mark each deferred item pass/fail.
- If any compatibility item fails, stop rollout and use the rollback section of the runbook.

## Current release status

**Reporting feature implementation:** ready for handoff.

**Full production release:** not approved; Phase 5 release gates remain open.
