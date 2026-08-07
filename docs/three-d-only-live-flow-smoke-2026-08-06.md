# 3D-only live end-to-end flow smoke test

Date: 2026-08-06
Sensor: `192.168.121.103:12876`
Flow: TCP/XML → in-memory state → authenticated PCD retry → exact ID decision

## Observed sequence

| Transit | Sensor events | PCD behavior | Final state |
|---|---|---|---|
| `82` | begin → end | 3 attempts, all returned header `trs_id=62` | `PCD_FAILED` |
| `83` | begin → discard | no PCD request | `DISCARDED` |

For transit `82`, each PCD response returned HTTP `200` and a body of 17,906
bytes, but the PCD identity remained `62` instead of requested `82`. The new
flow therefore kept the record in `WAITING_PCD`, exhausted the configured
three attempts, and moved it to `PCD_FAILED`.

## Safety result

- No timestamp pairing
- No filename pairing
- No FileZilla/FTP read
- No completed emit
- No MongoDB write; repository was in-memory only
- Discarded transit did not call the PCD endpoint

This is the first live proof of the complete new correlation decision, not a
proof that the Sensor PCD writer is healthy. The Sensor-side queue/mismatch
problem remains an external readiness issue to be monitored.
