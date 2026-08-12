# Node.js 24 runtime

## Supported version

Repository นี้ตั้งใจใช้ Node.js ช่วงต่อไปนี้ทั้ง API และ Web:

```json
{
  "engines": {
    "node": ">=24 <25"
  }
}
```

ห้ามลดกลับเป็น Node.js 10/รุ่นเก่า หรือเปลี่ยน major version โดยไม่ทดสอบระบบ 3D ทั้งชุด

## Legacy dependency boundary

Backend ยังใช้ TypeScript และ dependencies รุ่นเดิม รวมถึง Mongoose/MongoDB driver และ native modules การกำหนด Node.js 24 ไม่ได้อนุญาตให้อัปเกรด dependencies โดยอัตโนมัติ งานอัปเกรดต้องแยก review และตรวจ compatibility

ต้องรักษา:

- Sensor TCP/XML protocol
- PCD HTTP authentication, exact identity validation, naming และ stored paths
- active HTTP routes และ consumed response shapes
- Socket.IO event names/payloads
- MongoDB transaction count/order
- LPR, OCR และ Overview correlation
- ขอบเขต 3D-only ที่ไม่มี WIM/Central, Parking หรือ Counter outbound delivery

## ตรวจ Runtime

```powershell
node --version
npm.cmd --version
```

`node --version` ต้องเป็น `v24.x`

สำหรับการตรวจบนเครื่องพัฒนาหรือ CI:

```powershell
npm.cmd --prefix api ci
npm.cmd --prefix web ci
npm.cmd run release:verify
```

เครื่องหน้างานไม่ต้องพิมพ์คำสั่งเหล่านี้ ให้ใช้ `ติดตั้งระบบ.bat`

## Known legacy warnings

Node.js 24 สามารถรายงาน Warning จาก dependencies ที่ล็อกไว้:

- circular dependency จาก MongoDB driver รุ่นเดิม
- `util.isArray` deprecation จาก Mongoose 5

ค่า `useFindAndModify: false` แก้ Mongoose `findOneAndUpdate/findOneAndDelete` deprecation ของ application connection แล้ว

Production PM2 ใช้ `--no-warnings` ร่วมกับ `api/scripts/runtime-warning-filter.js` ตัวกรองทิ้งเฉพาะข้อความที่ยืนยันจาก stack ข้างต้น แล้วพิมพ์ Unknown warnings เอง Error, exception, rejected startup และคำสั่งที่ล้มเหลวไม่ถูกซ่อน

การลบตัวกรองต้องทำพร้อมงานอัปเกรด Mongoose/MongoDB driver และ contract test แยกต่างหาก ห้ามแก้ dependency เพียงเพื่อทำให้หน้าจอไม่มี Warning

## Runtime layout

```text
3d-api      Node/Express API          port 3210
3d-web      Next.js application      port 3220
MongoDB     local database           port 27017
OCR/LPR     external service         http://localhost:5000/plateDetect
```

Nginx frontend เดิมบน port 3220 ถูกยกเลิก `pm2.yaml` เปิดเฉพาะ `3d-api` และ `3d-web`; OCR/LPR เป็นบริการภายนอก

ตัวติดตั้งรัน `pm2 save` ให้อัตโนมัติหลังตรวจ Web สำเร็จ

## Validation ที่ต้องบันทึก

- Node.js 24 patch version
- API tests/build
- Web tests/build
- production preflight
- API/Web startup และ MongoDB connection
- Sensor replay/live TCP/XML
- PCD exact identity และ stored paths
- Socket.IO event contract
- LPR/OCR/Overview success/failure
- exactly one MongoDB transaction per intended completed input
- ไม่มี retired outbound business-integration call

การ compile ผ่านอย่างเดียวไม่เพียงพอสำหรับยืนยันการทำงานของระบบ 3D
