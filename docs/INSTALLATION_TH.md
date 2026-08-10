# คู่มือติดตั้งระบบ 3D

ระบบนี้ใช้ Node.js 24, MongoDB, API port 3210 และ Web production port 3220 โดยขอบเขตปัจจุบันประกอบด้วย Sensor TCP/XML, PCD ผ่าน HTTP, LPR, OCR, Overview, MongoDB, Socket.IO, Dashboard, Transaction และ Report เท่านั้น

## สิ่งที่ต้องเตรียม

- Node.js รุ่น `>=24 <25`
- MongoDB ที่ API เข้าถึงได้
- PM2 สำหรับ production
- IP/Port ของ 3D Sensor แต่ละเลน
- URL กล้อง LPR และ Overview ของแต่ละเลน
- Sensor PCD HTTP URL และ credentials หากต้อง login
- OCR endpoint ที่ตั้งค่าใน backend

ไม่ต้องติดตั้ง FTP/FileZilla และไม่ต้องตั้งค่า WIM/Central, Parking หรือ Counter

## Environment

คัดลอก `.env.example` เป็น `.env` ได้ทันที:

```powershell
Copy-Item .env.example .env
```

ค่าเริ่มต้นรองรับ MongoDB ที่ `127.0.0.1:27017/3d` และ restricted LAN อยู่แล้ว ถ้า `JWT_SECRET` ว่าง ระบบจะสร้าง secret แบบสุ่มถาวรไว้ใน `.runtime/secrets/` ถ้า `CORS_ALLOWED_ORIGINS` ว่าง ระบบจะใช้ localhost, hostname และ LAN IPv4 ของเครื่องอัตโนมัติ

ถ้า MongoDB ยังไม่มีผู้ใช้ ระบบจะสร้างผู้ดูแล `admin` พร้อมรหัสสุ่มให้ครั้งเดียวโดยอัตโนมัติ อ่านรหัสด้วย `Get-Content .runtime\bootstrap\initial-admin.txt` ฐานข้อมูลที่มีผู้ใช้อยู่แล้วจะไม่ถูกแก้ เข้าสู่ระบบแล้วให้เปลี่ยนรหัสทันทีและลบไฟล์ดังกล่าว ไม่ต้องตั้ง `BASIC_AUTH_*` หรือ `DEV_ADMIN_*` สำหรับการติดตั้งปกติ

แก้ `.env` เฉพาะเมื่อ MongoDB หรือ Sensor PCD ต้อง login, ที่อยู่ service ต่างจากค่าเริ่มต้น หรือเข้า Web ผ่าน DNS/VIP อื่น โดย username/password แต่ละชุดต้องตั้งทั้งคู่

ห้าม commit `.env` หรือ secret จริงเข้า Git

## Build

จาก repository root:

```powershell
npm.cmd run typecheck:api
npm.cmd run test:web
npm.cmd run build
npm.cmd run test:migration-contract
```

การติดตั้งหรืออัปเดต dependency ต้องทำเป็นงานแยกและตรวจสอบ Node.js 24 compatibility

ก่อนขึ้น Production ต้องใช้ clean Git checkout จากนั้นรัน `npm.cmd run release:verify` ค่า production, restricted LAN และการปิด dev seed อยู่ใน `.env.example` แล้ว

ขั้นตอน backup, start, smoke test, เก็บข้อมูลจริง 100–200 รายการ และ rollback อยู่ที่
`docs/PRODUCTION_RELEASE_RUNBOOK.md`

## ตั้งค่าระบบ

1. เปิด Web และเข้าสู่ระบบด้วยบัญชีผู้ดูแล
2. เปิดหน้า “ตั้งค่าระบบ 3D”
3. กำหนด station code/name/IP
4. เพิ่มทุกเลนที่ใช้งานจริง พร้อม Sensor IP/Port, LPR URL, Overview URL, PCD HTTP URL และ class filters
5. บันทึกและ restart API เฉพาะช่วงที่ไม่มีรถกำลังประมวลผล

เมื่อเริ่มระบบครั้งแรกและยังไม่มี `station_config` ระบบจะย้าย code/name/IP จาก station record เดิมหนึ่งครั้งเพื่อรักษาข้อมูลสถานี จากนั้น runtime ใช้ `station_config`

## ตรวจหลังติดตั้ง

- `GET /` ตอบกลับจาก API
- `GET /system/health` แสดง database, PCD, LPR, OCR และ Socket.IO
- Sensor เชื่อมต่อ TCP/XML ครบทุกเลน
- log PCD แสดง `state:"exact-match"` และ `trs_id` ตรงกับ transit ID
- Transaction ใหม่มี PCD/LPR/OCR และ Overview ตาม capability ของเลน
- Dashboard และ Reports แสดงทุกเลน
- ไม่มี HTTP request ส่ง transaction ไป WIM/Central, Parking, Counter หรือ third-party อื่น

รายละเอียด PCD ดูที่ `docs/PCD_HTTP_INSTALLATION_CHECKLIST.md` และ checklist ก่อน release ดูที่ `docs/PERFORMANCE_TEST_CHECKLIST.md`
