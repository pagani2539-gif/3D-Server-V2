# สรุปงานวิเคราะห์และปรับปรุงประสิทธิภาพระบบ 3D

> เอกสารนี้เป็น historical work summary ของรอบทดสอบเดิม ตัวเลขและ flow ในส่วน
> baseline ไม่ใช่สถานะ runtime ปัจจุบันทั้งหมด ปัจจุบัน PCD active path ใช้ Sensor HTTP
> ผ่าน `pcdServer`; ให้ใช้ `docs/INSTALLATION_TH.md` และ
> `docs/PCD_HTTP_INSTALLATION_CHECKLIST.md` สำหรับการติดตั้งใหม่

วันที่สรุป: 16 กรกฎาคม 2026

เอกสารนี้สรุปการตรวจสอบ bottleneck และการแก้ไขตั้งแต่เริ่มต้นจนถึง Phase 3 สำหรับโปรเจกต์ `3Dservice` โดยมีเงื่อนไขสำคัญว่าต้องไม่เปลี่ยนรูปแบบการรับหรือส่งข้อมูลที่ระบบเดิมและ WIM ใช้งานอยู่

## 1. เป้าหมายของงาน

- ลดเวลาตั้งแต่ได้รับ `transit_end` จน Transaction 3D พร้อมแสดงบนเว็บ
- ลดเวลาเปิดข้อมูล PCD ในหน้าเว็บ
- หาจุดที่ช้าจากหลักฐาน timing log ไม่ใช้การคาดเดา
- คง TCP/XML, FTP, HTTP, Socket.IO และ WIM contract เดิม
- คงชื่อไฟล์ PCD, directory และลำดับการประมวลผลเดิม
- ไม่เปลี่ยน dependency หรือช่วง Node.js runtime โดยไม่จำเป็น โดย runtime เป้าหมาย
  ปัจจุบันคือ Node.js 24 (`>=24 <25`) ตามการตัดสินใจที่บันทึกใน
  `docs/NODE24_RUNTIME.md`

## 2. Flow การทำงานเดิมที่ตรวจพบ

```text
3D Sensor transit_begin
  -> จับภาพ LPR
  -> บันทึก MongoDB record สำหรับ path ของ PCD
  -> Sensor ส่งไฟล์ PCD ผ่าน FTP

3D Sensor transit_end
  -> รอแบบตายตัว 4,000 ms
  -> ค้น PCD record จาก MongoDB
  -> ตรวจและอ่านไฟล์ PCD
  -> สร้างภาพกราฟ 3D
  -> เรียก Counter/Parking
  -> เรียก OCR
  -> บันทึก Transaction ลง MongoDB
  -> MongoDB change stream ส่ง Socket.IO และข้อมูลไป WIM
```

คำค้นหา PCD ที่อยู่บน critical path คือ:

```ts
PCDModel.findOne({ id, lane })
    .sort({ stamp: -1 })
    .limit(1)
    .lean()
```

## 3. Bottleneck ที่พบ

### 3.1 การรอคงที่ 4 วินาที

โค้ดเดิมมี:

```ts
setTimeout(process3D, 4000, config, doc);
```

แม้ไฟล์ PCD จะพร้อมก่อน ระบบก็ต้องรอครบ 4 วินาทีเสมอ

### 3.2 MongoDB lookup ไม่มี compound index

PCD schema เดิมไม่มี index ที่รองรับการค้นหาด้วย `id + lane` และ sort ด้วย `stamp` ทำให้ข้อมูลหน้างานใช้เวลา lookup ประมาณ 2.8-3.3 วินาที

### 3.3 PCD endpoint มี loop ซ้ำ

`/sensor-3d/pcd` ใช้ `Set` กำจัดข้อมูลซ้ำแล้ว แต่ยังนำข้อมูลไป `filter()` ซ้ำในลักษณะใกล้เคียง O(n²) ทำให้การเปิดโมเดล 3D ช้าโดยไม่จำเป็น

### 3.4 งานรองบน critical path

จาก log หน้างานหลังแก้ MongoDB index พบว่า:

- OCR ใช้ประมาณ 331-366 ms
- สร้างภาพกราฟใช้ประมาณ 143-194 ms
- อ่าน PCD ใช้ประมาณ 23-90 ms
- MongoDB save ใช้ประมาณ 3 ms

### 3.5 จุดที่ยังไม่ได้แก้ในรอบนี้

- Report/Socket flow มี count query ประเภทรถ 10 ครั้งแบบเรียงลำดับ
- กราฟรายชั่วโมงมี query 24 ครั้งแบบเรียงลำดับ
- OCR และ Counter เป็น external HTTP dependency
- การสร้างกราฟแบบ synchronous ยังใช้ Node.js process เดียวกับ HTTP/Socket.IO

## 4. เอกสารควบคุมที่สร้างขึ้น

### `AGENTS.md`

กำหนดขอบเขตและข้อห้ามสำหรับผู้พัฒนาที่เข้ามาแก้ระบบ เช่น ห้ามเปลี่ยน FTP, Socket payload และ WIM contract ระหว่างงาน performance

### `docs/3D_PERFORMANCE_OPTIMIZATION_PLAN.md`

แผนปรับปรุงประสิทธิภาพแบบแยก Phase พร้อมเกณฑ์ผ่านและ release strategy

### `docs/WIM_COMPATIBILITY_CONTRACT.md`

บันทึก WIM endpoint behavior และ payload ที่ต้องคงเดิม ได้แก่:

- `Id`
- `pcdImg`
- `lpr`
- `licensePlateNumber`
- `licensePlateProvince`
- `lane`
- `vehicleType`
- `timeStamp`
- `width`
- `height`
- `length`
- `stationId`
- `stationIp`

### `docs/PERFORMANCE_TEST_CHECKLIST.md`

Checklist สำหรับตรวจ PCD, Socket.IO, Sensor, FTP, WIM, MongoDB, load test และ rollback ก่อน release

## 5. Phase 0: เพิ่ม structured timing log

ไฟล์ที่แก้:

```text
src/service/sensor3d.service.ts
```

เพิ่ม log รูปแบบ JSON ต่อหนึ่งบรรทัด โดยใช้ prefix:

```text
[3d-processing]
```

Stage ที่บันทึกประกอบด้วย:

- `queued`
- `started`
- `pcd_lookup`
- `pcd_record_wait`
- `pcd_file_wait`
- `pcd_file_check`
- `pcd_read`
- `chart_render`
- `parking_lookup`
- `counter`
- `ocr`
- `mongo_save`
- `completed`
- `failed`

ข้อมูลสำคัญใน log:

- `timestamp`: เวลาจริงแบบ ISO
- `id`: รหัสรถ/Transaction correlation ID
- `lane`: Lane ที่รับข้อมูล
- `stage`: ขั้นตอนปัจจุบัน
- `durationMs`: เวลาของขั้นตอนนั้น
- `totalMs`: เวลารวมหลังเริ่มประมวลผล

การเพิ่ม log นี้ไม่เปลี่ยน HTTP, Socket.IO หรือ WIM payload

## 6. Phase 1: ปรับ PCD endpoint

ไฟล์ที่แก้:

```text
src/controller/sensor3d.controller.ts
```

สิ่งที่แก้:

- ตัด duplicate filtering ที่ทำงานซ้ำหลัง `Set`
- ประมวลผล PCD หลังบรรทัด `DATA ascii` แบบรอบเดียว
- คำนวณค่า `sin/cos` ที่คงที่ไว้นอก loop
- ลดการแปลง number/string ที่ไม่จำเป็น
- ข้ามบรรทัด PCD ที่ผิดรูปแบบแทนการทำให้ request ล้ม
- ตรวจกรณีไม่มี MongoDB result, path หรือไฟล์ก่อนอ่าน
- คง response shape เดิม:

```json
{
  "header": {},
  "data": []
}
```

เพิ่ม log สำหรับการเปิด PCD จากเว็บ:

```text
pcd-performance
```

ผลทดสอบจากไฟล์ PCD ตัวอย่างขนาดประมาณ 131-141 KB และประมาณ 5,000 points:

| รายการ | ก่อนแก้ | หลังแก้ |
| --- | ---: | ---: |
| เวลา parse/transform | 177-183 ms | 11-13 ms |
| ความเร็วโดยประมาณ | 1 เท่า | 15-16 เท่า |

ผล JSON ของไฟล์ที่ถูกต้องตรงกับระบบเดิม ส่วนไฟล์ผิดรูปแบบที่โค้ดเดิมล้ม ระบบใหม่จะข้ามบรรทัดเสีย

## 7. Phase 2: เพิ่ม MongoDB compound index

ไฟล์ที่แก้:

```text
src/model/pcd.model.ts
```

เพิ่ม index:

```ts
PCDSchema.index(
    { id: 1, lane: 1, stamp: -1 },
    { name: 'idx_pcd_id_lane_stamp', background: true }
);
```

เหตุผล:

- `id` และ `lane` เป็น equality condition
- `stamp: -1` รองรับการเลือก record ล่าสุด
- `background: true` ลดผลกระทบขณะสร้าง index บน collection ที่มีข้อมูลเดิม

### ผลวัดก่อนเพิ่ม index

ตัวอย่างจาก log หน้างาน:

```text
pcd_lookup = 2,867 ms
pcd_lookup = 3,323 ms
pcd_lookup = 3,329 ms
```

### ผลวัดหลังเพิ่ม index

| ID | Lane | `pcd_lookup` |
| --- | --- | ---: |
| 13966 | 2 | 5 ms |
| 15139 | 1 | 5 ms |
| 15140 | 1 | 2 ms |

ผลเบื้องต้นลดจากประมาณ 2.8-3.3 วินาที เหลือ 2-5 ms แสดงว่า Phase 2 แก้ bottleneck หลักของ MongoDB lookup ได้แล้ว

## 8. Phase 3: เปลี่ยน fixed delay เป็น PCD readiness polling

ไฟล์ที่แก้:

```text
src/service/sensor3d.service.ts
```

ค่าที่ใช้:

```ts
PCD_READY_POLL_MS = 150
PCD_READY_TIMEOUT_MS = 4000
PCD_READY_STABLE_CHECKS = 2
```

พฤติกรรมใหม่:

1. เมื่อได้รับ `transit_end` ให้เริ่ม `process3D()` ทันที
2. ค้น PCD record จาก MongoDB ทันที
3. ถ้ายังไม่พบ record ให้ตรวจซ้ำภายใน deadline เดิม 4 วินาที เพื่อป้องกัน race กับ `addPathPCD()`
4. เมื่อได้ path แล้ว ให้ตรวจไฟล์ทุก 150 ms
5. ไฟล์ต้องเป็น file จริง ขนาดมากกว่า 0 และอ่านได้
6. ขนาดและ modified time ต้องนิ่งสองรอบติดต่อกัน
7. เมื่อพร้อมให้เริ่มอ่าน PCD ทันที ไม่ต้องรอครบ 4 วินาที

การตรวจสองรอบทำให้ไฟล์ที่พร้อมอยู่แล้วเริ่มได้ในเวลาประมาณ 150 ms ส่วนไฟล์ที่ยังเขียนอยู่จะรอจนขนาดนิ่งก่อนอ่าน

### การป้องกัน race condition

`stream-3d.feature.ts` เรียก `addPathPCD()` โดยไม่ได้ await การบันทึก MongoDB หากยกเลิก delay แล้วค้นเพียงครั้งเดียว อาจค้นไม่พบ PCD record ทั้งที่กำลังถูกบันทึกอยู่ Phase 3 จึงเพิ่ม `pcd_record_wait` เพื่อรองรับกรณีนี้

### Timeout และ legacy fallback

เพื่อไม่เปลี่ยน failure behavior และผลการส่ง WIM โดยไม่ได้รับอนุมัติเพิ่ม เมื่อครบ 4 วินาทีแล้วยังยืนยันว่าไฟล์นิ่งไม่ได้ จะมี log:

```text
ready:false timedOut:true legacyFallback:true
```

จากนั้นระบบจะกลับไปใช้พฤติกรรมเดิม การเปลี่ยนเป็นหยุด Transaction/WIM เมื่อ timeout ต้องได้รับอนุมัติแยก เพราะมีผลต่อจำนวนและเงื่อนไขการส่งข้อมูล

## 9. ผลเวลาโดยรวมที่วัดได้

### หลัง Phase 2 แต่ก่อนเปิดใช้ Phase 3

| ID | fixed wait | เวลาประมวลผลหลังเริ่ม | เวลารวมโดยประมาณ |
| --- | ---: | ---: | ---: |
| 13966 | 4,001 ms | 584 ms | 4.59 วินาที |
| 15139 | 4,002 ms | 628 ms | 4.63 วินาที |
| 15140 | 4,001 ms | 546 ms | 4.55 วินาที |

### เป้าหมายหลัง Phase 3

เมื่อไฟล์ PCD พร้อมเร็ว:

```text
PCD readiness ประมาณ 150-450 ms
+ processing ประมาณ 550-650 ms
= รวมประมาณ 0.7-1.2 วินาที
```

ตัวเลขหลัง Phase 3 เป็นเป้าหมายที่ต้องยืนยันจากรถจริงอย่างน้อย 20-30 รายการ ยังไม่ควรถือว่าเป็นผล production จนกว่าจะมี log หลัง deploy

## 10. วิธีอ่าน log หลัง Phase 3

กรณีปกติ:

```text
stage:"queued" maxWaitMs:4000
stage:"started" waitMs:0
stage:"pcd_lookup" durationMs:2-10 found:true
stage:"pcd_file_wait" ready:true timedOut:false legacyFallback:false
stage:"pcd_read"
stage:"chart_render"
stage:"ocr"
stage:"mongo_save"
stage:"completed"
```

กรณี MongoDB record บันทึกช้า:

```text
stage:"pcd_lookup" found:false
stage:"pcd_record_wait" found:true
```

กรณีไฟล์ไม่พร้อมภายใน deadline:

```text
stage:"pcd_file_wait" ready:false timedOut:true legacyFallback:true
```

กรณีไม่มี MongoDB record ภายใน deadline:

```text
stage:"failed" reason:"pcd_record_not_found"
```

## 11. ข้อสรุปเกี่ยวกับ Nginx และ PM2

> หมายเหตุสถานะปัจจุบัน: ข้อมูล Nginx ด้านล่างเป็นสภาพที่ตรวจพบในเหตุการณ์เดิม
> ก่อนเปลี่ยน frontend ปัจจุบัน port `3220` ใช้ Next.js จากโฟลเดอร์ `client/`
> ภายใต้ PM2 process ชื่อ `3d-web` โดยตรง ส่วน Nginx static website เดิมถูกเลิกใช้
> Backend `3d-api` (ชื่อเดิม `3D-system`) ยังคงอยู่ที่ port `3210` และรักษา external integration
> contracts เดิมทั้งหมด

จากการตรวจเครื่องหน้างาน:

- Nginx รันจาก `C:\3D\nginx\nginx.exe`
- Nginx listen ที่ port `3220` และใช้เสิร์ฟ frontend static files
- config ที่ตรวจไม่พบ active `proxy_pass` สำหรับ 3D API
- frontend เรียก API โดยตรงที่ `http://<host>:3210/sensor-3d/pcd`
- Nginx จึงไม่ใช่ bottleneck ของ API PCD ในเหตุการณ์ที่ตรวจครั้งนี้

PM2 console ที่เห็นในเหตุการณ์เดิมคือ output log ของ process ชื่อเดิม
`3D-system` ซึ่งปัจจุบันเปลี่ยนเป็น `3d-api` โดยไฟล์ log ปกติอยู่ใต้:

```text
%USERPROFILE%\.pm2\logs
```

ตรวจตำแหน่งจริงได้ด้วย:

```bat
pm2 show 3d-api
```

ข้อความ `Error: Not Found` เป็น 404 จาก Express/static file request และไม่ใช่หลักฐานว่าการคำนวณ PCD ล้ม ต้องดู URL/request ที่ทำให้เกิด 404 แยกต่างหาก

ข้อความ FTP `Error getting size of file` ที่พบในตัวอย่างไม่ทำให้ Transaction ล้ม เพราะหลังจากนั้น log แสดง `pcd_file_check exists:true` และประมวลผลสำเร็จ แต่ควรติดตามจำนวนครั้งหากเกิดถี่ขึ้น

## 12. ไฟล์ source ที่เปลี่ยน

| ไฟล์ | การเปลี่ยนแปลง |
| --- | --- |
| `src/controller/sensor3d.controller.ts` | ปรับ PCD parsing/deduplication และเพิ่ม `pcd-performance` log |
| `src/model/pcd.model.ts` | เพิ่ม compound index `id + lane + stamp` |
| `src/service/sensor3d.service.ts` | เพิ่ม stage timing และ PCD readiness polling |

ไฟล์ต่อไปนี้ไม่ได้เปลี่ยนในการทำ Phase 3:

- `src/ftp/server.ts`
- `src/feature/stream-3d.feature.ts`
- `src/feature/transit-data.feature.ts`
- WIM payload mapping ใน `saveDatatoMainServer()`

## 13. วิธีนำ Phase 3 ไปทดสอบหน้างาน

คัดลอกเฉพาะ:

```text
src\service\sensor3d.service.ts
```

ไปยัง:

```text
C:\3Dservice\src\service\sensor3d.service.ts
```

จากนั้นรัน:

```bat
cd /d C:\3Dservice
npm.cmd run postinstall
```

ถ้า compile สำเร็จจึง restart:

```bat
pm2 restart 3d-api
pm2 logs 3d-api
```

ไม่ควร restart หาก TypeScript compile ไม่ผ่าน

## 14. เกณฑ์ทดสอบหน้างาน

เก็บรถจริงอย่างน้อย 20-30 รายการ ครอบคลุมทุก Lane และตรวจ:

- `pcd_lookup` ควรต่ำกว่า 50-100 ms
- `pcd_file_wait` ส่วนใหญ่ควร `ready:true`
- `started.waitMs` ควรใกล้ 0 ไม่ใช่ 4,000 ms
- `completed.totalMs` เป้าหมายประมาณ 700-1,200 ms เมื่อไฟล์พร้อมเร็ว
- Transaction หนึ่งรายการแสดงบนเว็บหนึ่งครั้ง
- MongoDB มีหนึ่ง Transaction ต่อ input ที่ตั้งใจ
- WIM ได้รับหนึ่ง request ต่อ Transaction ตามลำดับเดิม
- WIM field, type, timestamp และค่าทุก field เหมือนเดิม
- ทดสอบไฟล์เร็ว ไฟล์ช้า ไฟล์กำลังเขียน ไฟล์หาย และรถพร้อมกันหลาย Lane

## 15. สถานะการตรวจสอบ

- Node.js syntax check ผ่านด้วย `node --experimental-strip-types --check`
- `git diff --check` ผ่าน
- ตรวจแล้วว่า fixed `setTimeout(process3D, 4000)` ถูกนำออก
- ตรวจแล้วว่า FTP/TCP/Socket source files ไม่เปลี่ยนใน Phase 3
- ตรวจแล้วว่า WIM payload fields ไม่ได้ถูกแก้
- เครื่องพัฒนาไม่มี `node_modules` จึงยังไม่ได้ compile ทั้งโปรเจกต์ในเครื่องพัฒนา
- Phase 1 และ Phase 2 ผ่านการ compile และทดสอบเบื้องต้นบนเครื่องหน้างานแล้ว
- Phase 3 ต้องรัน `npm.cmd run postinstall` และทดสอบรถจริงก่อนถือว่าเสร็จสมบูรณ์

## 16. งานแนะนำลำดับถัดไป

1. เก็บ Phase 3 log อย่างน้อย 20-30 รายการ และคำนวณ median/p95/max
2. เพิ่ม timing หลัง MongoDB save สำหรับ Socket `station` emit และ WIM send
3. ยืนยัน WIM exactly-once และ ordering จากข้อมูลจริง
4. รวม count query ประเภทรถ 10 ครั้งเป็น aggregation เดียว โดยคง payload และลำดับเดิม
5. รวม query กราฟ 24 ชั่วโมงเป็น aggregation เดียว
6. วิเคราะห์ OCR และ chart rendering เพิ่ม หากยังต้องการลดต่ำกว่า 700 ms

ไม่แนะนำให้เพิ่มจำนวน PM2 instances หรือเปิด cluster โดยตรง เนื่องจากอาจสร้าง Sensor connection, MongoDB change stream หรือการส่ง WIM ซ้ำ

## 17. ผลวัดหน้างานจาก PM2 log วันที่ 17 กรกฎาคม 2026

วิเคราะห์ structured log ของ process `3D-system` จำนวน 492 transaction จาก Lane 1 และ Lane 2 ได้ผลดังนี้:

| Stage | Samples | Median | p95 | Max |
| --- | ---: | ---: | ---: | ---: |
| `pcd_file_wait` | 492 | 604 ms | 904 ms | 3,998 ms |
| `pcd_lookup` | 492 | 3 ms | 4 ms | 47 ms |
| `pcd_read` | 491 | 18 ms | 36 ms | 245 ms |
| `chart_render` | 491 | 88 ms | 130 ms | 378 ms |
| `counter` | 492 | 2 ms | 5 ms | 57 ms |
| `ocr` | 492 | 462 ms | 975 ms | 11,290 ms |
| `mongo_save` | 492 | 2 ms | 4 ms | 15 ms |
| `completed` | 492 | 1,255 ms | 1,950 ms | 12,696 ms |

PCD readiness สำเร็จ 491 จาก 492 รายการ: Lane 1 จำนวน 303 รายการและ Lane 2 จำนวน 188 รายการ มี Lane 2 timeout หนึ่งรายการที่ 3,998 ms และบันทึก `pcd_file_missing` 4,000 ms ตาม failure path เดิม

ผลนี้ยืนยันว่า fixed delay 4,000 ms ถูกนำออกจากเส้นทางปกติแล้ว แต่ p95 ของเวลารวมยังสูงกว่าเป้าหมาย 1.5 วินาที โดย OCR เป็น bottleneck หลักและมี outlier สูงสุด 11.29 วินาที

PM2 log รุ่นที่ใช้วัดไม่มี `saveDatatoMainServer` entry จึงยังใช้ยืนยัน WIM exactly-once หรือ ordering ไม่ได้ รอบถัดไปเพิ่ม structured log `[transaction-stream]` และ `[wim-delivery]` ที่มี transaction ID, destination count, destination index, duration และผลสำเร็จ/ล้มเหลว โดยไม่เปลี่ยน WIM method, destination lookup, payload, retry หรือ failure semantics

## 18. ผลตรวจหลังสลับ PM2 process วันที่ 17 กรกฎาคม 2026

- สลับ backend จาก `3D-system` เป็น `3d-api` สำเร็จโดยหยุด process เดิมก่อน จึงไม่มี Sensor connection หรือ MongoDB change stream ทำงานซ้อนกัน
- `3d-api` ทำงานด้วย Node.js 24.18.0 และเชื่อม MongoDB, FTP, Sensor Lane 1/2, Socket.IO และ HTTP port 3210 สำเร็จ
- ลบ process เดิมออกจาก PM2 และบันทึก startup list ด้วย `pm2 save` แล้ว
- ตัวอย่างหลัง deploy 4 transaction มี `completed`, `transaction-stream insert_received`, WIM `started` และ WIM `completed` อย่างละ 4 รายการ โดยไม่พบ transaction ID ซ้ำ
- ทั้ง 4 รายการมี `destinationCount: 0` เพราะ collection `setting_third_parties` ว่าง จึงไม่มี HTTP request ส่งไป WIM

สถานะนี้ยังไม่ผ่าน WIM release gate จนกว่าจะเพิ่ม setting ประเภท `central` ด้วย URL จริงที่ผู้ดูแล WIM ยืนยัน ห้ามใช้ placeholder หรือเดาปลายทาง จากนั้นต้องเก็บ log ใหม่เพื่อยืนยัน destination count เท่ากับค่าที่ตั้งใจ, หนึ่ง destination completion ต่อ transaction และ ordering ตาม transaction stream

## 19. Overview Vehicle Snapshot วันที่ 17 กรกฎาคม 2026

- เพิ่มกล้อง Overview Lane 1 ที่ `10.1.28.93` และ Lane 2 ที่ `10.1.28.94` โดย URL เต็มเก็บใน `setting-devices`
- ภาพถูกจัดเก็บแยกจาก LPR ใต้ `public/overview/images/YYYY/MM/DD/Lane{lane}`
- ดาวน์โหลดแบบ atomic โดยใช้ไฟล์ `.part` และเปลี่ยนชื่อเป็น `.jpg` เมื่อได้ภาพสมบูรณ์เท่านั้น
- กล้องตอบ `image/jpeg` และทดสอบรถจริงได้ทั้ง Lane 1/2 โดยไม่พบ snapshot failure หรือ partial file ในช่วงตรวจ
- ตัวอย่าง 14 ภาพแรกมี median 129 ms, p95 1,443 ms และ max 1,443 ms
- path ของภาพเก็บใน LPR record และ mapping collection `overview_transaction_links` แยกจาก Transaction
- mapping หลัง deploy รอบสุดท้ายจับคู่ Transaction `_id` ได้ตรง 2 จาก 2 รายการที่เสร็จในช่วงตรวจ
- เพิ่ม route ใหม่ `GET /overview-snapshot/latest` สำหรับหน้า Overview โดยไม่เพิ่ม field ใน route, Socket.IO payload หรือ WIM payload เดิม
- หน้า Overview ใช้ภาพ Overview ก่อน และ fallback เป็นภาพ LPR ของ Transaction เดียวกันเมื่อไม่มี Overview mapping

