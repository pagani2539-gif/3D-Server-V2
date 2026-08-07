# Compatibility Harness Results

> รายงานนี้เป็นผลจากการรันในช่วงเวลาที่ระบุ ไม่ใช่ live status ปัจจุบัน ตัวเลขในรายงาน
> ต้องรันซ้ำก่อนใช้เป็นหลักฐานส่งมอบเครื่องหรืออนุมัติ Production

## Run

Command:

```powershell
npm.cmd --prefix api run test:compatibility
```

The harness uses the running API and MongoDB read-only. WIM delivery is
monkey-patched to an in-process mock; no request is sent to a real WIM/Central
destination.

## Results

- API/Web runtime: `http://127.0.0.1:3210` and the current MongoDB database.
- Overview summary: HTTP 200, contract `overview.v1`, total `2,561`.
- Report summary: total `2,561`; Lane totals equal total.
- Report search: total `2,561`, page 1, page size 50; response item keys captured.
- Measurement statistics: total `2,561`, complete `2,482`.
- Measurement units: dimensions `m`, speed `km/h`; status partition and
  length/width/height/speed histogram totals equal the complete count; Lane and
  vehicle-class totals equal the total count.
- PCD fixture: `api/src/asset/pcd/69848.pcd`; parsed class `Truck`, class ID `6`,
  CMK `500`, direction `I`.
- Live PCD response: `{ header, data }`, the latest transaction sample had
  `2,749` points (the live sample count can vary), and every point had three
  finite numeric values.
- WIM mock: POST destination shape verified, all 13 fields and timestamp type
  verified, complete fixture send count exactly `1`, three incomplete
  PCD/LPR/OCR fixtures send count `0`, and no real network request made.
- Socket.IO: connected successfully and observed payload shapes for
  `graph`, `station`, and `summary-type`.

## Limitations still open

- `data` Socket.IO payload is emitted by a MongoDB transit change. The harness
  intentionally does not insert or mutate a transit record, so it verifies the
  event name statically but does not manufacture a production event snapshot.
- Real Sensor TCP/XML, FTP timing/failure cases, OCR success/failure, and WIM
  staging endpoint tests remain controlled integration gates.
- The run is a current runtime compatibility check, not a before/after WIM
  golden comparison against an archived production capture.
