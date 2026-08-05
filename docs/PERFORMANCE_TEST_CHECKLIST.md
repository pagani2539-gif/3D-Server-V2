# 3D Service Performance Test Checklist

## Build และ Scope

- [ ] ยืนยัน `node --version` เป็น Node.js 24 (`>=24 <25`) ตาม runtime ที่โครงการตั้งใจรองรับ
- [ ] TypeScript compile ผ่านด้วย Node.js 24
- [ ] ไม่เปลี่ยน Sensor route, FTP, Socket event หรือ WIM contract
- [ ] Git diff มีเฉพาะ optimization, test และ timing log ที่เกี่ยวข้อง

## Performance Baseline

| Metric | Before | After | Target |
| --- | ---: | ---: | ---: |
| `transit_end` ถึง PCD ready median | | | |
| `transit_end` ถึง PCD ready p95 | | | |
| PCD parse/transform median | | | |
| OCR median/p95 | | | |
| MongoDB save ถึง `station` emit median/p95 | | | |
| หลังไฟล์พร้อมถึง web emit | | | <= 1.5 s |
| เปิด PCD ปกติ | | | <= 500 ms |
| เปิด PCD ใหญ่ p95 | | | กำหนดก่อน release |

## PCD

- [ ] Response ยังเป็น `{ header: {}, data: [...] }`
- [ ] Point values ตรงกับ golden result
- [ ] Large PCD ไม่มี quadratic slowdown
- [ ] Missing/partial/malformed file ไม่ทำให้ service crash
- [ ] ไม่อ่านไฟล์ก่อน upload เสร็จ
- [ ] เปิด Transaction เดิมได้ผลเหมือนเดิม

## Web และ Socket.IO

- [ ] `/sensor-3d/pcd` และ query parameter เดิม
- [ ] `summary-type` payload ตรงเดิม
- [ ] `station` payload ตรงเดิม
- [ ] `graph` payload ตรงเดิม
- [ ] หนึ่ง Transaction แสดงหนึ่งครั้ง

## Sensor และ FTP

- [ ] TCP/XML behavior เดิม
- [ ] FTP host/port/auth/commands/path เดิม
- [ ] PCD filename/directory convention เดิม
- [ ] FTP เร็วเริ่มประมวลผลได้โดยไม่รอครบ 4 วินาที
- [ ] FTP ช้ารอจนไฟล์ stable
- [ ] Timeout ไม่ส่ง WIM ที่ข้อมูลไม่ครบ

## WIM

- [ ] URL lookup และ POST เดิม
- [ ] Field set, values และ types ตรงเดิม
- [ ] Timestamp unit/value ตรงเดิม
- [ ] หนึ่ง Transaction ส่งหนึ่งครั้ง
- [ ] Ordering ตรงเดิม
- [ ] ไม่ส่ง partial PCD/LPR/OCR

## MongoDB

- [ ] Aggregation ตรงกับ count แบบเดิม
- [ ] ประเภทรถที่ไม่มีข้อมูลเป็นศูนย์และเรียงแบบเดิม
- [ ] Hour buckets/timestamps ตรงเดิม
- [ ] `explain()` ใช้ index ที่ตั้งใจ
- [ ] ประเมินเวลาและ disk impact ตอนสร้าง index

## Load, Rollback และ Sign-off

- [ ] ทดสอบรถต่อเนื่องและพร้อมกันทุก lane
- [ ] HTTP/Socket ยังตอบสนองระหว่าง PCD ใหญ่
- [ ] CPU/memory กลับสู่ปกติหลังทดสอบ
- [ ] ไม่มี MongoDB Transaction หรือ WIM ซ้ำ
- [ ] แต่ละ optimization แยก commit และ rollback ได้
- [ ] 3D owner, Web owner, WIM owner และ Operations ลงนามก่อน release

