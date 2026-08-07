# 3D Service Performance Optimization Plan

> สถานะปัจจุบัน: เอกสารนี้เป็นแผนและ baseline ของงาน performance ไม่ใช่คู่มือติดตั้ง
> PCD แบบ FTP ปัจจุบันใช้ Sensor HTTP ผ่าน `pcdServer` และมี local-file fallback ตาม path
> เดิม โดยโค้ดปัจจุบันไม่มี fixed delay 4,000 ms แบบใน baseline เดิมแล้ว

## เป้าหมาย

- ลดเวลาจาก `transit_end` จนรายการขึ้นเว็บ โดยไม่เปลี่ยน Sensor TCP/XML, PCD path,
  Socket.IO หรือ WIM contract
- ลดเวลาการเปิด PCD 3D เหลือไม่เกิน 300-500 ms สำหรับไฟล์ขนาดปกติ
- เมื่อไฟล์ PCD พร้อมแล้ว รายการควรขึ้นเว็บภายใน 1-1.5 วินาที

## ข้อห้าม

- ห้ามเปลี่ยน TCP/XML ที่รับจาก 3D Sensor
- ห้ามเปลี่ยน PCD path หรือชื่อไฟล์ รวมถึง compatibility ของไฟล์ local ที่ deployment ใช้อยู่
- ห้ามเปลี่ยน route, query parameter หรือ response shape ที่เว็บใช้อยู่
- ห้ามเปลี่ยน Socket.IO event หรือ payload
- ห้ามเปลี่ยน WIM endpoint, method, field, type, unit, จำนวนครั้ง หรือลำดับการส่ง
- ห้ามส่ง WIM ก่อน PCD, LPR และ OCR ที่จำเป็นพร้อม

รายละเอียด WIM อยู่ใน [WIM_COMPATIBILITY_CONTRACT.md](./WIM_COMPATIBILITY_CONTRACT.md)

## Bottleneck ที่ยืนยันแล้ว

1. Baseline เดิมมี `setTimeout(process3D, 4000, ...)`; phase readiness ปัจจุบันนำ fixed delay
   นี้ออกแล้ว และใช้ PCD local check/HTTP backfill แทน
2. `/sensor-3d/pcd` ใช้ `Set` แล้ววน `filter()` ซ้ำ ทำให้ใกล้เคียง O(n²)
3. หลังบันทึก Transaction มี count query 10 ครั้งแบบเรียงลำดับก่อน emit `station`
4. กราฟใช้ count query 24 ครั้งแบบเรียงลำดับ
5. Counter และ OCR อยู่บน critical path และ HTTP ไม่มี stage timing/timeout ชัดเจน
6. PCD parsing และ `renderToBufferSync()` ทำงานใน Node process เดียว
7. Index ยังไม่ครอบคลุม `timestamp+typeCar`, `timestamp+lane`, PCD `id+lane` และ LPR `id`

## แผนดำเนินการ

### Phase 0: เก็บ Baseline

เพิ่ม structured timing log โดยใช้ transaction/correlation ID เดียวกัน:

1. รับ `transit_end`
2. พบไฟล์ PCD ครั้งแรก
3. ไฟล์ PCD พร้อมอ่าน
4. อ่าน/แปลง PCD เสร็จ
5. สร้างภาพเสร็จ
6. Counter เสร็จ
7. OCR เสร็จ
8. MongoDB save เสร็จ
9. emit `station`
10. เริ่ม/จบการส่ง WIM

เก็บอย่างน้อย 30 รายการ พร้อม median, p95, max, ขนาดไฟล์ และจำนวน points

### Phase 1: แก้ PCD Endpoint

- ตัด `filter()` deduplication ที่ซ้ำหลัง `Set`
- ลดการแปลง number -> string -> number
- คำนวณ `sin/cos` คงที่นอก loop
- รองรับบรรทัด PCD ผิดรูปแบบอย่างปลอดภัย
- ตรวจ file existence ก่อน `stat`
- คง response เป็น `{ header: {}, data: [...] }`

เกณฑ์ผ่าน: point values และ payload shape ตรงกับผลเดิมทุกกรณีที่ถูกต้อง

### Phase 2: ลด MongoDB Query

- รวม count รถ 10 ประเภทเป็น `$group` aggregation ครั้งเดียว
- เติมประเภทที่ไม่มีข้อมูลเป็นศูนย์โดยคงลำดับและ payload เดิม
- รวมกราฟ 24 ชั่วโมงเป็น aggregation ครั้งเดียว
- ตรวจ `explain()` ก่อนเพิ่ม compound indexes

เกณฑ์ผ่าน: `summary-type`, `station` และ `graph` ตรงกับ golden snapshot เดิม

### Phase 3: PCD readiness และ HTTP backfill โดยคง path เดิม

ไม่แก้ Sensor TCP/XML หรือ stored PCD path แต่เปลี่ยน internal readiness gate:

1. ใช้ path เดิมที่ระบบคำนวณไว้
2. ตรวจ local file ทุก 100-200 ms
3. ต้องพบไฟล์ อ่านได้ ขนาดมากกว่าศูนย์ และขนาดคงที่ต่อเนื่องสองรอบ
4. เมื่อพร้อมให้ประมวลผลทันที
5. ถ้า local file ไม่พร้อม ให้ดึงจาก Sensor ผ่าน `pcdServer`, ตรวจ `trs_id`, มี maximum
   timeout และ log สาเหตุเมื่อไม่พร้อม

เกณฑ์ผ่าน: ไม่อ่าน partial file, ไม่เปลี่ยน path/ชื่อไฟล์ และไม่เกิด WIM ซ้ำหรือข้อมูลไม่ครบ

### Phase 4: ลด CPU ซ้ำ

- Cache/persist ผล PCD transform ตาม immutable transaction ID
- เปิด transaction เดิมไม่ต้องคำนวณใหม่
- พิจารณา worker thread สำหรับ chart เมื่อ timing ยืนยันว่า block event loop
- คง generated image path และ WIM values เดิม

### Phase 5: ตรวจ External Dependency

- วัด Counter และ OCR แยกกัน
- กำหนด timeout ได้เมื่อยืนยัน failure behavior กับเจ้าของระบบแล้วเท่านั้น
- ห้ามสร้างหรือส่ง WIM payload ที่ข้อมูลไม่ครบ
- ห้ามย้ายลำดับการส่ง WIM โดยไม่มี integration test และอนุมัติแยก

## Release Strategy

แยก commit และ deploy ทีละช่วง:

1. Timing instrumentation
2. PCD loop optimization
3. MongoDB aggregation/indexes
4. File-readiness detection
5. Cache/worker isolation

ทุกช่วงต้องผ่าน [PERFORMANCE_TEST_CHECKLIST.md](./PERFORMANCE_TEST_CHECKLIST.md), เทียบ WIM payload ก่อน/หลัง และมี commit สำหรับ rollback

## Definition of Done

- เวลา median/p95 ดีขึ้นจาก baseline
- Web API และ Socket payload ตรงกับ golden snapshot
- WIM method, endpoint, payload, value, count และ order เหมือนเดิม
- Sensor TCP/XML และ PCD path/filename compatibility เหมือนเดิม
- Failure case ไม่สร้าง WIM ซ้ำหรือข้อมูลไม่ครบ

