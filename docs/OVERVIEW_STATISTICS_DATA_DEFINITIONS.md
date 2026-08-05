# Overview Statistics Data Definitions

สถานะ: Phase 0 — data meaning and acceptance contract

เอกสารนี้กำหนดความหมายของข้อมูลบนหน้า `ภาพรวมข้อมูลสถิติวันนี้` ก่อนเริ่มแก้ API หรือ UI
เพื่อไม่ให้ตัวเลขเดียวกันถูกตีความต่างกันระหว่าง Overview, Reports และ Transactions

## Scope

- ใช้ timezone `Asia/Bangkok`
- ทุกตัวเลขต้องผูกกับช่วงเวลาที่ผู้ใช้เลือก ไม่ควรใช้คำว่า “วันนี้” เมื่อเลือกช่วงเวลาอื่น
- รายการที่ไม่มี `timestamp` ต้องไม่ถูกนับใน Overview รุ่นแรกจนกว่าจะกำหนด fallback `stamp` ร่วมกันทั้งระบบ
- การเลือก Lane เป็น filter เดียวกันทั้ง KPI, graph, vehicle class, lane table และ quality breakdown

## Metric definitions

| Metric | Definition | Display guidance |
| --- | --- | --- |
| Total records | จำนวน Transaction ที่อยู่ในช่วงเวลาและผ่าน filter | ใช้เป็น denominator หลัก |
| Transaction complete | มี PCD, LPR image และ OCR plate ครบ | ไม่เรียกว่า WIM sent หรือ system healthy |
| LPR read complete | มี LPR image, OCR plate และ province ครบ | แสดงทั้ง count และ rate |
| Needs review | ขาดอย่างน้อยหนึ่งอย่างจาก PCD, LPR, Overview, OCR หรือ province | เป็นจำนวน transaction แบบ distinct |
| Missing issue count | จำนวน transaction ที่ขาด field/evidence รายชนิด | รายการแต่ละชนิดอาจซ้ำกันได้ |
| Active lane | Lane ที่มี transaction ในช่วงเวลาที่เลือก | ไม่ใช่ Online/Offline telemetry |
| Configured lane | Lane ที่มีอยู่ใน SettingDevice | ใช้เทียบกับ Active lane ได้ |
| Recent traffic | จำนวน transaction ใน 60 นาทีก่อน `referenceTime` | เมื่อเลือกช่วงย้อนหลัง ให้ยึดปลายช่วงเวลาที่เลือก |
| Average speed | ค่าเฉลี่ยจาก transaction ที่มี speed เป็นตัวเลขไม่ติดลบ | ถ้าไม่มีข้อมูลให้แสดง `—` |
| Latest data | timestamp ล่าสุดของ transaction ที่นับได้ | แยกจากเวลาที่ browser refresh หน้า |

## Vehicle classification definitions

- `detailed`: ใช้ detailed class จาก XML/PCD และแสดงชื่อกับ code ที่ระบบรู้จัก
- `legacy`: ใช้ `typeCar`/`class_id` เดิมเมื่อไม่มี detailed metadata
- `unknown`: ไม่มีข้อมูลประเภทที่เชื่อถือได้ หรือ code ไม่อยู่ใน catalog
- ห้ามแปลง legacy เป็น detailed โดยการเดาจากชื่อเพียงอย่างเดียว
- กลุ่มหลักต้องรวมจำนวนรายละเอียดได้เท่ากับ total ของ vehicle class summary
- หน้า Overview แสดงกลุ่มหลักก่อน และให้เปิดดูรายละเอียดภายในได้

## Overview information hierarchy

1. Context: selected range, lane filter, data freshness, refresh action
2. KPI: total, recent traffic, active/configured lanes, transaction complete, LPR read, needs review
3. Traffic: hourly volume, peak hour, average speed, historical comparison
4. Vehicle classes: group count, percentage, detailed classes, legacy/unknown coverage
5. Lane performance: volume, recent volume, share, speed, LPR rate, completion, review count, latest data
6. Data quality: distinct review total and issue breakdown with drill-down action
7. Optional insights: only anomalies backed by an explicit baseline or configured threshold

## Prohibited claims in Overview

- ห้ามแสดง Online/Offline หากไม่มี telemetry โดยตรง
- ห้ามแสดงจำนวน WIM ส่งสำเร็จจากข้อมูลที่ไม่ได้เก็บ delivery result แบบ aggregate
- ห้ามรวม missing issue counts เป็นจำนวนรายการต้องตรวจสอบ เพราะ transaction เดียวอาจมีหลายปัญหา
- ห้ามใช้ `Class 7` เป็นชื่อหลักเมื่อมี detailed class หรือเมื่อเป็น legacy fallback ที่ควรระบุแหล่งข้อมูล
- ห้ามใช้ “complete” โดยไม่แสดงหรืออธิบายว่า complete ครบ field ใดบ้าง

## Acceptance invariants

- `total = sum(hourly.count)` เมื่อ hourly ครอบคลุม 24 ชั่วโมงของช่วงเดียวกัน
- `total = sum(lanes.count)` รวม lane `unknown` ด้วย
- `vehicleClassSummary.total = total` ของ query เดียวกัน
- ทุก rate อยู่ระหว่าง 0–100 และใช้ denominator เดียวกับ count ที่แสดง
- `needsReview` เป็น distinct transaction count
- การไม่มี historical baseline ต้องแสดง `—`/ไม่มี baseline ไม่ใช่ 0% ที่สื่อว่าข้อมูลลดลง
- ข้อมูลเก่าที่ไม่มี detailed metadata ต้องยังแสดงได้ในกลุ่ม `legacy` หรือ `unknown`

## Phase gate

Phase 1 จะเริ่มได้เมื่อทีมยอมรับคำจำกัดความด้านบน และ implementation จะเพิ่ม contract แบบ additive โดยไม่เปลี่ยน WIM payload, Sensor/FTP behavior, Socket.IO payload หรือ route เดิมที่มีผู้ใช้งานอยู่
