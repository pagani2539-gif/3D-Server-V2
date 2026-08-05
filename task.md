# Detailed vehicle classification rollout

## Objective

รองรับการจำแนกรถแบบละเอียดจากรหัส FTP/CMK ที่อุปกรณ์ส่งมา โดยยังคง
`typeCar` แบบเดิม (`class_id` 0-9) และ WIM contract เดิมไว้เหมือนเดิม

## Compatibility guardrails

- ไม่เปลี่ยน TCP/XML protocol ที่รับจาก Sensor
- ไม่เปลี่ยน FTP host, port, authentication, command, path หรือชื่อไฟล์ PCD
- ไม่เปลี่ยน route, query parameter หรือ Socket.IO event/payload เดิม
- ไม่เปลี่ยน WIM method, destination lookup, field set, field types, units,
  ordering หรือจำนวนครั้งที่ส่ง
- `vehicleType` ของ WIM ยังคงมาจาก `typeCar`
- ฟิลด์ใหม่เป็น additive และข้อมูล Transaction เก่ายังอ่านได้

## Current findings

- Sensor XML มี `class_id`, `classification` และ `class_name`
- PCD header มี `Class`, `Class_id` และ `Class_cmk`
- ตัวอย่าง PCD พบความสัมพันธ์ เช่น `Class_id:6 Class_cmk:500`
- ระบบเดิมเก็บเฉพาะ `class_id` เป็น `typeCar`
- `CarType` เดิมเป็น array index 0-9 จึงไม่เหมาะกับรหัส 100-528
- รายการ FTP ที่ตรวจจากภาพมี 34 detailed codes
- ยังไม่มีหลักฐานเพียงพอที่จะเดา parent mapping ของทุก detailed code จากภาพอย่างเดียว

## Implementation decision

รอบนี้ใช้ข้อมูล 2 ระดับ:

1. Legacy level: `typeCar` คงค่า `class_id` เดิมสำหรับ WIM/ระบบเก่า
2. Detailed level: เก็บรหัสและชื่อดิบจาก XML/PCD เพิ่มเติมสำหรับรายงานและการ
   mapping ภายหลัง

จะไม่ใช้ detailed code แทน `typeCar` และจะไม่เปลี่ยน behavior ของ lane filter
เดิมในรอบแรก

## Planned data fields

- `sourceClassification`: ค่า `classification` จาก XML
- `sourceClassName`: ค่า `class_name` จาก XML
- `pcdClassCmk`: ค่า `Class_cmk` จาก PCD header
- `pcdClassName`: ค่า `Class` จาก PCD header
- `detailedClassCode`: ค่าที่เลือกใช้เป็นรหัสละเอียดเพื่อแสดงผล โดยใช้ XML
  `classification` เมื่อมีค่า และ fallback เป็น PCD `Class_cmk`
- `detailedClassName`: ชื่อจาก mapping/แหล่งข้อมูลที่มี
- `sourceDirection`: ทิศทางดิบจาก XML Sensor (`transit_end.direction`)
- `pcdDirection`: ทิศทางจาก PCD header (`Direction`)
- `expectedDirection`: ทิศทางปกติของ Lane ที่ตั้งค่าไว้แบบ opt-in
- `directionStatus`: สถานะ `expected`, `wrong-way-candidate`, `source-mismatch`,
  `unknown` หรือ `unconfigured`
- `wrongWayCandidate`: flag สำหรับรายการที่ทิศทางจาก Sensor ไม่ตรงกับทิศทางปกติของ Lane

การตรวจรถย้อนศรจะไม่เปลี่ยน `typeCar`, detailed class หรือ WIM payload และจะไม่ทิ้ง
transaction โดยระบบจะติด flag ไว้ให้ตรวจสอบต่อเมื่อมีการตั้ง `expected_direction` ของ Lane
อย่างถูกต้องแล้วเท่านั้น

## Detailed code catalog

Catalog ที่รองรับชื่อจากข้อมูล FTP:

`0, 1, 2, 3, 100, 200, 220, 240, 250, 270, 290, 300, 350, 400, 401,
402, 403, 450, 451, 453, 500, 501, 502, 510, 511, 512, 520, 521, 523,
524, 525, 526, 527, 528`

Unknown code ต้องไม่ทำให้ transaction หายหรือ WIM เปลี่ยนค่า ให้แสดงเป็น
`Unknown vehicle class` และเก็บรหัสดิบไว้ตรวจสอบได้

## Work checklist

- [x] อ่าน `AGENTS.md` และเอกสาร performance/WIM/test checklist
- [x] ตรวจ current Git diff ก่อนแก้ไข
- [x] ยืนยัน WIM field `vehicleType` ต้องคงมาจาก `typeCar`
- [x] แยก scope รอบแรกเป็น additive, backward-compatible
- [x] สร้าง catalog และ helper สำหรับ detailed class
- [x] เพิ่ม fields ใน Transaction model
- [x] อ่าน metadata จาก PCD header โดยไม่เปลี่ยน point-cloud output
- [x] ส่ง raw/detailed metadata เข้า Transaction โดยไม่เปลี่ยน WIM payload
- [x] เพิ่ม detailed class fields ใน report transaction outputแบบ additive
- [x] เพิ่ม smoke tests สำหรับ catalog และ PCD header
- [x] รัน TypeScript build และ client tests ที่เกี่ยวข้อง
- [x] ตรวจ diff และอัปเดตผลลัพธ์/ข้อจำกัดในไฟล์นี้
- [x] สร้าง read-only Mongo audit สำหรับตรวจ mapping จาก Transaction ล่าสุด
- [x] เพิ่ม parser/model สำหรับทิศทางจาก XML และ PCD
- [x] เพิ่มการเก็บ source/PCD/expected direction และสถานะรถย้อนศรแบบ additive
- [x] เพิ่มช่องตั้งค่า `expected_direction` ต่อ Lane โดยค่าเริ่มต้นว่างเพื่อไม่เปลี่ยน behavior เดิม
- [x] เพิ่มการแสดง `WRONG-WAY CANDIDATE` ในรายการ Transaction เมื่อ flag เป็นจริง
- [x] เพิ่ม direction summary ใน `scripts/vehicle-class-audit.js`
- [ ] ยืนยันค่าทิศทางปกติจริงของ Lane 1 และ Lane 2 จาก Sensor/PCD ก่อนตั้งค่า production
- [ ] ตรวจผลจาก transaction ใหม่หลัง service restart โดยตรวจ source/PCD direction และ false positive

## Validation gates

- TypeScript compile ผ่านด้วย Node.js 24
- PCD point output เดิมยังคงเหมือนเดิม
- Transaction เดิมยังมี `typeCar` และ WIM mapping เหมือนเดิม
- WIM payload field set/value/type ไม่เปลี่ยน
- detailed code ที่รู้จักแสดงชื่อถูกต้อง
- detailed code ที่ไม่รู้จักถูกเก็บเป็น unknown ไม่ทำให้ process ล้ม
- ไม่มีการเปลี่ยน protocol/path/route/Socket event
- ระบบยังไม่ตั้ง `expected_direction` ให้ Lane ใดจนกว่าจะยืนยันค่าทิศทางจริง
- เมื่อยังไม่ตั้งค่า ระบบจะแสดง `unconfigured` และจะไม่ฟันธงว่าเป็นรถย้อนศร

## Remaining external-data requirement

ก่อนเปิดใช้ detailed filtering จริง ต้องนำ XML และ PCD ของรถจริงมาจับคู่ด้วย
`id` ให้ครบทุกกลุ่ม เพื่อยืนยันความสัมพันธ์ระหว่าง `classification`,
`Class_cmk` และ `class_id` แทนการอนุมานจากชื่อเพียงอย่างเดียว

## Progress log

### 2026-07-24

- เริ่มงานจากคำขอเพิ่มการจำแนกรถแบบละเอียด
- อ่าน compatibility constraints และตรวจ diff ที่มีอยู่แล้ว
- ยังไม่มีการเปลี่ยน WIM contract หรือ protocol ภายนอก
- เพิ่ม `src/constant/vehicle-class-map.ts` รองรับ detailed FTP/CMK catalog 34 รหัส
- เพิ่ม metadata fields ใน PCD/Transaction model แบบ optional
- เพิ่ม parser สำหรับ `Class_id`, `Class_cmk` และ `Class` จาก PCD header
- ใช้ XML `classification/class_name` เป็นค่าหลักของ Transaction เมื่อมีค่า
  และเก็บ PCD metadata แยกเป็นหลักฐาน ไม่ให้ข้อมูลคนละแหล่งทับกันเงียบ ๆ
- เพิ่มการเก็บ `classification`/`class_name` จาก XML ลง Transaction
- เพิ่ม `detailed_class_code` ใน Lane setting แบบ opt-in; ค่าเดิมว่างจึงคง behavior เดิม
- เพิ่ม detailed class code filter ใน report service/client และแสดงชื่อ/รหัส FTP ใน transaction table
- เพิ่ม `scripts/vehicle-class-map-smoke.js`
- `npx tsc --noEmit`: ผ่าน
- `npx tsc` + smoke test: ผ่าน; catalog 34 รหัส และ PCD fixture อ่านเป็น `6/500/Truck`
- หลังปรับ priority ให้ XML เป็นค่าหลัก: `npx tsc --noEmit` และ root build/smoke ผ่านอีกครั้ง
- `client npm test -- --runInBand`: ผ่าน 8 suites / 22 tests
- root ไม่มี `test` script จึงไม่สามารถรัน `npm test` จาก root ได้
- MongoDB local read-only audit สำเร็จ: มี Transaction ทั้งหมด 1,764,577 รายการ
- Lane 1 และ Lane 2 ยังใช้ `class_id` เดิม 4-9 และยังไม่ได้ตั้ง `detailed_class_code`
- Audit 1,000 รายการล่าสุดพบ detailed code ที่มีข้อมูลแล้ว 144 รายการ (14.4%) และรายการเก่า/ไม่มี metadata 856 รายการ
- Mapping ที่ยืนยันจากข้อมูลจริงตอนนี้: `4 -> 400/450`, `6 -> 500`, `7 -> 501`,
  `8 -> 502`, `9 -> 1`
- ไม่พบ unknown detailed code ใน 1,000 รายการล่าสุด
- ไม่พบ source/PCD mismatch ในรายการที่มีทั้ง `sourceClassification` และ `pcdClassCmk`
- เพิ่ม `scripts/vehicle-class-audit.js` สำหรับ audit แบบ read-only; script ไม่แก้ MongoDB
- ยังไม่ได้เปิด detailed filtering ใน production setting และยังไม่ได้ backfill Transaction เก่า
- ยังต้องยืนยัน mapping รายละเอียดกับ XML/PCD รถจริงให้ครบทุกกลุ่มก่อนใช้งาน production
- เพิ่ม wrong-way detection แบบ opt-in: เปรียบเทียบ `transit_end.direction` กับ
  `expected_direction` ของ Lane และเก็บทิศทางจาก PCD เป็นหลักฐานประกอบ
- เพิ่มฟิลด์ direction ใน Transaction และแสดงป้าย `WRONG-WAY CANDIDATE` ในตาราง
  โดยไม่เพิ่มฟิลด์เหล่านี้เข้า WIM payload
- เพิ่ม `expected_direction` ใน setting model, validator และหน้า System Settings แต่ยังเว้นว่าง
  สำหรับ Lane 1/2 เพราะยังไม่มีหลักฐานยืนยันว่า direction ปกติคือค่าใด
- เพิ่ม direction summary ใน audit script; ผลตรวจล่าสุด 1,000 รายการเป็น
  `direction missing: 1,000`, `wrongWayCount: 0` เนื่องจากเป็น transaction เก่าที่สร้างก่อน
  มีการเก็บ direction จึงยังสรุปจำนวนรถย้อนศรย้อนหลังไม่ได้
- ตรวจล่าสุด: root TypeScript compile ผ่าน, vehicle-class smoke ผ่าน และ client tests ผ่าน
  8 suites / 23 tests
