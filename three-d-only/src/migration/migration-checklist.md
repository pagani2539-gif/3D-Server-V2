# Phase 4 migration gates

This checklist is a release gate. It does not authorize deployment or traffic
switching by itself.

## Shadow

- [ ] Candidate and legacy observe the same Sensor lane window.
- [ ] Pair records only by `(sensorId, transitId)`.
- [ ] Compare state, lane, PCD identity, and completion count.
- [ ] Record candidate-only, legacy-only, mismatch, and duplicate outcomes.
- [ ] Candidate must not call WIM or emit a production frontend event in shadow.

## Canary

- [ ] Select one lane and one controlled time window.
- [ ] Set minimum sample count before making a decision.
- [ ] Set maximum PCD failure, processing failure, and shadow mismatch rates.
- [ ] Require zero duplicate completed records.
- [ ] Define rollback as stopping the candidate process and leaving legacy active.

## Cutover

- [ ] Owner approves measured shadow report.
- [ ] Owner approves exact Mongo target and credentials source.
- [ ] Frontend consumer accepts the new transaction API/publisher contract.
- [ ] WIM behavior is separately approved and tested if enabled.
- [ ] FileZilla/FTP is removed only after no core dependency remains.
- [ ] Legacy 3D flow remains recoverable until post-cutover verification ends.

No legacy source, Sensor setting, FileZilla setting, deployment, restart, or
traffic switch was changed while preparing this checklist.

## Current gate status

- Candidate core implementation: complete.
- Shadow comparator/canary evaluator: complete and unit-tested.
- Live legacy-vs-candidate shadow window: pending.
- Production Mongo target/credentials owner: pending.
- Frontend cutover owner: pending.
- FileZilla/FTP retirement: pending until the previous gates pass.
