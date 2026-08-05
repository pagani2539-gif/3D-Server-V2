# Reporting Rollout Runbook

Use this runbook only during an approved service maintenance window.

## 1. Pre-flight

- Confirm Node.js is `v24.x` and MongoDB is reachable.
- Preserve the current process and record its start time/PID.
- Confirm the frontend environment points to the intended API URL.
- Keep the existing Sensor, FTP, Socket.IO, and WIM configuration unchanged.

## 2. Deploy

1. Build the backend with the repository TypeScript configuration.
2. Build the web application with `npm run build` from `web`.
3. Restart the backend and web process through the approved PM2/service procedure.
4. Do not run destructive database commands. The reporting indexes are additive.

## 3. Smoke test

- Authenticate and call `POST /report-3d/summary` for a known window.
- Call `POST /report-3d/transactions/search` with page 1 and page 2; confirm no overlap.
- Test plate, province, vehicle type, LPR status, transaction status, and each Data Quality issue filter.
- Open a row and verify LPR, crop, Overview, and PCD evidence behavior for complete and incomplete records.
- Export a filtered CSV and confirm the exported total equals the Search API total.
- Confirm the LPR report export contains only system-derived counts and does not call a manual-summary endpoint.

## 4. Compatibility gate

- Verify the legacy transaction route and response shape are unchanged.
- Verify Socket.IO payload snapshots are unchanged.
- Verify WIM method, destination, field set/types, ordering, and exactly-once send behavior.
- Verify no incomplete PCD/LPR/OCR transaction is sent to WIM.

## 5. Rollback

If a compatibility check fails, stop rollout, restore the previous application artifact/process, and leave the additive indexes in place unless the database owner explicitly requests index removal. Do not reset or overwrite unrelated working-tree changes.
