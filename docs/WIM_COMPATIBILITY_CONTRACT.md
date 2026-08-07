# WIM Compatibility Contract

เอกสารนี้เป็น hard release gate สำหรับงานเพิ่มความเร็วของ 3D Service

## สิ่งที่ต้องคงเดิม

- Trigger: Transaction 3D ที่บันทึกสมบูรณ์แล้ว
- Function: `Sensor3DService.saveDatatoMainServer`
- HTTP method: `POST`
- Destination: URL ประเภท `central` จาก third-party settings
- ปกติหนึ่ง Transaction ส่ง WIM หนึ่งครั้งต่อปลายทางที่อนุมัติ
- โค้ดปัจจุบันวนส่งทุก record ที่มี `type: "central"`; Production ปกติควรมี
  ปลายทางจริงเพียงหนึ่งรายการ หากมีหลายรายการจะเกิดหนึ่ง POST ต่อปลายทางและต้อง
  ได้รับการอนุมัติเป็น configuration แยกต่างหาก
- ต้องมีข้อมูลที่จำเป็นครบก่อนส่ง

## Payload Contract

| Field | Source เดิม |
| --- | --- |
| `Id` | `id` |
| `pcdImg` | `pathPCDImage` |
| `lpr` | `pathImage` |
| `licensePlateNumber` | `license_plate` |
| `licensePlateProvince` | `province` |
| `lane` | `lane` |
| `vehicleType` | `typeCar` |
| `timeStamp` | `timestamp` เป็น Unix milliseconds |
| `width` | `width` |
| `height` | `hight` |
| `length` | `long` |
| `stationId` | `stationId` |
| `stationIp` | `stationIp` |

## ห้ามเปลี่ยนโดยไม่มีการอนุมัติแยก

- เพิ่ม ลบ เปลี่ยนชื่อ ซ้อน หรือเปลี่ยน type ของ field
- เปลี่ยนหน่วย timezone หรือการปัดตัวเลข
- เปลี่ยน HTTP method หรือ destination lookup
- ส่งก่อน PCD/LPR/OCR พร้อม
- ส่งซ้ำจาก retry, polling, change stream หรือ process restart
- เปลี่ยนลำดับ Transaction ที่มีผลต่อ WIM
- เปลี่ยน Sensor TCP/XML, stored PCD path หรือ PCD identity convention ในงาน performance

## Regression ที่ต้องทดสอบ

- รถปกติที่ OCR สำเร็จ
- รถที่อ่านทะเบียนไม่ได้
- PCD ขนาดใหญ่
- PCD HTTP ช้า, identity ไม่ตรง, ไฟล์ไม่ครบ หรือไฟล์หาย
- OCR ช้าหรือใช้งานไม่ได้
- WIM ช้าหรือใช้งานไม่ได้
- Service restart ระหว่างประมวลผล

แต่ละกรณีต้องเทียบ method, destination, field set, value/type, transaction ID, send count และ ordering ก่อน/หลัง

## Release Gate

ห้าม release เมื่อ WIM payload แตกต่างโดยไม่มีคำอธิบาย หรือมีโอกาสส่งข้อมูลไม่ครบ/ซ้ำ

