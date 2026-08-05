# คู่มือติดตั้งระบบ 3D Vehicle Service

เอกสารนี้ใช้สำหรับติดตั้งระบบบนเครื่อง Windows ใหม่ โดยระบบปัจจุบันประกอบด้วย
Backend API, Web Dashboard, MongoDB, Sensor/FTP, OCR/LPR และ WIM/Central

## 1. โครงสร้างระบบ

| ส่วน | Port/Process | หน้าที่ |
| --- | --- | --- |
| Backend API | `3210` / `3d-api` | Sensor, FTP, MongoDB, Socket.IO, OCR และ WIM |
| Web Dashboard | `3220` / `3d-web` | หน้าเว็บ Next.js |
| LPR/OCR | process เดิม `lpr-service` | อ่านป้ายทะเบียน |
| MongoDB | `27017` | เก็บ transaction และข้อมูลระบบ |

ระบบนี้ต้องใช้ Node.js `24.x` เท่านั้น

## 2. สิ่งที่ต้องเตรียม

ติดตั้งสิ่งต่อไปนี้บนเครื่องใหม่:

- Node.js `24.x`
- npm ที่มากับ Node.js
- MongoDB และ `mongosh`
- PM2
- LPR/OCR service ตามระบบเดิม
- Git ถ้าจะติดตั้งจาก GitHub

ตรวจสอบ Node.js:

```powershell
node --version
npm.cmd --version
```

ผลของ `node --version` ต้องเป็น `v24.x`

## 3. ดาวน์โหลด source code

หลังจาก Login GitHub แล้ว:

```powershell
git clone https://github.com/pagani2539-gif/3D-Server-V2.git
Set-Location 3D-Server-V2
```

ถ้าใช้ SSH:

```powershell
git clone git@github.com:pagani2539-gif/3D-Server-V2.git
Set-Location 3D-Server-V2
```

ห้ามใส่ Personal Access Token ลงใน URL ที่จะบันทึกไว้ใน Git config

## 4. ติดตั้ง dependencies

ให้รันจากโฟลเดอร์รากของ repository:

```powershell
npm.cmd --prefix api ci
npm.cmd --prefix web ci
```

ไม่ต้องรัน `npm install` ที่ root เพราะ dependencies แยกอยู่ใน `api/` และ `web/`

## 5. ตั้งค่า MongoDB

### 5.1 กรณี MongoDB อยู่เครื่องเดียวกัน

ค่า default ของระบบคือ:

```text
Host: localhost
Port: 27017
Database: 3d
```

ทดสอบการเชื่อมต่อ:

```powershell
mongosh --host 127.0.0.1 --port 27017
```

ใน `mongosh`:

```javascript
use 3d
db.runCommand({ ping: 1 })
```

ระบบจะสร้าง collection ตามการใช้งานเมื่อมี transaction เข้ามา

### 5.2 กรณี MongoDB อยู่เครื่องอื่น

แก้ค่าที่ไฟล์:

`api/src/constant/environment.ts`

ค่าที่ต้องตรงกับ MongoDB:

```typescript
MONGO_HOST: '10.0.0.10',
MONGO_PORT: '27017',
MONGO_DB: '3d',
```

ต้องเปิด firewall ให้เครื่อง API ติดต่อ MongoDB ได้ และไม่ควรเปิด MongoDB
ออก Internet โดยตรง

### 5.3 ข้อควรระวังเรื่อง username/password

โค้ดปัจจุบันสร้าง connection เป็น:

`mongodb://HOST:PORT/3d`

ดังนั้น `MONGO_USER` และ `MONGO_PASSWORD` ใน source ยังไม่ได้ถูกนำไปใช้กับ
connection string และ root `.env` ยังไม่ได้เป็นวิธีตั้งค่า MongoDB ของ API

สำหรับ Production ที่เปิด MongoDB authentication ต้องปรับระบบให้ใช้
`MONGO_URI` จาก environment ก่อน เช่น:

`mongodb://3dapp:รหัสผ่าน@10.0.0.10:27017/3d?authSource=admin`

ห้ามใช้ `root/example`, password ที่อยู่ใน source หรือ commit credential จริง
ขึ้น GitHub

### 5.4 Restore ข้อมูลเดิม

ถ้ามี backup ให้สำรองและตรวจไฟล์ก่อน จากนั้นใช้คำสั่งลักษณะนี้:

```powershell
mongorestore --host 127.0.0.1:27017 --db 3d .\backup\3d
```

ถ้าเป็น Production ควรทำ backup ก่อน restore ทุกครั้ง:

```powershell
mongodump --host 127.0.0.1:27017 --db 3d --out .\backup\before-install
```

## 6. ตั้งค่า Web

กรณีติดตั้ง Web และ API บนเครื่องเดียวกัน ไม่ต้องสร้างไฟล์ตั้งค่า Web
ระบบจะใช้ API แบบ same-origin ที่ path `/backend` ให้อัตโนมัติ

ถ้า Web และ API อยู่คนละเครื่อง หรือใช้ URL พิเศษ ให้สร้างไฟล์:

`web/.env.local`

แล้วกำหนด:

```env
NEXT_PUBLIC_API_URL=https://api.example.com
```

หลังแก้ไฟล์ต้อง build Web ใหม่ทุกครั้ง:

```powershell
npm.cmd --prefix web run build
```

ไฟล์ `.env.local` ต้องไม่ commit ขึ้น GitHub

การ Login ใช้ username/password ของ user ใน MongoDB โดยไม่ต้องตั้ง
Basic Auth บนหน้าเว็บ ส่วน endpoint สร้าง user และ reset password ยังต้องใช้
Basic Auth ของระบบ

## 7. ตั้งค่า Sensor, FTP, OCR และ WIM

ก่อน build ให้ตรวจค่าจริงใน:

```text
api/src/config/sensor-3d.ts
api/src/constant/environment.ts
api/src/ftp/server.ts
```

ต้องตรวจให้ตรงกับหน้างาน:

- IP และ port ของ Sensor แต่ละ lane
- FTP port, user, password และ path
- URL ของกล้อง/LPR/OCR
- MongoDB host และ database
- WIM/Central URL และ credential
- station ID, station IP และ lane

ห้ามเปลี่ยนชื่อ Socket.IO event, route เดิม หรือ field ใน WIM payload

## 8. Build และตรวจสอบก่อนเปิดใช้งาน

```powershell
npm.cmd --prefix api run typecheck
npm.cmd --prefix api run build
npm.cmd --prefix web test -- --runInBand
npm.cmd --prefix web run build
```

Compatibility check:

```powershell
npm.cmd --prefix api run test:compatibility
```

ตรวจว่า API และ Web ตอบ:

```powershell
Invoke-WebRequest http://127.0.0.1:3210/
Invoke-WebRequest http://127.0.0.1:3220/
```

## 9. เปิดระบบด้วย PM2

รันจากโฟลเดอร์ราก:

```powershell
npx.cmd pm2 start pm2.yaml --env production
npx.cmd pm2 list
npx.cmd pm2 save
```

ต้องเห็นอย่างน้อย:

```text
3d-api   online
3d-web   online
Lpr      online
```

ดู log:

```powershell
npx.cmd pm2 logs 3d-api
npx.cmd pm2 logs 3d-web
```

หลัง reboot ให้ตรวจอีกครั้ง:

```powershell
npx.cmd pm2 list
```

## 10. Smoke test หลังติดตั้ง

ทำตามลำดับนี้:

1. เปิดหน้าเว็บที่ `http://SERVER-IP:3220`
2. Login ด้วย user ที่ได้รับอนุญาต
3. ตรวจ Dashboard และรายการ transaction
4. ทดสอบ Sensor ส่ง XML
5. ตรวจว่า FTP รับ PCD ได้
6. ตรวจ LPR/OCR ได้รูปและเลขทะเบียน
7. ตรวจ MongoDB มี transaction ใหม่ 1 รายการ
8. ตรวจ Socket.IO มีข้อมูลแสดงบนเว็บ
9. ตรวจ WIM ได้ข้อมูลครบและส่งเพียงครั้งเดียว
10. ทดสอบกรณี PCD ช้า, ไฟล์ไม่ครบ และ OCR อ่านไม่ได้

ห้ามถือว่าระบบพร้อม Production จากผล build อย่างเดียว ต้องทดสอบ flow
Sensor → FTP/PCD → LPR/OCR → MongoDB → Socket.IO → WIM ให้ครบ

## 11. Troubleshooting เบื้องต้น

### API ต่อ MongoDB ไม่ได้

ตรวจ:

```powershell
Test-NetConnection 127.0.0.1 -Port 27017
npx.cmd pm2 logs 3d-api
```

ตรวจ host, port, database, firewall และสิทธิ์ user MongoDB

### Web เปิดไม่ได้

ตรวจ:

```powershell
npx.cmd pm2 logs 3d-web
Test-NetConnection 127.0.0.1 -Port 3220
```

และรันใหม่:

```powershell
npm.cmd --prefix web run build
npx.cmd pm2 restart 3d-web
```

### API แก้ config แล้วไม่เปลี่ยน

ต้อง build และ restart API:

```powershell
npm.cmd --prefix api run build
npx.cmd pm2 restart 3d-api
```

## 12. สิ่งที่ไม่ควรทำ

- ไม่ใช้ Node.js 10
- ไม่ใช้ Dockerfile ปัจจุบันโดยไม่ปรับให้เป็น Node.js 24
- ไม่รัน `git add -A` โดยไม่ตรวจไฟล์
- ไม่ commit `.env`, รูป LPR, PCD, logs หรือ backup
- ไม่เปิด MongoDB รับ connection จาก Internet โดยตรง
- ไม่ restart production ระหว่างมี transaction กำลังทำงานโดยไม่วางแผน
- ไม่เปลี่ยน WIM payload, route, Socket.IO event หรือ FTP contract โดยไม่มี approval
