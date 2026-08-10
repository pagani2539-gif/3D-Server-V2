# Retired outbound integrations and 3D egress boundary

Status: WIM/Central delivery retired by owner direction on 2026-08-09.

This file keeps its historical name because existing project guidance links to it. It no longer defines a WIM payload contract.

## Runtime boundary

The 3D service may make network calls only for its active 3D pipeline:

- Sensor TCP/XML event input
- authenticated Sensor PCD download over HTTP
- LPR camera image retrieval
- Overview camera snapshot retrieval
- OCR request for the LPR image
- MongoDB and local Socket.IO/API traffic

The service must not send transaction data to:

- WIM or a Central destination
- Parking systems
- Counter systems
- Azure Logic Apps or another generic third-party workflow
- any other business system not explicitly approved as part of the 3D product

## Retired behavior

The following are deliberately removed:

- `setting_third_parties` runtime lookup and Central URL settings
- WIM payload mapping and delivery state fields
- WIM delivery from MongoDB change streams or PCD backfill
- Parking transaction trigger
- Counter trigger
- WIM health and settings UI

Historical MongoDB collections are not dropped automatically. Local station identity is copied once from the former station record into `station_config` when no dedicated station configuration exists. Runtime transaction processing then uses only `station_config`.

## Change control

Reintroducing an outbound business integration requires explicit owner approval, a dedicated API/data contract, authentication and secret-management review, retry/idempotency design, and tests proving it cannot delay or duplicate the local 3D transaction pipeline.
