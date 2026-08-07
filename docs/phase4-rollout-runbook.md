# 3D-only Phase 4 rollout runbook

## Recommended production values

- Separate Mongo database: `3d_v2`
- Separate collection: `transit_3d`
- Separate process: `three-d-only`
- Candidate API port: `3103` if unused
- Candidate health port: `3104` if unused
- WIM: disabled until canary acceptance passes
- FileZilla/FTP: unchanged during shadow and canary

## Step 1: Configure

- [ ] Set `THREE_D_MONGO_URI`, `THREE_D_MONGO_DB`, and collection.
- [ ] Set Sensor host/port and direct PCD URL.
- [ ] Set PCD credentials from a secret store; never commit them.
- [ ] Set a dedicated artifact root.
- [ ] Confirm `THREE_D_WIM_ENABLED=false`.
- [ ] Confirm ports are unused.

## Step 2: Shadow

- [ ] Start the candidate separately from legacy.
- [ ] Observe at least 100 transit records.
- [ ] Compare by `sensorId + transitId`.
- [ ] Do not emit production frontend events or WIM.
- [ ] Produce a shadow report.

## Step 3: Canary

- [ ] Select the lowest-traffic lane.
- [ ] Require at least 100 samples.
- [ ] Require exact PCD match >= 99%.
- [ ] Require `PCD_FAILED <= 1%`.
- [ ] Require `PROCESSING_FAILED = 0`.
- [ ] Require duplicate completed = 0.
- [ ] Keep legacy active for rollback.

## Step 4: Cutover

- [ ] Frontend owner approves the new API/event contract.
- [ ] WIM remains disabled until separately approved.
- [ ] Enable candidate frontend traffic for the selected lane.
- [ ] Monitor health, state distribution, PCD mismatch, and duplicate count.
- [ ] Expand lanes only after each gate passes.

## Step 5: Retire legacy dependencies

- [ ] Confirm the candidate has no FTP/FileZilla reads or writes.
- [ ] Confirm no production transaction references legacy PCD paths.
- [ ] Disable FileZilla/FTP only in a separately approved change window.
- [ ] Keep legacy rollback capability until post-cutover verification completes.
