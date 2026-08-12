# คู่มือ Deploy แบบรันทีละชุดบน Windows

เอกสารนี้ใช้สำหรับผู้ดูแลระบบที่ต้องการเห็นผลของแต่ละขั้นตอน แก้ปัญหาตัวติดตั้ง หรือยืนยัน release ทีละจุด คำสั่งเรียงตามการทำงานของ `ติดตั้งระบบ.bat` และ `scripts/install-station.ps1` ให้รันจาก PowerShell ในโฟลเดอร์หลักของ repository เท่านั้น

สำหรับการติดตั้งหน้างานตามปกติยังแนะนำให้ใช้ `ติดตั้งระบบ.bat` เพราะตัวติดตั้งรวมการตรวจและหยุดเมื่อเกิดข้อผิดพลาดให้อัตโนมัติ ห้ามข้ามขั้นตอนในคู่มือนี้เมื่อเลือกติดตั้งแบบ manual

## กติกาก่อนเริ่ม

- ใช้ Windows, Node.js `>=24 <25` และ MongoDB ที่ `127.0.0.1:27017`
- ใช้ release/branch ที่อนุมัติและ Git working tree ต้องสะอาด
- เครื่องที่มีข้อมูลจริงต้องสำรอง MongoDB ก่อนอัปเดต
- ตรวจว่าไม่มีรถกำลังประมวลผลก่อนหยุด API/Web
- รันทีละ code block และตรวจผลก่อนรัน block ถัดไป
- ถ้าคำสั่งคืน exit code ไม่ใช่ `0` หรือผลไม่ตรงกับที่ระบุ ให้หยุดตรงขั้นนั้น
- ห้ามใส่รหัสจริงใน command line, Git, เอกสาร, log หรือ chat
- ห้ามลบ MongoDB, `.env`, `.runtime`, ภาพ, PCD หรือข้อมูลรถระหว่าง Deploy

## 1. เข้าโฟลเดอร์ repository

แทนที่ path ตัวอย่างด้วยตำแหน่ง repository จริง:

```powershell
Set-Location 'C:\3D-Server-V2'
$repositoryRoot = (Get-Location).Path

if (-not (Test-Path -LiteralPath '.\pm2.yaml')) {
    throw 'ไม่ได้อยู่ในโฟลเดอร์หลักของ repository'
}
```

ผลที่ต้องได้: ไม่มี Error และ `$repositoryRoot` ชี้ไปยังโฟลเดอร์ที่มี `pm2.yaml`, `api` และ `web`

## 2. ตรวจ Node.js 24

```powershell
$nodeVersion = (& node.exe --version).Trim()
if ($LASTEXITCODE -ne 0) { throw 'เรียก Node.js ไม่สำเร็จ' }
if ($nodeVersion -notmatch '^v24\.') {
    throw "ระบบต้องใช้ Node.js 24 แต่พบ $nodeVersion"
}
$nodeVersion
```

ผลที่ต้องได้: แสดง `v24.x.x` เช่น `v24.19.0`

## 3. ตรวจ MongoDB

```powershell
$mongoReady = Test-NetConnection `
    -ComputerName '127.0.0.1' `
    -Port 27017 `
    -InformationLevel Quiet `
    -WarningAction SilentlyContinue

if (-not $mongoReady) {
    throw 'ไม่พบ MongoDB ที่ 127.0.0.1:27017'
}
'MongoDB: พร้อมใช้งาน'
```

ผลที่ต้องได้: `MongoDB: พร้อมใช้งาน`

ขั้นตอนนี้ตรวจเพียงว่า port เปิดอยู่ การตรวจการเชื่อมต่อของ API จะทำอีกครั้งหลังเปิดระบบ

## 4. ตรวจ release และ Git working tree

```powershell
git.exe rev-parse --short HEAD
if ($LASTEXITCODE -ne 0) { throw 'อ่าน Git commit ไม่สำเร็จ' }

$gitStatus = & git.exe status --porcelain
if ($LASTEXITCODE -ne 0) { throw 'ตรวจ Git working tree ไม่สำเร็จ' }
if ($gitStatus) {
    $gitStatus
    throw 'Git working tree must be clean before production deployment'
}
'Git working tree: clean'
```

ผลที่ต้องได้: แสดง commit และ `Git working tree: clean`

หากพบ `M`, `A`, `D` หรือ `??` ให้หยุดและตรวจไฟล์ ห้ามใช้คำสั่งล้างการแก้ไขโดยไม่ยืนยันว่าไฟล์เหล่านั้นไม่จำเป็น ต้อง commit การแก้ที่อนุมัติก่อน แล้ว Deploy จาก clean checkout

## 5. สำรองฐานข้อมูลเมื่อเป็นการอัปเดต

เครื่องใหม่ที่ฐานข้อมูลยังว่างข้ามขั้นนี้ได้ สำหรับเครื่องที่มีข้อมูลจริง ให้กำหนด path สำรองที่อยู่นอก repository:

```powershell
$backupPath = 'D:\3d-backups\3d-before-deploy.archive.gz'
mongodump.exe `
    --host 127.0.0.1 `
    --port 27017 `
    --db 3d `
    --archive="$backupPath" `
    --gzip
if ($LASTEXITCODE -ne 0) { throw 'สำรอง MongoDB ไม่สำเร็จ' }

Get-Item -LiteralPath $backupPath
```

ผลที่ต้องได้: `mongodump` สำเร็จและไฟล์ backup มีขนาดมากกว่า `0` bytes เก็บ commit, เวลา, ผู้ปฏิบัติงาน และตำแหน่ง backup ไว้ในบันทึก release

## 6. เตรียม `.env`

```powershell
$envPath = Join-Path $repositoryRoot '.env'
if (-not (Test-Path -LiteralPath $envPath)) {
    Copy-Item -LiteralPath '.\.env.example' -Destination $envPath
    'สร้าง .env จาก .env.example แล้ว'
} else {
    'ใช้ .env เดิม'
}

$envLines = @(Get-Content -LiteralPath $envPath -Encoding UTF8)
$cleanEnvLines = @($envLines | Where-Object {
    $_ -notmatch '^\s*(INITIAL_ADMIN_PASSWORD|ADMIN_RECOVERY_USERNAME|ADMIN_RECOVERY_PASSWORD)\s*='
})
if ($cleanEnvLines.Count -ne $envLines.Count) {
    Set-Content -LiteralPath $envPath -Value $cleanEnvLines -Encoding UTF8
    'ลบค่ารหัสแบบเก่าออกจาก .env แล้ว'
}
```

ผลที่ต้องได้: มีไฟล์ `.env` โดยไม่เพิ่มไฟล์นี้เข้า Git

ถ้า Sensor ต้องใช้รหัสดาวน์โหลด PCD ให้แก้เฉพาะ `PCD_HTTP_USER` และ `PCD_HTTP_PASSWORD` เป็นคู่ ถ้าไม่ใช้ให้เว้นว่างทั้งคู่ ห้ามใส่รหัสเข้าเว็บใน `.env`

## 7. หยุด API/Web เดิมเมื่อมี process อยู่

fresh install ที่ยังไม่มี PM2 process สามารถข้ามผล `doesn't exist` ได้ เพราะหมายถึงไม่มีบริการเดิมให้หยุด:

```powershell
$localPm2 = Join-Path $repositoryRoot 'api\node_modules\.bin\pm2.cmd'
$pm2ForStop = $null

if (Test-Path -LiteralPath $localPm2) {
    $pm2ForStop = $localPm2
} else {
    $globalPm2 = Get-Command pm2.cmd -ErrorAction SilentlyContinue
    if ($globalPm2) { $pm2ForStop = $globalPm2.Source }
}

if ($pm2ForStop) {
    foreach ($processName in @('3d-api', '3d-web')) {
        $previousPreference = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'SilentlyContinue'
            & $pm2ForStop describe $processName *> $null
            $processExists = $LASTEXITCODE -eq 0
        } finally {
            $ErrorActionPreference = $previousPreference
        }

        if ($processExists) {
            & $pm2ForStop stop $processName
            if ($LASTEXITCODE -ne 0) { throw "หยุด $processName ไม่สำเร็จ" }
        } else {
            "${processName}: ยังไม่มี process เดิม"
        }
    }
} else {
    'ยังไม่พบ PM2 เดิม ข้ามขั้นตอนหยุดบริการ'
}
```

ผลที่ต้องได้: process เดิมถูกหยุด หรือแจ้งว่าไม่มี process เดิมโดยไม่หยุดการ Deploy

## 8. ติดตั้ง API dependencies จาก lockfile

```powershell
npm.cmd --prefix api ci --loglevel=error --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'ติดตั้ง API dependencies ไม่สำเร็จ' }
```

ผลที่ต้องได้: คำสั่งจบด้วย exit code `0` และมี `api\node_modules` คำสั่งนี้ใช้ `api/package-lock.json` และรัน API `postinstall` ตามที่ล็อกไว้

ห้ามเปลี่ยนเป็น `npm install` และห้ามอัปเดต dependency ระหว่าง Deploy

## 9. ติดตั้ง Web dependencies จาก lockfile

```powershell
npm.cmd --prefix web ci --loglevel=error --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'ติดตั้ง Web dependencies ไม่สำเร็จ' }
```

ผลที่ต้องได้: คำสั่งจบด้วย exit code `0` และมี `web\node_modules`

## 10. Build API และ Web

```powershell
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build API/Web ไม่สำเร็จ' }
```

คำสั่งนี้รันตามลำดับ:

```text
npm --prefix api run build
npm --prefix web run build
```

ผลที่ต้องได้: API มี `api\dist\server.js`, Web มี `.next` และคำสั่งจบด้วย exit code `0`

## 11. ตรวจ production preflight

```powershell
npm.cmd run preflight:production
if ($LASTEXITCODE -ne 0) { throw 'Production preflight ไม่ผ่าน' }
```

ผลที่ต้องได้: JSON แสดง `"ready": true` พร้อม Node.js 24, release commit และ production configuration ที่ผ่านทั้งหมด

หากแสดง `Git working tree must be clean` ให้กลับไปขั้นที่ 4 ห้ามใช้ `--allow-dirty-worktree` ในการ Deploy production

## 12. เตรียมบัญชี `admin`

ขั้นนี้สร้างบัญชีเมื่อยังไม่มี หรือรีเซ็ตรหัสบัญชี `admin` เดิมและทำให้ session เดิมหมดอายุ โดยไม่ลบข้อมูลรถ ผู้ใช้รายอื่น หรือการตั้งค่าสถานี:

```powershell
node.exe .\api\scripts\admin-installation.js initialize-default admin
if ($LASTEXITCODE -ne 0) { throw 'เตรียมบัญชี admin ไม่สำเร็จ' }
```

ผลที่ต้องได้: JSON มี `"ok": true`

บัญชีหลังติดตั้งคือ `admin` และรหัสชั่วคราว `123456789` หน้าเว็บจะบังคับเปลี่ยนรหัสเมื่อ Login ครั้งแรก

## 13. เปิด API และ Web ผ่าน PM2

```powershell
$pm2Config = (Resolve-Path -LiteralPath '.\pm2.yaml').Path

npm.cmd --prefix api exec -- pm2 startOrReload $pm2Config --env production
if ($LASTEXITCODE -ne 0) { throw 'เปิด API/Web ผ่าน PM2 ไม่สำเร็จ' }

npm.cmd --prefix api exec -- pm2 save
if ($LASTEXITCODE -ne 0) { throw 'บันทึก PM2 process list ไม่สำเร็จ' }
```

ผลที่ต้องได้: `3d-api` และ `3d-web` อยู่สถานะ `online`

ตรวจรายการอีกครั้ง:

```powershell
npm.cmd --prefix api exec -- pm2 status
if ($LASTEXITCODE -ne 0) { throw 'อ่านสถานะ PM2 ไม่สำเร็จ' }
```

หาก process ไม่ online ให้ตรวจ log ก่อนทำขั้นต่อไป:

```powershell
npm.cmd --prefix api exec -- pm2 logs 3d-api --lines 100 --nostream
npm.cmd --prefix api exec -- pm2 logs 3d-web --lines 100 --nostream
```

## 14. ตรวจ API และหน้าเว็บ

```powershell
$apiResponse = Invoke-WebRequest `
    -Uri 'http://localhost:3210/' `
    -UseBasicParsing `
    -TimeoutSec 5
if ([int]$apiResponse.StatusCode -ne 200) { throw 'API ตอบกลับไม่สำเร็จ' }

$webResponse = Invoke-WebRequest `
    -Uri 'http://localhost:3220/' `
    -UseBasicParsing `
    -TimeoutSec 5
if ([int]$webResponse.StatusCode -ne 200) { throw 'Web ตอบกลับไม่สำเร็จ' }

"API: $($apiResponse.StatusCode)"
"Web: $($webResponse.StatusCode)"
```

ผลที่ต้องได้:

```text
API: 200
Web: 200
```

จากนั้นเปิดหน้า Login:

```powershell
Start-Process 'http://localhost:3220/'
```

## 15. ตรวจหลัง Login

1. Login ด้วย `admin / 123456789`
2. เปลี่ยนรหัสชั่วคราวทันที โดยใช้รหัสใหม่อย่างน้อย 8 ตัวอักษร
3. ตรวจหน้า System Health: MongoDB, PCD, LPR, OCR และ Socket.IO
4. ตรวจ Station configuration และอุปกรณ์ทุกเลน
5. ตรวจ Sensor TCP/XML, PCD identity, LPR/OCR/Overview และรายการรถจริง
6. ยืนยันว่าไม่มี outbound transaction ไป WIM/Central, Parking, Counter หรือระบบธุรกิจอื่น

รายการตรวจ production แบบเต็มอยู่ใน `PERFORMANCE_TEST_CHECKLIST.md` และ `PRODUCTION_RELEASE_RUNBOOK.md`

## เมื่อขั้นตอนไม่ผ่าน

- หยุดที่คำสั่งแรกที่ผิดพลาดและเก็บข้อความ Error เต็ม
- ตรวจ PM2 log, MongoDB service, `.env`, Node.js version และ Git status ตามขั้นที่เกี่ยวข้อง
- ห้ามข้าม preflight หรือเปิด process บางส่วนเพื่อให้ดูเหมือน Deploy สำเร็จ
- ห้าม restore database backup โดยไม่ได้รับอนุมัติ เพราะอาจเขียนทับข้อมูลรถหลังเวลาที่สำรอง
- หากเป็นการอัปเดต production และ API/Web ไม่กลับมา ให้ใช้ขั้นตอน rollback ใน `PRODUCTION_RELEASE_RUNBOOK.md`
