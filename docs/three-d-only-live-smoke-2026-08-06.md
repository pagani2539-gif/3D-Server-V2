# 3D-only live TCP smoke test

Date: 2026-08-06
Sensor: `192.168.121.103:12876`
Duration: 30 seconds
Mode: TCP/XML observation only

## Result

- TCP connection: connected successfully
- XML parser: received events successfully
- Disconnect: stopped cleanly
- PCD calls: 0
- MongoDB writes: 0
- Sensor configuration changes: 0

## Event counts

| Event | Count |
|---|---:|
| `sensor_status` | 1 |
| `transit_begin` | 4 |
| `transit_discard` | 2 |
| `transit_end` | 2 |
| `heartbeat` | 1 |

Unique transit event records observed: 8.

This confirms only the new TCP client and XML parser against the live Sensor.
It does not prove PCD readiness, Mongo persistence, frontend delivery, or WIM
delivery. Those remain separate controlled test gates.
