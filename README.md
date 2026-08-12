# 3D Server V2

ระบบตรวจวัดยานพาหนะ 3 มิติสำหรับใช้งานภายในสถานี ประกอบด้วย Sensor TCP/XML, authenticated PCD HTTP, LPR/OCR, Overview, MongoDB, API, Socket.IO และ Next.js Web

ระบบเป็น 3D-only และไม่ส่ง Transaction ไป WIM/Central, Parking, Counter หรือระบบธุรกิจอื่น

## Runtime

| Service | Port | Process |
| --- | ---: | --- |
| Backend API | 3210 | `3d-api` |
| Web | 3220 | `3d-web` |
| MongoDB ในเครื่อง Server | 27017 | Windows MongoDB service |
| OCR/LPR ภายนอก | 5000 โดยค่าเริ่มต้น | ไม่ได้เปิดโดย `pm2.yaml` |

Node.js ที่รองรับคือ `>=24 <25` ดูรายละเอียดที่ [`docs/NODE24_RUNTIME.md`](docs/NODE24_RUNTIME.md)

## ติดตั้งเครื่องหน้างาน

ดาวน์โหลดโครงการจาก GitHub ให้ Git working tree สะอาด เปิด MongoDB ในเครื่อง แล้วดับเบิลคลิกไฟล์เดียว:

```text
ติดตั้งระบบ.bat
```

ตัวติดตั้งจะสร้าง `.env` เมื่อจำเป็น, ติดตั้ง dependencies จาก lockfiles, build API/Web, สร้างหรือรีเซ็ตบัญชี `admin / 123456789`, เปิด PM2, ตรวจ Web และเปิดหน้า Login

หน้าเว็บบังคับเปลี่ยนรหัสผ่านอย่างน้อย 8 ตัวอักษรก่อนใช้งาน Dashboard/API อื่น ข้อมูลรถ ผู้ใช้รายอื่น และการตั้งค่าสถานีเดิมไม่ถูกลบ

อ่านขั้นตอนทั้งหมดที่ [`docs/INSTALLATION_TH.md`](docs/INSTALLATION_TH.md)

## ตรวจ Release

ใช้บนเครื่องพัฒนาหรือ CI ก่อนเผยแพร่:

```powershell
npm.cmd run release:verify
```

การติดตั้งจริงให้ใช้ `ติดตั้งระบบ.bat` เท่านั้น ขั้นตอน backup, smoke test และ rollback อยู่ที่ [`docs/PRODUCTION_RELEASE_RUNBOOK.md`](docs/PRODUCTION_RELEASE_RUNBOOK.md)

## เอกสาร

สารบัญเอกสารปัจจุบันอยู่ที่ [`docs/README.md`](docs/README.md)

ห้าม commit `.env`, `.runtime`, log, database dump, ภาพจริง, PCD จริง หรือ credentials เข้า GitHub
