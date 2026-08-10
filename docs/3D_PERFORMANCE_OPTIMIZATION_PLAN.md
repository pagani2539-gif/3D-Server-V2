# 3D performance optimization plan

## Scope

Optimize the local 3D pipeline while preserving Sensor TCP/XML, authenticated PCD HTTP download, LPR/OCR/Overview, MongoDB, Socket.IO, and active HTTP response contracts. WIM/Central, Parking, and Counter are retired and are outside the pipeline.

## Current critical path

1. Sensor sends `transit_begin` over TCP/XML.
2. The service captures the Overview image when enabled.
3. Sensor sends `transit_end` and measurement metadata.
4. The service downloads the exact PCD over authenticated HTTP and validates its transaction identity.
5. The service retrieves LPR imagery and calls OCR.
6. It parses/renders PCD, maps dimensions/classification, and stores one MongoDB transaction.
7. MongoDB change stream refreshes local Socket.IO dashboard summaries.

## Measurement stages

Capture duration and outcome for Sensor event correlation, Overview capture, PCD HTTP login/list/download/identity validation, PCD parse/render, LPR capture, OCR, station lookup, MongoDB save, and Socket.IO refresh. Report median and p95 from production-like samples.

## Optimization phases

1. Establish representative fast, slow, partial, missing, mismatched, large-file, and simultaneous-lane baselines.
2. Remove redundant CPU/database work without changing payloads.
3. Improve PCD readiness and caching while preserving HTTP authentication, exact identity validation, naming, and stored paths.
4. Optimize report aggregations and verified compound indexes.
5. Move CPU-heavy PCD rendering away from latency-sensitive HTTP/Socket work only after parity and failure-isolation tests exist.

## Release gates

- One intended Sensor transaction creates exactly one MongoDB transaction.
- PCD output and stored paths match golden fixtures.
- LPR, OCR, and Overview evidence remains attached to the correct transaction.
- Socket.IO event names and payload shapes remain unchanged.
- No WIM/Central, Parking, Counter, or generic third-party outbound call exists.
- Median/p95 and failure behavior are measured, not inferred from source inspection.
