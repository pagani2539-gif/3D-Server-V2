# Reporting Baseline

บันทึกผลตรวจสอบก่อนเปิดใช้ Reporting Summary/Search ชุดใหม่

## Environment

| รายการ | ผลลัพธ์ |
| --- | --- |
| Node.js | `v24.18.0` |
| Client test suites | 7 ผ่าน |
| Client tests | 19 ผ่าน |
| TypeScript compile | ผ่านด้วย `npx tsc --noEmit` |
| Next.js production build | ผ่านด้วย `npm run build` |

## Scope ที่ตรวจแล้ว

- เพิ่ม Data Contract สำหรับรายงานธุรกรรมรถ 3D และสรุปคุณภาพ LPR
- รวมสูตรการจำแนก LPR ไว้ใน `web/lib/reportMetrics.js`
- คง `classifyLprTransaction` เดิมไว้เป็น compatibility wrapper
- เพิ่ม `POST /report-3d/summary`
- เพิ่ม `POST /report-3d/transactions/search`
- เชื่อม Summary API เข้ากับ KPI, Lane และ Hourly ของหน้าสรุป LPR
- คง `POST /report-3d/transaction` และ response shape เดิมไว้

## Runtime note

Port 3210 ตอบ `404` เมื่อเรียก `/report-3d/summary` จาก Process ที่กำลังรันอยู่
เพราะ Process ปัจจุบันยังเป็น Build เก่าก่อนเพิ่ม route ใหม่ การตรวจนี้ไม่ได้
ทำการ restart service และยังไม่ถือเป็นการทดสอบ Query กับ MongoDB จริง

## สิ่งที่ยังต้องวัดกับ Runtime จริง

- median/p95 เวลาเรียก Summary API
- median/p95 เวลาเรียก Search API
- จำนวนเอกสารที่ MongoDB scan เทียบกับจำนวนผลลัพธ์
- ผล `explain()` ของ query ช่วงเวลา, Lane และสถานะ
- ความตรงกันระหว่าง Summary API กับ Legacy Transaction count
- ผลกรณีข้อมูล Legacy ที่มี `stamp` แต่ไม่มี `timestamp`

ยังไม่ถือว่าการปรับประสิทธิภาพสำเร็จจนกว่าจะวัดรายการข้างต้นกับ MongoDB และ
ข้อมูลที่ใกล้เคียง Production ได้
