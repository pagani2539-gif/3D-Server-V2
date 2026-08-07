# Phase 4 gate report

Date: 2026-08-06

## Ready

- Candidate 3D-only core flow implemented.
- Candidate exact PCD identity rule is live-tested.
- Shadow comparator uses `(sensorId, transitId)` only.
- Canary evaluator has sample/failure/mismatch/duplicate gates.
- Read-only transaction API and health endpoints exist.
- Production entrypoint and startup preflight exist; WIM is rejected unless explicitly kept disabled.
- MongoDB driver is isolated to `three-d-only`; no legacy dependency was changed.
- Rollback boundary is defined: stop candidate, leave legacy active.
- Regression tests pass: 29/29.

## Not executed

- No live legacy-vs-candidate shadow window has been run.
- No canary lane has been selected.
- No production MongoDB has been connected or written.
- No frontend traffic has been switched.
- No WIM delivery has been enabled.
- No FileZilla/FTP setting or legacy source has been changed.
- No deploy, restart, or production process cutover has been performed.

## Required release inputs

1. Exact production Mongo URI/database/collection and secret source.
2. Deployment host/process name and approved runbook owner.
3. Frontend consumer endpoint/event owner and approved cutover window.
4. Canary lane and minimum sample count.
5. Explicit WIM enablement decision and compatibility test owner.

Until these inputs are supplied and measured, Phase 4 remains in migration
preparation rather than completed production cutover.
