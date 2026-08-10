# Production release runbook

เอกสารนี้เป็น gate สำหรับระบบ 3D บน Windows/PM2 เท่านั้น ไม่รองรับ Docker deployment

## 1. Freeze release

1. ตรวจ `git status --short` และยืนยันไฟล์ที่จะอยู่ใน release
2. ห้ามรวม `.env`, log, `output/`, dump หรือข้อมูลภาพจริงใน Git
3. commit และ tag release แล้วตรวจจาก clean checkout
4. ติดตั้งจาก lockfileด้วย `npm.cmd --prefix api ci` และ `npm.cmd --prefix web ci`

## 2. Production environment

คัดลอกไฟล์ตัวอย่างหนึ่งครั้ง ค่าเริ่มต้นพร้อมใช้กับ MongoDB ในเครื่องและ restricted LAN:

```powershell
Copy-Item .env.example .env
```

เมื่อ `JWT_SECRET` ว่าง ระบบจะสร้าง secret แบบสุ่มถาวรไว้ใน `.runtime/secrets/` ซึ่งถูก ignore จาก Git เมื่อ `CORS_ALLOWED_ORIGINS` ว่าง ระบบจะอนุญาต localhost, hostname และ LAN IPv4 ของเครื่องโดยอัตโนมัติ แก้ `.env` เฉพาะเมื่อ MongoDB/PCD ต้องใช้ credentials, ค่าติดตั้งต่างจากค่าเริ่มต้น หรือผู้ใช้เข้า Web ผ่าน DNS/VIP อื่น

PM2 ไม่กำหนด MongoDB ซ้ำ ค่าของ API ทุกตัวจึงอ่านจาก `.env` ที่ repository root โดยตรง

สำหรับ MongoDB ใหม่ที่ยังไม่มีผู้ใช้ API จะสร้าง `admin` พร้อมรหัสสุ่มครั้งเดียวใน `.runtime/bootstrap/initial-admin.txt` ให้เปลี่ยนรหัสทันทีหลัง login ครั้งแรกแล้วลบไฟล์ดังกล่าว หากฐานข้อมูลมีผู้ใช้อยู่แล้วระบบจะไม่สร้างหรือแก้บัญชีใด

ตั้ง `PCD_HTTP_USER`/`PCD_HTTP_PASSWORD`, `BASIC_AUTH_USER`/`BASIC_AUTH_PASSWORD` และ `MONGO_USER`/`MONGO_PASSWORD` เป็นคู่เสมอ ห้ามใส่ secret ในคำสั่งหรือ Git

เนื่องจาก dependency stack ยังเป็น legacy ห้าม expose API, WebSocket, MongoDB หรือ OCR ตรงสู่อินเทอร์เน็ต ใช้ restricted LAN หรือ private VPN และ firewall allowlist เท่านั้น

## 3. Backup and rollback evidence

ก่อน cutover ให้บันทึก release commit, เวลา, ผู้ปฏิบัติงาน และตำแหน่ง backup ที่ตรวจอ่านได้:

```powershell
git rev-parse HEAD
mongodump --host 127.0.0.1 --port 27017 --db 3d --archive=<approved-backup-path> --gzip
```

Rollback artifact ต้องประกอบด้วย source tag เดิม, API `dist`, Web `.next`, PM2 config และ `.env` ที่เก็บใน secret storage ห้ามเก็บ secret backup ใน repository

## 4. Automated release gate

จาก clean checkout และ production environment:

```powershell
npm.cmd run release:verify
```

คำสั่งจะหยุดทันทีเมื่อ Git dirty, runtime ไม่ใช่ Node 24, secret ที่กำหนดเองอ่อน, dev seed เปิด, origin ที่กำหนดเองผิดรูปแบบ หรือ network scope ไม่ใช่ LAN/VPN

## 5. Controlled start

เลือกช่วงที่ไม่มีรถกำลังประมวลผล แล้วเริ่มด้วย:

```powershell
npm.cmd run prod
pm2 status
```

ใช้ `npm.cmd run prod` เป็นคำสั่ง start ที่รองรับเพียงทางเดียว หลังยืนยัน process และ smoke test แล้วจึง `pm2 save`

## 6. Post-deploy smoke

กำหนดบัญชี smoke ผ่าน environment ของ shell โดยไม่บันทึกลง Git:

```powershell
$env:SMOKE_USERNAME='<operator>'
$env:SMOKE_PASSWORD='<password>'
npm.cmd run smoke:production
```

ต้องผ่าน API, Web, login, MongoDB, Sensor, OCR, station configuration และ operations endpoint

## 7. Live transaction gate

เก็บอย่างน้อย 100–200 intended transactions หรือ 30–60 นาที แล้วตรวจ:

- completed transactions เท่ากับ MongoDB inserts
- duplicate documents เท่ากับ 0
- exact PCD เท่ากับ 100% และ mismatch/missing เท่ากับ 0
- LPR/Overview/PCD อยู่กับ transaction และ lane ที่ถูกต้อง
- pending/failed processing ไม่มีงานค้างโดยไม่ทราบสาเหตุ
- Socket.IO ส่ง `data`, `graph`, `station`, `summary-type`
- บันทึก median/p95 ของ completed, OCR, MongoDB, PCD HTTP และ PCD backfill

ตัวอย่างเก็บหลักฐาน:

```powershell
npm.cmd --prefix api run logs:analyze -- --since <cutover-ISO-time> --output docs/runtime-analysis/<release>-runtime.json
npm.cmd --prefix api run data:analyze -- --since <cutover-ISO-time> --output docs/runtime-analysis/<release>-data.json
```

## 8. Rollback triggers

Rollback ทันทีเมื่อพบ transaction หาย/ซ้ำ, PCD identity mismatch, Sensor reconnect ไม่ได้, MongoDB inserts ไม่ตรง completed, ภาพผิดคัน/เลน, API/Web ล่มต่อเนื่อง หรือ error rate เพิ่มผิดปกติ

หลัง rollback ห้ามลบหรือรวมข้อมูลที่เกิดระหว่าง cutover อัตโนมัติ ให้เก็บหลักฐานและตรวจทีละรายการ
