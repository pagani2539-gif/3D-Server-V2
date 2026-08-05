# Reporting Data Contract

เอกสารนี้กำหนดขอบเขตและนิยามของรายงานสองประเภทในระบบ 3D โดยไม่เปลี่ยน
Sensor TCP/XML, FTP, Socket.IO หรือ WIM compatibility contract

## ขอบเขตหน้ารายงาน

### รายงานธุรกรรมรถ 3D

ใช้ตรวจสอบรถแต่ละ Transaction และหลักฐานของรายการนั้น ได้แก่ เวลา, Lane,
ทะเบียน, จังหวัด, ประเภทรถ, ความเร็ว, ขนาดรถ, ภาพ LPR, ภาพ Overview และ PCD

### สรุปคุณภาพการอ่านทะเบียน

ใช้สรุปผลการอ่านทะเบียนในช่วงเวลาที่เลือก โดยแยกข้อมูลจากระบบออกจากผลที่
เจ้าหน้าที่ตรวจนับและบันทึกเอง ข้อมูล Manual ที่ยืนยันแล้วถูกเก็บเป็น LPR summary
แยกจาก Transaction ต้นฉบับ

## ฟิลด์เวลา

- รายงานต้องตีความเวลาเป็น `Asia/Bangkok`
- `timestamp` เป็นฟิลด์เวลาหลักของรายงานเมื่อมีค่า
- `stamp` เป็นฟิลด์สำรองสำหรับข้อมูล Legacy ที่ไม่มี `timestamp`
- การเปลี่ยนแปลงหรือย้ายค่าระหว่างสองฟิลด์ต้องทำเป็นงานแยกและห้ามทำเป็นส่วนหนึ่ง
  ของการปรับหน้ารายงานโดยอัตโนมัติ
- ช่วงเวลาต้องเป็นแบบ inclusive ตาม contract เดิมของ API: `startDate <= time <= stopDate`

## นิยามสถานะ

### สถานะ LPR

| สถานะ | เงื่อนไข |
| --- | --- |
| `complete` | มี `pathImage`, `license_plate` และ `province` |
| `incomplete` | มีเลขทะเบียนหรือจังหวัดบางส่วน แต่ไม่ครบเงื่อนไข `complete` |
| `notRead` | ไม่มีเลขทะเบียนและไม่มีจังหวัด |

### สถานะข้อมูล Transaction

| สถานะ | เงื่อนไข |
| --- | --- |
| `complete` | มี PCD หรือภาพ PCD, มีภาพ LPR และมีเลขทะเบียน |
| `needs_review` | ขาด PCD, LPR, Overview, OCR หรือจังหวัดอย่างน้อยหนึ่งรายการ |

สถานะ LPR และสถานะ Transaction เป็นคนละมิติ ห้ามนำชื่อ `complete` ของสองมิติ
มาแสดงรวมกันโดยไม่มี label กำกับ

## สูตรสรุป

- `total`: จำนวน Transaction ในช่วงเวลาที่เลือก
- `lprSuccessRate`: `lprComplete / total * 100`
- `transactionCompleteness`: `transactionComplete / total * 100`
- `manualDifferenceRate`: `manualDifference / systemCount * 100` เมื่อ `systemCount > 0`
- `averageSpeed`: ค่าเฉลี่ยเฉพาะรายการที่มี speed เป็นตัวเลขและไม่น้อยกว่า 0

ผลลัพธ์ที่ไม่มีฐานสำหรับหารต้องแสดงเป็น `0` หรือ `null` ตามความหมายของฟิลด์
และต้องไม่สร้างเปอร์เซ็นต์ปลอมจากข้อมูลที่ไม่มี

## แหล่งข้อมูล

| ข้อมูล | แหล่งหลัก | หมายเหตุ |
| --- | --- | --- |
| Transaction detail | `transaction_3ds` | ใช้ตรวจสอบรถรายรายการ |
| LPR status | Transaction fields | คำนวณจากภาพ/ทะเบียน/จังหวัด |
| Manual LPR summary | `lpr_summary` | เป็นข้อมูลที่ผู้ใช้บันทึก ไม่แก้ Transaction เดิม |
| Overview evidence | `overview_transaction_links` และ/หรือ path เดิม | ต้องรวมให้ไม่เกิดรายการซ้ำ |

## Contract ของหน้าจอ

### รายงานธุรกรรมรถ 3D

ต้องรองรับการค้นหาและเปิดรายละเอียดรายรายการ โดยไม่จำกัดผลลัพธ์ถาวรไว้ที่
200 รายการ ฝั่ง UI ใช้ pagination จาก Backend

### สรุปคุณภาพการอ่านทะเบียน

ต้องแสดงอย่างน้อย:

- ช่วงเวลาและ Lane ที่ใช้คำนวณ
- System total
- LPR complete/incomplete/not-read
- LPR success rate
- Manual total และ pending เมื่อมี target
- แนวโน้มตามเวลา
- เปรียบเทียบราย Lane

ทุกตัวเลขที่มาจาก Manual ต้องมี label ว่าเป็น `Manual` และไม่ปะปนกับยอด
Transaction จากระบบ

## Compatibility boundary

งานรายงานนี้ห้ามเปลี่ยน:

- route และ response shape เดิมที่มีผู้ใช้งานอยู่
- Socket.IO event หรือ payload
- WIM destination, method, field, type, unit, count และ ordering
- เงื่อนไขว่าต้องมี PCD, LPR และ OCR ครบก่อนส่ง WIM

API ใหม่สำหรับ summary, pagination หรือ export สามารถเพิ่มได้เมื่อทดสอบ
golden response และยืนยันว่าไม่กระทบ API เดิม
## Current implementation note

The manual LPR summary form, history UI, client calls, backend route, service, and model have been retired. Existing historical `lpr_summary` MongoDB documents are preserved and are not used by the current report UI.

## Statistics snapshot and calendar buckets

- Reporting query endpoints accept optional `asOf` as an ISO date-time. When present, records after `asOf` are excluded from every KPI, chart, table, and export request that shares that value.
- `asOf` is additive. A caller that omits it receives the previous inclusive `startDate <= time <= stopDate` behavior.
- Reporting query endpoints accept optional `stationId`. Station grouping and filtering use the stable station ID, not the display name.
- Calendar grouping uses `Asia/Bangkok`.
- Daily responses include one bucket for every local calendar day in the effective range. A day with no transactions is returned with zero counts; no MongoDB transaction is created or modified.
- For an in-progress current day, previous-period comparison uses the same elapsed duration as the effective range capped by `asOf`.
- UI granularity defaults to hourly for one day, daily for 2–31 days, and monthly for longer ranges. An explicit supported granularity still overrides this default.

These rules affect reporting reads only. They do not update, backfill, delete, or normalize historical transaction documents.

## Daily Summary implementation

- Derived data is stored only in `report_daily_summaries` and
  `report_daily_summary_runs`.
- Closed dates are read from the derived source only when manifest coverage and
  source-count parity pass. Otherwise `/report-3d/statistics-overview` falls
  back to raw transactions.
- Stop times have minute precision and are inclusive through the end of the
  selected minute. A `23:59` stop includes the complete Bangkok day.
- Rebuilding a summary never updates or deletes `transaction_3ds`.
