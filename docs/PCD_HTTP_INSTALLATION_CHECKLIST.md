# PCD HTTP Installation Checklist

The active PCD acquisition path does not require FTP or FileZilla on the Sensor
or API host. The API retrieves the PCD from the Sensor after `transit_end`.
If a local PCD file already exists at the stored path, the backend validates and
uses that file first; HTTP is the backfill path when the local file is missing
or has the wrong transaction identity.

## Required environment

Set the Sensor HTTP credentials in the API environment when the Sensor
requires login:

```text
PCD_HTTP_USER=<sensor-user>
PCD_HTTP_PASSWORD=<sensor-password>
PCD_HTTP_TIMEOUT_MS=10000
```

The lane's `pcdServer` must point to the Sensor PCD endpoint, for example:

```text
http://<sensor-ip>/file_pcd_download.php
```

## Safety rules

- The API requests `?id=<transit_id>`.
- HTTP 200 alone is not sufficient.
- The PCD header `trs_id` must exactly equal the XML `transit_end.id`.
- Mismatch, missing, invalid, and timeout responses remain pending and are
  never saved as a completed PCD transaction.
- Downloaded files are written to a temporary `.part-*` file and renamed only
  after the identity check passes.

## Smoke test

1. Confirm the API can reach the Sensor HTTP endpoint; no local FTP listener is required.
2. Confirm the API log contains `pcd_http_fetch` with `state:"exact-match"`.
3. Confirm the matching file appears under
   `public/sensor/pcd/YYYY/MM/DD/LaneN/Laser`.
4. Confirm `pcd_backfill_completed` follows the exact-match event.
5. Run at least 20 live transits and measure exact-match rate and p95 latency.

If the Sensor returns a rotating-slot PCD with a different `trs_id`, stop
production cutover and obtain an exact-transit lookup contract from the
vendor.
