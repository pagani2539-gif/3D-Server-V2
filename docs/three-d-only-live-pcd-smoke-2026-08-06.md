# 3D-only live PCD smoke test

Date: 2026-08-06
Sensor: `192.168.121.103:12876`
Mode: one-shot authenticated PCD request

## Result

- Sensor TCP connection: successful
- PCD authentication/session: successful
- Requested transit ID: `71`
- HTTP status: `200`
- Content type: `application/octet-stream`
- Response length: `110236` bytes
- Response filename: `transit_1.pcd`
- PCD header `trs_id`: `61`
- Adapter classification: `mismatch`
- Retry count: `0`
- PCD body persisted: no
- MongoDB write: no

## Conclusion

This live sample proves the safety rule is required in the new service:

```text
HTTP 200 + filename != exact PCD identity
```

The new adapter correctly rejects this response because requested `transitId`
`71` does not equal PCD header `trs_id` `61`. The rotating filename is retained
only as diagnostic metadata and is not used for pairing.
