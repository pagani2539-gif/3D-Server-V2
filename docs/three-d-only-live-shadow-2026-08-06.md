# 3D-only live shadow run

Date: 2026-08-06

## Runtime

- Sensor: `192.168.121.103:12876`
- Mongo database: `3d_v2`
- Mongo collection: `transit_3d`
- Health: `/health/live` and `/health/ready` returned `ok=true`
- WIM: disabled
- FTP/FileZilla: not used

## Observed behavior

- Sensor TCP events are received and persisted.
- Discarded transits become `DISCARDED` and do not request PCD.
- PCD HTTP authentication succeeds and responses return HTTP 200.
- The PCD response identity does not currently match the requested transit in
  the live stream. Examples observed: requested `318`, response `trs_id=308`;
  requested `319`, response `trs_id=289`; requested `320`, response
  `trs_id=300`.
- The candidate remains in `WAITING_PCD` while bounded retries continue; it
  does not mark a mismatched PCD as complete.
- Mongo `_id` handling was corrected so Mongo storage metadata is not copied
  into replacement documents. No new immutable `_id` errors were observed
  after the fix.

## Gate status

The candidate is online for shadow observation only. It is not approved for
frontend cutover or WIM delivery until the PCD identity mismatch is explained
and the exact-match rate is measured against the canary gate.

## Detailed PCD endpoint check

- Repeating the same direct request for `transitId=2394` five times returned
  HTTP 200 each time, but always returned `trs_id=2384`, the same
  `pcd_name=transit_20260806-223633_id2384.pcd`, and the same content length.
- The five request durations were approximately 64-378 ms, so the repeated
  wrong response is not explained by a slow transfer or TCP disconnect.
- Stored mismatch offsets show a strong rolling pattern: requested ID minus
  returned `trs_id` was 10 for 607 records, 20 for 314, 30 for 176, and then
  decreasing counts at 40, 50, 60, and higher.
- The HTTP `Content-Disposition` filename is a slot-style name such as
  `transit_4.pcd`, while the PCD header contains the actual embedded identity.

This evidence points to the existing PCD endpoint or its internal generation/
rolling queue semantics. It does not point to FileZilla or a lost Sensor TCP
event. The endpoint contract must be confirmed with the vendor or server
implementation before production cutover.
