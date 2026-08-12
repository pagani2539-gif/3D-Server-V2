# Production release runbook

เอกสารนี้เป็นขั้นตอนส่งมอบระบบ 3D บน Windows/PM2 ระบบไม่รองรับ Docker deployment และเครื่องหน้างานใช้ `ติดตั้งระบบ.bat` เป็นทางติดตั้งหรืออัปเดตเพียงทางเดียว

## 1. เตรียม Release

1. ตรวจ `git status --short` และยืนยันไฟล์ทั้งหมดที่จะอยู่ใน release
2. ห้ามนำ `.env`, `.runtime`, log, output, database dump, ภาพจริง หรือ PCD จริงเข้า Git
3. commit และ tag release แล้วตรวจจาก clean checkout
4. รัน release gate จากเครื่องพัฒนาหรือ CI:

```powershell
npm.cmd run release:verify
```

คำสั่งต้องผ่าน API/Web tests, build, migration contract และ production preflight ด้วย Node.js 24

## 2. เตรียมเครื่องหน้างาน

- Node.js `>=24 <25`
- MongoDB เปิดที่ `127.0.0.1:27017`
- โค้ดจาก release/branch ที่อนุมัติและ Git working tree สะอาด
- restricted LAN, private VPN หรือ firewall allowlist; ห้ามเปิด API, WebSocket, MongoDB หรือ OCR ตรงสู่อินเทอร์เน็ต
- ตรวจว่าไม่มีรถกำลังประมวลผลก่อนหยุดหรืออัปเดตระบบ

`.env.example` เป็นค่าพื้นฐานสำหรับเครื่องหน้างาน ตัวติดตั้งจะสร้าง `.env` ให้อัตโนมัติเมื่อยังไม่มี PM2 ไม่กำหนด MongoDB ซ้ำและ API อ่านค่าจาก `.env` ที่ repository root

## 3. สำรองข้อมูลก่อนอัปเดต

บันทึก release commit, เวลา, ผู้ปฏิบัติงาน และตำแหน่ง backup:

```powershell
git rev-parse HEAD
mongodump --host 127.0.0.1 --port 27017 --db 3d --archive=<approved-backup-path> --gzip
```

ทดสอบว่า backup อ่านได้และเก็บไว้นอก repository ห้ามเก็บ dump หรือ secret backup ใน GitHub

Rollback artifact ควรมี source tag เดิม, API `dist`, Web `.next`, PM2 config และสำเนา `.env` ใน secret storage ที่อนุมัติ

## 4. ติดตั้งหรืออัปเดต

ดับเบิลคลิกไฟล์:

```text
ติดตั้งระบบ.bat
```

ตัวติดตั้งจะตรวจ Node/MongoDB/Git, ติดตั้งจาก lockfiles, build, run preflight, เตรียมบัญชี `admin`, start/reload PM2, `pm2 save`, ตรวจ Web และเปิดหน้า Login

ห้ามใช้สคริปต์ติดตั้งชื่ออื่นหรือข้าม preflight บนเครื่องหน้างาน

หากผู้ดูแลต้องตรวจหรือแก้ปัญหาแต่ละคำสั่งแยกกัน ให้ทำตาม `MANUAL_DEPLOYMENT_COMMANDS_TH.md` ซึ่งถอดขั้นตอนจากตัวติดตั้งมาตรฐานและระบุผลที่ต้องตรวจหลังทุกชุด

## 5. บัญชีและข้อมูลเดิม

ทุกการติดตั้งจะสร้างหรือรีเซ็ตบัญชีเป็น:

```text
admin / 123456789
```

Session เดิมของ `admin` จะหมดอายุและหน้าเว็บบังคับตั้งรหัสใหม่อย่างน้อย 8 ตัวอักษร ข้อมูลรถ ผู้ใช้รายอื่น และการตั้งค่าสถานีเดิมไม่ถูกลบ

การเปิด API โดยไม่ผ่านตัวติดตั้งจะสร้างบัญชีชั่วคราวนี้เฉพาะเมื่อฐานข้อมูลว่าง การ restart PM2 ปกติไม่เปลี่ยนรหัส

## 6. Secrets และ Network

- ห้ามเก็บรหัสเข้าเว็บใน `.env`
- หาก `JWT_SECRET` ไม่ได้กำหนด ระบบสร้างค่าถาวรแบบสุ่มใน `.runtime/secrets/` ซึ่ง Git ignore
- `JWT_KEY` เป็น compatibility fallback เดิมเท่านั้น ไม่ควรใช้กับการติดตั้งใหม่
- Basic Auth ใช้เฉพาะ protected account-creation endpoint ไม่จำเป็นสำหรับตัวติดตั้งมาตรฐาน
- หาก Sensor PCD ขอ authentication ให้กำหนด `PCD_HTTP_USER` และ `PCD_HTTP_PASSWORD` เป็นคู่
- ห้ามใส่ secret ใน command line, Git, chat, `pm2.yaml` หรือเอกสาร

Production PM2 กรองเฉพาะ Warning ที่ยืนยันแล้วจาก MongoDB driver/Mongoose รุ่นเดิมผ่าน `api/scripts/runtime-warning-filter.js` Unknown warnings และ Error จริงยังแสดงตามปกติ

## 7. Smoke test หลังติดตั้ง

ตรวจอย่างน้อย:

- `3d-api` และ `3d-web` อยู่สถานะ online
- `http://localhost:3210/` และ `http://localhost:3220/` ตอบกลับ
- Login ด้วยรหัสชั่วคราวและเปลี่ยนรหัสสำเร็จ
- System Health หลัง Login แสดง MongoDB, PCD, LPR, OCR และ Socket.IO
- Station configuration ถูกต้อง
- Sensor ทุกเลนเชื่อม TCP/XML ได้
- ไม่มี Error ใหม่ใน PM2 log

Automated smoke สำหรับผู้ดูแล release ใช้บัญชีทดสอบผ่าน environment ของ shell โดยไม่บันทึกลง Git:

```powershell
$env:SMOKE_USERNAME='<operator>'
$env:SMOKE_PASSWORD='<password>'
npm.cmd run smoke:production
```

## 8. Live transaction gate

เก็บอย่างน้อย 100–200 intended transactions หรือ 30–60 นาที แล้วตรวจ:

- completed transactions เท่ากับ MongoDB inserts
- duplicate documents เท่ากับ 0
- PCD `trs_id` ตรงกับ requested transit ID
- LPR/Overview/PCD อยู่กับ transaction และ lane ที่ถูกต้อง
- pending/failed processing ไม่มีงานค้างโดยไม่ทราบสาเหตุ
- Socket.IO ส่ง `data`, `graph`, `station`, `summary-type`
- Dashboard, Transactions และ Reports ให้ยอดสอดคล้องกัน
- ไม่มี outbound transaction ไป WIM/Central, Parking, Counter หรือ third party
- บันทึก median/p95 ของ completed, OCR, MongoDB, PCD HTTP และ PCD backfill

## 9. Rollback

Rollback เมื่อพบ transaction หาย/ซ้ำ, PCD identity mismatch, Sensor reconnect ไม่ได้, MongoDB inserts ไม่ตรง completed, ภาพผิดคัน/เลน, API/Web ล่มต่อเนื่อง หรือ error rate เพิ่มผิดปกติ

ขั้นตอน:

1. หยุดรับข้อมูลในช่วงที่ปลอดภัย
2. เก็บ log และเวลาที่เริ่มผิดปกติ
3. คืน source/artifact และ `.env` จาก release ก่อนหน้า
4. start/reload PM2 ด้วย configuration ก่อนหน้า
5. ตรวจ API/Web/MongoDB/Sensor และรายการรถหลัง rollback
6. ห้ามลบหรือรวมข้อมูลที่เกิดระหว่าง cutover อัตโนมัติ ให้ตรวจทีละรายการ

การ restore database dump ต้องได้รับการอนุมัติแยก เพราะอาจเขียนทับข้อมูลรถที่เกิดหลัง backup
