# รายงานพัฒนา Flow ระบบ 3D และผลวิเคราะห์ข้อมูลจริง

วันที่จัดทำ: 10 สิงหาคม 2026 (Asia/Bangkok)

## ผลลัพธ์ที่ต้องการ

ระบบนี้ถูกจำกัดขอบเขตให้เป็นระบบ 3D เท่านั้น โดยเก็บองค์ประกอบที่ใช้งานจริง ได้แก่ Sensor TCP/XML, PCD ผ่าน HTTP, LPR, OCR, Overview, MongoDB, Socket.IO, Dashboard, Transactions, Reports, Authentication และ Settings

ระบบ WIM/Central, Parking, Counter, CMS และการส่งข้อมูลธุรกิจออกไปยังระบบอื่นถูกถอดออกจาก runtime flow แล้ว

## Flow ใหม่

```mermaid
flowchart LR
    SENSOR["3D Sensor TCP/XML"] --> FRAME["XML Framer + Typed Event"]
    FRAME --> STATUS["Lane status / alarms / heartbeat"]
    FRAME --> BEGIN["transit_begin"]
    FRAME --> END["transit_end"]
    FRAME --> DISCARD["transit_discard"]
    BEGIN --> LPR["LPR + Overview capture"]
    BEGIN --> META["PCD metadata"]
    DISCARD --> MARK["Mark LPR/PCD discarded\nไม่ลบหลักฐาน"]
    END --> IDEMPOTENT["Idempotency key"]
    IDEMPOTENT --> OCR["LPR lookup + OCR"]
    IDEMPOTENT --> PCDHTTP["Exact PCD over HTTP"]
    OCR --> TX["MongoDB 3D transaction"]
    PCDHTTP --> TX
    TX --> SOCKET["Socket.IO"]
    TX --> WEB["Dashboard / Transactions / Reports"]
    STATUS --> OPS["Operations Dashboard"]
    TX --> OPS
    TX -. "ไม่มี outbound business integration" .-> LOCAL["3D system only"]
```

## สิ่งที่ทำในแต่ละเฟส

### เฟส 0 — เก็บ Baseline จากระบบจริง

- วิเคราะห์ PM2 logs แบบไม่ดึงทะเบียนหรือ path รูปออกมา
- วิเคราะห์ MongoDB แบบ aggregate-only
- เก็บ median/p95 ของ OCR, MongoDB, PCD HTTP และเวลาจบ transaction
- เก็บอัตราความครบถ้วนของ LPR/PCD/OCR และตรวจ transaction ซ้ำ

### เฟส 1 — ทำทางรับ Sensor ให้เชื่อถือได้

- เพิ่ม stateful TCP/XML framer รองรับ XML ที่ถูกแบ่งหลาย packet
- รองรับหลาย XML event ที่มารวมใน packet เดียว
- resynchronize เมื่อ stream มีขยะหรือ XML ไม่สมบูรณ์
- parse เป็น event ชัดเจน: heartbeat, sensor_status, traffic_status, transit_begin, transit_end และ transit_discard
- เพิ่ม reconnect แบบ backoff และ telemetry การเชื่อมต่อ

การ replay log จริงพบและแก้ edge case สองจุดที่ test สังเคราะห์เดิมไม่พบ ได้แก่ `<sensor_status>` ถูกเข้าใจผิดว่าเป็น root `<sensor>` และ packet ที่จบพอดีตรง `<sensor`

### เฟส 2 — ป้องกันข้อมูลซ้ำและจัดการรถที่ Sensor ยกเลิก

- transaction, LPR และ PCD มี event key จาก Sensor IP, station, lane, transit ID และเวลาจริง
- ใช้ atomic upsert และ unique sparse index สำหรับข้อมูลใหม่
- event เดิมที่ถูกส่งซ้ำจะไม่สร้าง transaction/LPR/PCD record ซ้ำ
- transit_discard ทำเครื่องหมายข้อมูลประกอบเป็น `discarded` โดยไม่ลบไฟล์หรือหลักฐานเดิม

### เฟส 3 — กู้คืนงานหลัง API restart

- เก็บ processing run ใน MongoDB พร้อม state, stage, transaction ID, retry count และ error
- งานที่รอ exact PCD ถูกโหลดกลับและ retry ต่อหลัง restart
- เก็บ processing run 90 วันด้วย TTL
- operational event เก็บ 30 วันด้วย TTL

### เฟส 4 — Monitoring รายเลน

- เก็บสถานะ connected/disconnected แยกตามเลน
- เก็บ heartbeat, sensor status, traffic status, event ล่าสุด, จำนวน event, discard และ parse error
- `/system/health` แสดง Sensor และ Overview จากข้อมูลจริงเพิ่มเติมจาก LPR/PCD/OCR/DB/Socket.IO
- เพิ่ม authenticated API `/operations/overview` และ `/operations/sensor-analytics`

### เฟส 5 — แสดงข้อมูล Sensor ที่ระบบเดิมยังไม่ใช้

transaction ใหม่เก็บและแสดงข้อมูลเพิ่ม:

- gap, headway และ occupancy (ค่าดิบจาก Sensor หน่วยเวลาเป็น ms ตามข้อมูลตัวอย่าง)
- reflectivity index/position
- ตำแหน่งรถในช่องตรวจวัด
- wrong-way, stop-and-go และ height alarm
- จำนวนเพลา
- source attributes ฉบับเต็มถูกเก็บเป็น internal field และไม่ถูกส่งใน API ปกติ

หน้า Device Health/Operations แสดงสถานะรายเลน, processing recovery และสรุปข้อมูล Sensor 24 ชั่วโมง ส่วนหน้ารายละเอียด transaction แสดง measurement ใหม่รายคัน

### เฟส 6 — Verification

- API unit/replay tests ผ่าน 7/7
- Web tests ผ่าน 58/58
- Web production build ผ่าน
- API/Web migration contract ผ่าน: 12 route prefixes, Socket.IO event เดิมครบ และ outbound business integrations เป็นศูนย์
- compatibility harness ตรวจ HTTP contracts และ PCD fixture ผ่าน

## Baseline จากข้อมูลจริงก่อน Cutover

ช่วง 24 ชั่วโมงก่อนวิเคราะห์:

| ตัวชี้วัด | ค่า |
|---|---:|
| Transactions | 3,866 |
| LPR พร้อม | 100% |
| PCD พร้อม | 100% |
| OCR อ่านทะเบียนได้ | 66.32% |
| เลนที่มีข้อมูล | 1 |
| กลุ่มข้อมูลซ้ำใน 7 วัน | 3 กลุ่ม / 6 documents |

PM2 processing logs ในช่วงเดียวกัน:

| Stage | Median | p95 |
|---|---:|---:|
| จบ transaction ถึง MongoDB | 549 ms | 880 ms |
| OCR | 529 ms | 684 ms |
| MongoDB save | 3 ms | 5 ms |
| PCD HTTP fetch | 20 ms | 53 ms |
| Exact PCD backfill | 2,553 ms | 2,884 ms |

จุดสำคัญจาก baseline:

- PCD HTTP exact-match สำเร็จ 3,868/3,868 ครั้งใน log window
- คอขวดหลักก่อนบันทึก transaction คือ OCR ไม่ใช่ MongoDB
- PCD ถูกเติมภายหลังแบบ non-blocking ประมาณ 2.5–2.9 วินาที
- OCR crop position และ OCR read rate ยังเป็นหัวข้อพัฒนาคุณภาพถัดไป
- ข้อมูลเดิมยังไม่มี field gap/headway/occupancy จึงต้องวัด coverage หลัง cutover
- พบ duplicate historical 3 กลุ่ม แต่ระบบไม่ลบหรือรวมข้อมูลเก่าอัตโนมัติ

## ผล Replay/Load Test จาก Log Sensor จริง

- source events: 12 events ครบทุกชนิดที่พบใน capture
- workload: 1,200 events ต่อรอบ, 10 รอบ
- packet pattern: 1 byte ถึง 4,096 bytes
- median: 57.301 ms ต่อ 1,200 events
- throughput median: 20,774 events/second
- frame count ถูกต้อง 100%, XML parse ผ่านทั้งหมด และไม่มี buffered byte ค้าง

## ไฟล์หลักฐาน

- `docs/runtime-analysis/baseline-2026-08-09.json`
- `docs/runtime-analysis/baseline-window-2026-08-09.json`
- `docs/runtime-analysis/current-data-2026-08-10.json`
- `docs/runtime-analysis/sensor-replay-2026-08-10.json`

## ขั้น Cutover และการวัดหลังเปลี่ยน

Cutover ต้อง build และ restart `3d-api`/`3d-web` แบบควบคุม จากนั้น:

1. บันทึกเวลา cutover เป็น ISO timestamp
2. ตรวจ API, Web, OCR, MongoDB, Sensor connection และ Socket.IO
3. ตรวจ `pcd_backfill_recovery` และ index creation error
4. รอข้อมูลจริงอย่างน้อย 200 transactions หรือ 30–60 นาที
5. รัน log analyzer ด้วย `--since <cutover timestamp>`
6. รัน current-data analyzer ซ้ำ
7. เปรียบเทียบ transaction count, duplicate count, exact PCD, OCR rate, median/p95 และ coverage ของ field ใหม่
8. หาก parse error, duplicate หรือ missing PCD เพิ่มผิดปกติ ให้ rollback process binary ก่อนตรวจข้อมูลต่อ

การ restart/deploy production ไม่รวมอยู่ในการแก้ source โดยอัตโนมัติ และต้องได้รับอนุมัติชัดเจนก่อนดำเนินการ

## ผล Cutover จริงรอบแรก

ผู้ใช้อนุมัติ cutover และระบบใหม่เริ่มเชื่อม Sensor เมื่อ `2026-08-10T08:04:14+07:00`

ผลใน 9 นาที 38 วินาทีแรก:

| ตัวชี้วัด | ผลหลัง Cutover |
|---|---:|
| transit_begin ที่รับได้ | 35 |
| transactions ที่จบ | 18 |
| transit_discard ที่แยกได้ | 11 |
| MongoDB inserts | 18 |
| Exact PCD | 18/18 |
| PCD mismatch | 0 |
| Duplicate transaction | 0 |
| LPR พร้อม | 18/18 (100%) |
| PCD พร้อม | 18/18 (100%) |
| OCR อ่านได้ | 14/18 (77.78%) |
| gap/headway/occupancy/source attributes | 18/18 (100%) |
| PM2 error หลัง process ใหม่เริ่ม | 0 |

สถานะระบบหลัง cutover:

- Sensor lane 1 connected และ heartbeat เดินต่อเนื่อง
- processing runs จบ 18 งาน, retry 0, ไม่มีงานค้าง
- unique indexes ของ transaction/LPR/PCD ถูกสร้างครบ
- TTL indexes ของ operational events และ processing runs ถูกสร้างครบ
- API และ Web ตอบ HTTP 200
- PM2: API, Web และ LPR online

### เปรียบเทียบเวลาแบบเบื้องต้น

Post-cutover มีเพียง 18 transactions จึงยังไม่ควรใช้ p95 ตัดสินผลระยะยาว

| Stage | Baseline median / p95 | Post median / p95 | ข้อสังเกต |
|---|---:|---:|---|
| Transaction complete | 549 / 880 ms | 660 / 1,378 ms | ช้าขึ้น โดยตัวแปรหลักยังเป็น OCR |
| OCR | 529 / 684 ms | 620 / 1,362 ms | external OCR แกว่งสูงใน sample เล็ก |
| MongoDB save | 3 / 5 ms | 4 / 18 ms | absolute latency ยังต่ำ |
| PCD HTTP | 20 / 53 ms | 18 / 51 ms | ใกล้เคียง/ดีขึ้นเล็กน้อย |
| PCD backfill | 2,553 / 2,884 ms | 2,667 / 3,732 ms | median ใกล้เคียง แต่ p95 ยังไม่นิ่ง |

### สิ่งที่พบจาก Cutover

- รอบแรกเปิด Sensor socket หลังรอ recovery query ทำให้ blind window ตอน restart ยาวกว่าที่ควร
- Sensor transit sequence ที่มี artifact ก่อน restart จบที่ 1716 และหลัง reconnect เริ่มที่ 1721 จึงมีช่วง 1717–1720 ที่ระบบไม่มีหลักฐานเพียงพอจะยืนยันว่าเป็นรถ, discard หรือ event ที่ไม่ถูกส่งมา ห้ามสรุปว่าไม่มีข้อมูลตกหล่น
- แก้ source ให้เปิด Sensor socket ก่อน แล้วทำ PCD recovery แบบ background แล้ว
- Operations endpoints ถูกปรับให้บังคับ JWT แทน middleware legacy ที่ไม่ตรวจ token
- สอง hardening ข้างต้น build และ test ผ่านแล้ว และถูกเปิดใช้ใน process รอบ hardening ที่บันทึกผลด้านล่าง

ไฟล์ผลหลัง cutover:

- `docs/runtime-analysis/post-cutover-runtime-2026-08-10.json`
- `docs/runtime-analysis/post-cutover-data-2026-08-10.json`
- `docs/runtime-analysis/comparison-2026-08-10.json`

## ผล Hardening restart รอบสอง

ผู้ใช้อนุมัติให้ restart เฉพาะ `3d-api` เพื่อเปิดใช้การเริ่ม Sensor ก่อน recovery และการบังคับ JWT ของ Operations API โดย process ใหม่เริ่มจริงเมื่อ `2026-08-10T11:30:27.122+07:00` และบันทึก `sensor_connected` เมื่อ `2026-08-10T11:30:54.095+07:00` ใช้เวลาประมาณ 26.97 วินาที

- `pcd_backfill_recovery` ทำงานแบบ background และพบงานค้าง 0 งาน
- API และ Web ตอบ HTTP 200
- `/system/health` รายงาน Sensor, LPR, PCD, Overview และ MongoDB healthy
- `/operations/overview` ที่ไม่มี JWT ตอบ HTTP 401
- หลัง Sensor ต่อใหม่: transaction สำเร็จ 8/8, exact PCD 8/8, LPR 100%, PCD 100%
- field ใหม่ gap/headway/occupancy/source attributes ครบ 8/8
- duplicate transaction 0, processing retry 0 และ PM2 error ใหม่ 0 รายการ
- OCR อ่านได้ 4/8 ใน sample สั้นนี้ และ invalid crop position 4 ครั้ง จึงยังเป็นหัวข้อคุณภาพข้อมูลที่ควรพัฒนาต่อ ไม่ใช่ความผิดพลาดของ transport หรือ PCD flow

เวลาจบ transaction ของ sample 8 รายการมี median/p95 581/1,397 ms, OCR 304/1,121 ms, MongoDB save 4/51 ms, PCD HTTP 18/23 ms และ PCD backfill 2,591/3,404 ms ค่า p95 รอบนี้ยังเป็นเพียงข้อมูลเบื้องต้นเพราะ sample น้อยกว่า 100 รายการ

ไฟล์หลักฐานรอบ hardening:

- `docs/runtime-analysis/hardening-restart-runtime-2026-08-10.json`
- `docs/runtime-analysis/hardening-live-runtime-2026-08-10.json`
- `docs/runtime-analysis/hardening-live-data-2026-08-10.json`
