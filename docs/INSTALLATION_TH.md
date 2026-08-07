# คู่มือติดตั้ง API และ Web บน Windows

คู่มือนี้อ้างอิงจากโค้ดและ `pm2.yaml` ปัจจุบันของโปรเจกต์นี้ ใช้สำหรับการติดตั้ง
เครื่องใหม่แบบ Production โดยไม่เปลี่ยน Sensor TCP/XML, Socket.IO, PCD หรือ WIM contract

## สิ่งที่ระบบปัจจุบันใช้งาน

| ส่วนประกอบ | ค่า |
| --- | --- |
| Backend API | Node/Express, port `3210`, PM2 process `3d-api` |
| Web | Next.js, port `3220`, PM2 process `3d-web` |
| MongoDB | ค่าเริ่มต้น `127.0.0.1:27017/3d` |
| OCR/LPR | บริการภายนอกที่ `http://localhost:5000/plateDetect` |
| PCD | ดึงจาก Sensor ผ่าน HTTP ตามค่า `pcdServer` ของแต่ละเลน |
| Sensor | TCP/XML ตาม `sensorServer` และ `sensorPort` ในฐานข้อมูล |
| WIM/Central | URL ประเภท `central` ใน collection `setting_third_parties` |

`pm2.yaml` ปัจจุบันเริ่มเฉพาะ `3d-api` และ `3d-web` เท่านั้น OCR/LPR ต้องติดตั้ง
และดูแลแยกต่างหาก ไม่ได้ถูกเริ่มโดยไฟล์นี้

## ก่อนเริ่ม

ติดตั้งหรือตรวจสอบสิ่งต่อไปนี้:

1. Windows และ PowerShell
2. Node.js `24.x` (`>=24 <25`)
3. Git (ถ้าดึงโค้ดด้วย Git)
4. MongoDB ที่ API เชื่อมต่อได้
5. PM2
6. OCR/LPR service ที่ตอบ `localhost:5000/plateDetect`
7. การเชื่อมต่อไปยัง Sensor, กล้อง LPR, Sensor PCD และ WIM/Central

ตรวจ runtime:

```powershell
node --version
npm.cmd --version
```

`node --version` ต้องเป็น `v24.x` ห้ามใช้ Dockerfile ปัจจุบันเป็น Production target
เพราะ Dockerfile ยังระบุ `node:10` ซึ่งไม่ตรงกับ runtime ที่โค้ดกำหนด

## 1. เตรียมโค้ด

```powershell
git clone https://github.com/pagani2539-gif/3D-Server-V2.git C:\\3D-Server-V2
Set-Location C:\\3D-Server-V2
```

ถ้าโฟลเดอร์มีอยู่แล้ว ให้ตรวจ `git status` และสำรองการแก้ไขก่อนดึงโค้ดใหม่

```powershell
Set-Location C:\\3D-Server-V2
git status --short
git pull origin main
```

## 2. ติดตั้ง dependencies จาก lockfile

```powershell
npm.cmd --prefix api ci
npm.cmd --prefix web ci
```

ห้ามใช้ `npm install` เพื่ออัปเกรด dependency ระหว่างการติดตั้ง Production

## 3. ตั้งค่า Environment

สร้าง `.env` ที่โฟลเดอร์รากของโปรเจกต์จาก `.env.example` และใส่ค่าจริงที่ไม่ควร commit:

```powershell
Copy-Item .env.example .env
```

Production ต้องมีอย่างน้อย:

```text
NODE_ENV=production
JWT_SECRET=<long-random-secret>
```

ค่าอื่นที่ใช้ได้:

```text
MONGO_HOST=127.0.0.1
MONGO_PORT=27017
MONGO_DB=3d
BASIC_AUTH_USER=<ถ้าใช้ endpoint ที่ป้องกันด้วย Basic Auth>
BASIC_AUTH_PASSWORD=<ถ้าใช้ endpoint ที่ป้องกันด้วย Basic Auth>
PCD_HTTP_USER=<ถ้า Sensor PCD ต้อง login>
PCD_HTTP_PASSWORD=<ถ้า Sensor PCD ต้อง login>
PCD_HTTP_TIMEOUT_MS=10000
```

PM2 กำหนด MongoDB เป็น `127.0.0.1:27017/3d` ใน `pm2.yaml` อยู่แล้ว หากใช้ค่าที่ต่างจากนี้
ต้องแก้ PM2 environment ให้ตรงกันก่อน start

โค้ดปัจจุบันต่อ MongoDB ด้วย host/port/database เท่านั้น ยังไม่มีตัวแปร
`MONGO_USER` หรือ `MONGO_PASSWORD` ใน connection string หาก MongoDB เปิด authentication
ต้องมีการเปลี่ยนโค้ดและทดสอบแยกก่อนใช้งาน

ห้ามตั้ง `DEV_SEED_ADMIN=true` หรือใช้ `admin/1234` ใน Production

## 4. ตรวจ MongoDB

```powershell
mongosh --host 127.0.0.1 --port 27017
```

```javascript
use 3d
db.runCommand({ ping: 1 })
```

ต้องได้ `ok: 1` และต้องตรวจว่าฐานข้อมูลที่ใช้เป็นของสถานีนี้จริงก่อนเริ่มรับรถ

## 5. Build API และ Web

```powershell
npm.cmd --prefix api run typecheck
npm.cmd --prefix api run build
npm.cmd --prefix web run build
```

ตรวจผลลัพธ์:

```powershell
Test-Path .\\api\\dist\\server.js
Test-Path .\\web\\.next
```

ทั้งสองคำสั่งต้องได้ `True`

## 6. ตั้งค่า Sensor, กล้อง, PCD และ WIM

หลัง API เชื่อม MongoDB ได้ ให้ตั้งค่าผ่านหน้า Settings หรือ endpoint ที่ได้รับอนุญาต
สำหรับแต่ละเลนให้ครบ:

- `sensorServer` และ `sensorPort`: TCP/XML ของ 3D Sensor
- `cameraServer`: URL ภาพ LPR
- `overviewEnabled`, `overviewCameraServer`, `overviewSnapshotDelayMs`: ถ้าใช้ภาพ Overview
- `pcdServer`: HTTP endpoint ของ Sensor สำหรับค้นหา/ดาวน์โหลด PCD
- `class_id`, `detailed_class_code`, `expected_direction`: กฎคัดกรองของเลน

PCD active path ใช้ HTTP และตรวจ `trs_id` ให้ตรงกับ `transit_end.id` ไม่ต้องติดตั้ง
FTP/FileZilla เพื่อให้ API เปิดใช้งาน PCD HTTP ได้

ตั้งค่าข้อมูลสถานีและ WIM/Central ให้เป็นค่าจริง ห้ามใช้ค่าเริ่มต้นลักษณะ
`http://domain:port/central` หากมี record ประเภท `central` มากกว่าหนึ่งรายการ โค้ดจะส่ง
POST ไปทุกปลายทาง ดังนั้นโดยปกติควรมีปลายทางจริงเพียงรายการเดียว เว้นแต่มีการอนุมัติ
การส่งหลายปลายทางโดยเฉพาะ

## 7. ติดตั้งและเริ่ม PM2

```powershell
npm.cmd install --global pm2
pm2 start pm2.yaml --env production
pm2 list
pm2 save
```

ต้องเห็น:

```text
3d-api   online
3d-web   online
```

`lpr-service` หรือ OCR service ไม่ได้อยู่ใน `pm2.yaml` ต้องตรวจ process/service ของผู้ให้บริการ
แยกต่างหาก และต้องตอบสนองที่ port `5000`

ถ้าใช้ PM2 Windows startup ให้ติดตั้งและตั้งค่า startup ตามนโยบายของเครื่อง แล้ว reboot
ทดสอบอีกครั้งว่า process ทั้งสองกลับมา online ได้

## 8. ตรวจสอบหลังติดตั้ง

ตรวจ API และ Web:

```powershell
Invoke-WebRequest http://127.0.0.1:3210/
Invoke-WebRequest http://127.0.0.1:3220/
Test-NetConnection 127.0.0.1 -Port 5000
Test-NetConnection 127.0.0.1 -Port 27017
```

`GET /` เป็นเพียง smoke check ไม่ได้ยืนยัน MongoDB, OCR, Sensor หรือ WIM ทั้งหมด
หลัง login ให้เรียก `GET /system/health` และตรวจสถานะ database, OCR, PCD, LPR และ WIM

ทดสอบรถจริงอย่างน้อยหนึ่งรายการต่อเลน และตรวจ log ตามลำดับ:

1. `[deployment-preflight]` แสดง local PCD storage writable
2. เชื่อมต่อ Sensor สำเร็จ
3. `pcd_http_fetch` เป็น `exact-match`
4. `pcd_backfill_completed` เกิดหลังได้ PCD ที่ตรงรายการ
5. OCR อ่านหรือรายงาน failure ตามจริง
6. Transaction ถูกบันทึกและ Web ได้รับ Socket.IO update
7. WIM ส่งเฉพาะข้อมูลที่ PCD/LPR/OCR ครบ และไม่ส่งซ้ำ

ดู log:

```powershell
pm2 logs 3d-api
pm2 logs 3d-web
pm2 status
```

## 9. การ deploy เวอร์ชันใหม่

ก่อน deploy ให้ตรวจว่าไม่มีรถกำลังประมวลผลหรือกำลังส่ง WIM และสำรอง `.env`:

```powershell
Set-Location C:\\3D-Server-V2
git status --short
Copy-Item .env .env.backup
git pull origin main
npm.cmd --prefix api ci
npm.cmd --prefix web ci
npm.cmd --prefix api run typecheck
npm.cmd --prefix api run build
npm.cmd --prefix web run build
pm2 restart 3d-api
pm2 restart 3d-web
pm2 save
```

หลัง restart ให้ทำ smoke test และ live transaction check ซ้ำก่อนส่งมอบเครื่อง

## Troubleshooting เบื้องต้น

### API ไม่เริ่ม

```powershell
pm2 logs 3d-api
Test-NetConnection 127.0.0.1 -Port 3210
```

ถ้าพบ `[secret-config] Missing` ให้ตรวจ `JWT_SECRET` ใน Production `.env`
ถ้า MongoDB เชื่อมไม่ได้ ให้ตรวจ host/port/database และการที่ code ปัจจุบันไม่รองรับ
username/password ของ MongoDB

### PCD ไม่มา

ตรวจ `pcdServer`, network ไปยัง Sensor, credential `PCD_HTTP_*` และ log
`pcd_http_fetch` โดยเฉพาะ `state` และ `returnedTransitId`

### OCR ไม่ทำงาน

ตรวจว่าบริการภายนอกตอบที่ `http://localhost:5000/plateDetect` และ port `5000` เปิดอยู่

### WIM ไม่ได้รับข้อมูล

ตรวจ record ประเภท `central` ใน `setting_third_parties`, URL จริง, log `[wim-delivery]`
และยืนยันว่า Transaction มี PCD, LPR และ OCR ครบก่อนส่ง
