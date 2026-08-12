# Reporting Data Contract

เอกสารนี้เป็นแหล่งอ้างอิงเดียวสำหรับหน้า Overview, Transactions และ Reports ของระบบ 3D ปัจจุบัน โดยไม่เปลี่ยน Sensor TCP/XML, PCD HTTP, Socket.IO หรือข้อมูล Transaction ต้นฉบับ

## ขอบเขต

รายงานอ่านข้อมูลรถใน MongoDB เพื่อแสดง:

- ภาพรวมจำนวนรถ คุณภาพข้อมูล เลน และประเภทรถ
- รายการ Transaction พร้อม PCD, LPR, OCR และ Overview
- สถิติความยาว ความกว้าง ความสูง และความเร็ว
- สรุปรายชั่วโมง/วัน/เดือนและ derived daily summaries

ระบบรายงานไม่ส่งข้อมูลไป WIM/Central, Parking, Counter หรือระบบธุรกิจอื่น

## เวลาและตัวกรองร่วม

- ใช้ timezone `Asia/Bangkok`
- `timestamp` เป็นเวลาหลัก และ `stamp` เป็น fallback สำหรับข้อมูล legacy ที่ไม่มี `timestamp`
- ช่วงเวลาของ API เป็น inclusive: `startDate <= time <= stopDate`
- stop time ระดับนาทีรวมข้อมูลถึงวินาทีสุดท้ายของนาทีนั้น
- `asOf` เป็นตัวเลือกสำหรับตรึง snapshot เดียวกันระหว่าง KPI, graph, table และ export
- `stationId` ใช้ stable station ID ไม่ใช้ชื่อสถานีเป็น key
- Lane, เวลา และ vehicle type ต้องใช้ filter เดียวกันทุกส่วนของหน้ารายงาน
- การอ่านรายงานห้ามแก้ ลบ หรือ normalize `transaction_3ds`

## หลักฐานของ Transaction

| ชื่อ | เงื่อนไขปัจจุบัน |
| --- | --- |
| `hasPcd` | มี `pathPCD` หรือ `pathPCDImage` |
| `hasLpr` | มี `pathImage` |
| `hasOcr` | มี `license_plate` |
| `hasProvince` | มี `province` |
| `hasOverview` | มี Overview evidence ตาม model/link ที่ระบบรองรับ |
| Transaction `complete` | มี PCD, LPR image และ OCR plate |
| `needs_review` | ขาด PCD, LPR, OCR, province หรือขาด Overview ในเลนที่กำหนดให้ Overview เป็นหลักฐานบังคับ |

`needs_review` เป็นจำนวน Transaction แบบ distinct ขณะที่ issue breakdown แต่ละชนิดอาจซ้ำกันใน Transaction เดียว

## สถานะ LPR

| สถานะ | เงื่อนไข |
| --- | --- |
| `complete` | มี LPR image, OCR plate และ province |
| `incomplete` | มี OCR plate หรือ province บางส่วน แต่ยังไม่ครบ |
| `notRead` | ไม่มี OCR plate และไม่มี province |

สถานะ LPR และสถานะ Transaction เป็นคนละมิติ ต้องมี label กำกับเมื่อแสดงคำว่า `complete`

## สถิติ Measurement

| Metric | ฟิลด์เดิม | หน่วยที่เก็บ | หน่วยที่แสดง |
| --- | --- | --- | --- |
| Length | `long` | mm | m |
| Width | `width` | mm | m |
| Height | `hight` | mm | m |
| Speed | `speed` | km/h | km/h |

Dimensions แปลงจาก mm เป็น m ด้วยการหาร `1000`; speed ไม่แปลงหน่วย

สถานะ Measurement ใช้ทั้ง 4 ค่า:

- `complete`: length, width, height และ speed เป็นตัวเลขมากกว่า 0 ทั้งหมด
- `invalid`: มีอย่างน้อยหนึ่งค่าติดลบ
- `zero`: ไม่มีค่าติดลบ แต่มีอย่างน้อยหนึ่งค่าเท่ากับ 0
- `missing`: กรณีอื่นที่ค่าไม่มีหรือแปลงเป็นตัวเลขไม่ได้

เฉพาะรายการ `complete` เท่านั้นที่ใช้คำนวณ average, minimum, maximum, histogram และ correlation ส่วนยอดคุณภาพข้อมูลต้องนับทุก Transaction

Threshold เป็นการตัดสินใจแยกจากหน่วยวัด ระบบห้ามตีความ out-of-range จนกว่าเจ้าของระบบอนุมัติค่า metric, lane/class, หน่วย, ขอบเขต และวันที่มีผล

## นิยาม Overview

| Metric | ความหมาย |
| --- | --- |
| Total records | จำนวน Transaction ที่ผ่านช่วงเวลาและ filter |
| Transaction complete | มี PCD, LPR image และ OCR plate |
| LPR read complete | มี LPR image, OCR plate และ province |
| Needs review | จำนวน Transaction distinct ที่ขาดหลักฐาน/field ตามกติกาด้านบน |
| Active lane | Lane ที่มี Transaction ในช่วงเวลาที่เลือก ไม่ใช่สถานะ Online/Offline |
| Configured lane | Lane ที่กำหนดใน Setting Device |
| Recent traffic | จำนวน Transaction ใน 60 นาทีก่อนปลายช่วงอ้างอิง |
| Average speed | ค่าเฉลี่ยจาก Transaction ที่ speed เป็นตัวเลขและไม่น้อยกว่า 0 |
| Latest data | เวลาของ Transaction ล่าสุดที่อยู่ในผลลัพธ์ |

ห้ามอ้างว่า Lane Online/Offline จากจำนวนรถอย่างเดียว และห้ามรวม issue counts เป็นจำนวนรถที่ต้องตรวจ เพราะรถหนึ่งคันอาจมีหลาย issue

## Vehicle classification

- `detailed`: ใช้ detailed class/code ที่ระบบรู้จัก
- `legacy`: ใช้ `typeCar`/`class_id` เมื่อไม่มี detailed metadata
- `unknown`: ไม่มีข้อมูลที่เชื่อถือได้หรือ code ไม่อยู่ใน catalog
- ห้ามเดา detailed class จากชื่อ legacy
- ผลรวมทุกกลุ่มรวม `unknown` ต้องเท่ากับ total ของ query เดียวกัน

## Active report APIs

ทุก route ด้านล่างต้องผ่าน authentication:

| Route | หน้าที่ |
| --- | --- |
| `POST /report-3d/summary` | KPI, LPR/Transaction quality, timeline และ lane summary |
| `POST /report-3d/transactions/search` | ค้นหา Transaction แบบ pagination |
| `POST /report-3d/vehicle-class-summary` | สรุป detailed/legacy/unknown vehicle classes |
| `POST /report-3d/measurement-statistics` | KPI, distribution, trend และ comparison ของ measurements |
| `POST /report-3d/measurement-transactions/search` | รายการตรวจคุณภาพ measurement แบบ pagination |
| `POST /report-3d/statistics-overview` | contract `statistics-overview.v1` สำหรับหน้า Overview |

Legacy report routes ที่ยัง mount อยู่ต้องคงชื่อและ response shape จนกว่าจะมีงาน migration แยกและยืนยันผู้ใช้งานทั้งหมด

## Daily summaries

- Derived data อยู่ใน `report_daily_summaries` และ `report_daily_summary_runs`
- ใช้ derived summary เฉพาะวันที่ปิดแล้ว เมื่อ manifest coverage และ source-count parity ผ่าน
- หาก coverage/parity ไม่ผ่าน `/report-3d/statistics-overview` ต้อง fallback ไปอ่าน raw transactions
- การ rebuild summary ห้ามแก้หรือลบ `transaction_3ds`
- Daily trend ต้องคืน bucket ว่างด้วย count 0 เพื่อรักษาปฏิทินต่อเนื่อง
- current-period comparison ใช้ระยะเวลาที่ผ่านไปเท่ากันเมื่อ `asOf` ตัดวันปัจจุบัน

## Retired reporting behavior

Manual LPR summary form, history UI, client call, backend route, service และ model ถูกนำออกจาก runtime แล้ว ข้อมูล `lpr_summary` เดิมใน MongoDB ไม่ถูกลบ แต่ไม่ถูกใช้โดยหน้า Reports ปัจจุบัน

WIM delivery status, destination, payload และ exactly-once send ไม่ใช่ส่วนหนึ่งของรายงาน 3D ปัจจุบัน

## Acceptance invariants

- `total = sum(time buckets)` เมื่อ buckets ครอบคลุมช่วงเดียวกัน
- `total = sum(lanes.count)` รวม lane `unknown`
- vehicle class summary total เท่ากับ total ของ query เดียวกัน
- rate ทุกค่าต้องอยู่ระหว่าง 0–100 และใช้ denominator เดียวกับ count ที่แสดง
- `complete + zero + missing + invalid = total` สำหรับ measurement quality
- distribution totals เท่ากับ complete sample count ของ metric นั้น
- Dimension ที่แสดงใช้ `m`; speed ใช้ `km/h`
- Pagination แต่ละหน้าห้ามซ้ำกันและ export total ต้องเท่ากับ search total ของ filter เดียวกัน
- ไม่มี report query ใดสร้าง Transaction รถใหม่หรือแก้ข้อมูลรถเดิม
