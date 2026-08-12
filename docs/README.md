# Documentation map

เอกสารปัจจุบันของระบบแบ่งตามหน้าที่ดังนี้:

## สำหรับช่างและผู้ดูแลระบบ

- `INSTALLATION_TH.md` — วิธีติดตั้งทางเดียว, MongoDB ในเครื่อง และบัญชีเข้าเว็บครั้งแรก
- `MANUAL_DEPLOYMENT_COMMANDS_TH.md` — คำสั่ง Deploy ทีละชุดสำหรับตรวจสอบและแก้ปัญหา
- `PRODUCTION_RELEASE_RUNBOOK.md` — release gate, backup, ติดตั้ง, smoke test และ rollback
- `PCD_HTTP_INSTALLATION_CHECKLIST.md` — การเชื่อม Sensor PCD ผ่าน authenticated HTTP
- `NODE24_RUNTIME.md` — Node.js 24, PM2 และ legacy warning boundary

## สถาปัตยกรรมและข้อมูล

- `3D_ONLY_ARCHITECTURE.md` — ขอบเขต 3D-only และ runtime flow
- `REPORTING_DATA_CONTRACT.md` — นิยาม Overview, Transactions, Measurements และ report APIs
- `WIM_COMPATIBILITY_CONTRACT.md` — ขอบเขตห้ามส่งข้อมูลไป WIM/Central และระบบธุรกิจที่เลิกใช้แล้ว

## การพัฒนาและตรวจประสิทธิภาพ

- `3D_PERFORMANCE_OPTIMIZATION_PLAN.md` — ขั้นตอนและขอบเขตการปรับประสิทธิภาพ
- `PERFORMANCE_TEST_CHECKLIST.md` — compatibility, correctness และ performance release checks

เอกสารในโฟลเดอร์นี้อธิบายระบบปัจจุบัน ไม่เก็บ phase report, baseline report หรือ investigation log คู่มือคำสั่ง manual ต้องสะท้อนขั้นตอนเดียวกับตัวติดตั้งมาตรฐาน หากพฤติกรรม production เปลี่ยน ต้องแก้เอกสารหลักที่เกี่ยวข้องในงานเดียวกัน
