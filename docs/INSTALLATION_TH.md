# คู่มือติดตั้ง API และ Web แบบทีละขั้นตอน

ใช้สำหรับติดตั้งระบบบน Windows เครื่องใหม่

## ก่อนเริ่ม ต้องมีอะไรบ้าง

ติดตั้งโปรแกรมเหล่านี้ก่อน:

1. Node.js `24.x`
2. Git
3. MongoDB
4. PM2

ตรวจสอบ Node.js:

```powershell
node --version
npm.cmd --version
```

ผลของ `node --version` ต้องขึ้นต้นด้วย `v24`

## Step 1: ดาวน์โหลดโค้ด

เปิด PowerShell แล้วรัน:

```powershell
git clone https://github.com/pagani2539-gif/3D-Server-V2.git
Set-Location 3D-Server-V2
```

ถ้ามีโฟลเดอร์อยู่แล้ว ให้เข้าโฟลเดอร์และดึงโค้ดล่าสุด:

```powershell
Set-Location C:\3D-Server-V2
git pull origin main
```

## Step 2: ติดตั้ง package ของ API

รันคำสั่งนี้จากโฟลเดอร์รากโปรเจกต์:

```powershell
npm.cmd --prefix api ci
```

รอจนคำสั่งจบโดยไม่มี error

## Step 3: ติดตั้ง package ของ Web

```powershell
npm.cmd --prefix web ci
```

## Step 4: ตั้งค่า MongoDB ให้ API

เปิดไฟล์:

```text
api/src/constant/environment.ts
```

ถ้า MongoDB อยู่เครื่องเดียวกัน ให้ใช้ค่าแบบนี้:

```typescript
MONGO_HOST: 'localhost',
MONGO_PORT: '27017',
MONGO_DB: '3d',
```

ทดสอบ MongoDB:

```powershell
mongosh --host 127.0.0.1 --port 27017
```

ถ้าเข้าได้ ให้พิมพ์:

```javascript
use 3d
db.runCommand({ ping: 1 })
```

ต้องได้ผลลัพธ์ว่า `ok: 1`

## Step 5: Build API และ Web

รันทีละคำสั่ง:

```powershell
npm.cmd --prefix api run typecheck
npm.cmd --prefix api run build
npm.cmd --prefix web run build
```

ตรวจว่า build สำเร็จ:

```powershell
Test-Path .\api\dist\server.js
Test-Path .\web\.next
```

ทั้งสองคำสั่งต้องได้ผลลัพธ์เป็น `True`

## Step 6: ติดตั้งและเปิด PM2

ติดตั้ง PM2 ครั้งแรกครั้งเดียว:

```powershell
npm.cmd install --global pm2
```

เปิดระบบจากโฟลเดอร์รากโปรเจกต์:

```powershell
pm2 start pm2.yaml --env production
pm2 save
pm2 list
```
ต้องเห็น:

```text
3d-api   online
3d-web   online
```

## Step 7: ทดสอบ API และ Web

ทดสอบ API:

```powershell
Invoke-WebRequest http://127.0.0.1:3210/
```

ทดสอบ Web:

```powershell
Invoke-WebRequest http://127.0.0.1:3220/
```

จากนั้นเปิด Browser ไปที่:

```text
http://localhost:3220
```

ถ้าเปิดจากเครื่องอื่นใน network ให้ใช้:

```text
http://<IP-ของเครื่องติดตั้ง>:3220
```

## Step 8: ดู log เมื่อมีปัญหา

ดู log API:

```powershell
pm2 logs 3d-api
```

ดู log Web:

```powershell
pm2 logs 3d-web
```

ดูสถานะทั้งหมด:

```powershell
pm2 status
```

## Step 9: เมื่อมีการแก้โค้ดใหม่

ทำตามลำดับนี้:

```powershell
Set-Location C:\3D-Server-V2
git pull origin main
npm.cmd --prefix api run build
npm.cmd --prefix web run build
pm2 restart 3d-api
pm2 restart 3d-web
```

## แก้ปัญหาเบื้องต้น

### API เปิดไม่ได้

```powershell
pm2 logs 3d-api
Test-NetConnection 127.0.0.1 -Port 3210
```

ตรวจ MongoDB และค่าใน `api/src/constant/environment.ts`

### Web เปิดไม่ได้

```powershell
pm2 logs 3d-web
Test-NetConnection 127.0.0.1 -Port 3220
```

ลอง build และ restart ใหม่:

```powershell
npm.cmd --prefix web run build
pm2 restart 3d-web
```

### เครื่องใหม่ไม่มี PCD

เป็นเรื่องปกติ เพราะ PCD เป็นไฟล์ที่เกิดจากการรับข้อมูลผ่าน FTP ไม่ได้มากับ
`git clone` ต้องตั้งค่า Sensor/FTP เพิ่มภายหลัง หรือ copy PCD จากเครื่องเดิม

## สรุปคำสั่งติดตั้งทั้งหมด

```powershell
git clone https://github.com/pagani2539-gif/3D-Server-V2.git
Set-Location 3D-Server-V2
npm.cmd --prefix api ci
npm.cmd --prefix web ci
npm.cmd --prefix api run build
npm.cmd --prefix web run build
npm.cmd install --global pm2
pm2 start pm2.yaml --env production
pm2 save
pm2 list
```
