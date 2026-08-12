param(
    [switch]$LauncherTest,
    [switch]$AdminOnly
)

$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new()
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()

if ($LauncherTest) {
    Write-Output 'PowerShell launcher test: OK'
    exit 0
}

$RepositoryRoot = Split-Path -Parent $PSScriptRoot
$AdminScript = Join-Path $RepositoryRoot 'api\scripts\admin-installation.js'
$Pm2Config = Join-Path $RepositoryRoot 'pm2.yaml'
$WebUrl = 'http://localhost:3220'

function Write-Step([string]$Message) {
    Write-Host "`n==> $Message" -ForegroundColor Cyan
}

function Invoke-Checked([string]$FilePath, [string[]]$ArgumentList) {
    & $FilePath @ArgumentList
    if ($LASTEXITCODE -ne 0) {
        throw "คำสั่งไม่สำเร็จ: $FilePath $($ArgumentList -join ' ')"
    }
}

function Test-Pm2ProcessExists([string]$Pm2Path, [string]$ProcessName) {
    # A missing process is expected on a fresh installation. PM2 reports that
    # state on stderr, which becomes a terminating PowerShell error while the
    # installer uses ErrorActionPreference=Stop, so suppress it for this probe
    # and decide from PM2's exit code instead.
    $previousErrorActionPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'SilentlyContinue'
        & $Pm2Path describe $ProcessName *> $null
        $exitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }
    return $exitCode -eq 0
}

function Invoke-AdminTool(
    [string]$Mode,
    [string]$Username = 'admin',
    [AllowNull()][string]$Password = $null
) {
    $node = (Get-Command node.exe -ErrorAction Stop).Source
    $startInfo = [Diagnostics.ProcessStartInfo]::new()
    $startInfo.FileName = $node
    $startInfo.Arguments = "`"$AdminScript`" $Mode `"$Username`""
    $startInfo.WorkingDirectory = $RepositoryRoot
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    $startInfo.RedirectStandardInput = $true
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true

    $process = [Diagnostics.Process]::new()
    $process.StartInfo = $startInfo
    if (-not $process.Start()) { throw 'ไม่สามารถเปิดเครื่องมือจัดการบัญชีได้' }
    if ($null -ne $Password) { $process.StandardInput.Write($Password) }
    $process.StandardInput.Close()
    $output = $process.StandardOutput.ReadToEnd()
    $errorOutput = $process.StandardError.ReadToEnd()
    $process.WaitForExit()

    if ($process.ExitCode -ne 0) {
        $message = ($errorOutput | Out-String).Trim()
        if (-not $message) { $message = 'เครื่องมือจัดการบัญชีทำงานไม่สำเร็จ' }
        throw $message
    }
    try {
        return $output | ConvertFrom-Json
    } catch {
        throw "ผลลัพธ์จากเครื่องมือจัดการบัญชีไม่ถูกต้อง: $output"
    }
}

function Wait-ForWeb {
    for ($attempt = 1; $attempt -le 30; $attempt += 1) {
        try {
            $response = Invoke-WebRequest -Uri $WebUrl -UseBasicParsing -TimeoutSec 2
            if ([int]$response.StatusCode -eq 200) { return $true }
        } catch {
            Start-Sleep -Seconds 2
        }
    }
    return $false
}

try {
    Set-Location $RepositoryRoot

    Write-Step 'ตรวจเครื่องมือที่จำเป็น'
    $nodeVersion = (& node.exe --version).Trim()
    if ($nodeVersion -notmatch '^v24\.') {
        throw "ระบบต้องใช้ Node.js 24 แต่เครื่องนี้เป็น $nodeVersion"
    }
    $npm = (Get-Command npm.cmd -ErrorAction Stop).Source
    Write-Host "Node.js: $nodeVersion"

    Write-Step 'ตรวจ MongoDB ในเครื่องนี้'
    $mongoReady = Test-NetConnection -ComputerName '127.0.0.1' -Port 27017 -InformationLevel Quiet -WarningAction SilentlyContinue
    if (-not $mongoReady) {
        throw 'ไม่พบ MongoDB ที่ 127.0.0.1:27017 กรุณาเปิด MongoDB แล้วรันติดตั้งใหม่'
    }
    Write-Host 'MongoDB: พร้อมใช้งาน'

    $envPath = Join-Path $RepositoryRoot '.env'
    if (-not (Test-Path -LiteralPath $envPath)) {
        Copy-Item -LiteralPath (Join-Path $RepositoryRoot '.env.example') -Destination $envPath
        Write-Host 'สร้างไฟล์ตั้งค่าพื้นฐานให้แล้ว'
    }
    $envLines = @(Get-Content -LiteralPath $envPath -Encoding UTF8)
    $cleanEnvLines = @($envLines | Where-Object {
        $_ -notmatch '^\s*(INITIAL_ADMIN_PASSWORD|ADMIN_RECOVERY_USERNAME|ADMIN_RECOVERY_PASSWORD)\s*='
    })
    if ($cleanEnvLines.Count -ne $envLines.Count) {
        Set-Content -LiteralPath $envPath -Value $cleanEnvLines -Encoding UTF8
        Write-Host 'ลบค่ารหัสแบบเก่าออกจาก .env แล้ว'
    }

    if (-not $AdminOnly) {
        Write-Step 'ตรวจว่าโค้ดจาก Git พร้อมติดตั้ง'
        $gitStatus = & git.exe status --porcelain
        if ($LASTEXITCODE -ne 0) {
            throw 'ไม่สามารถตรวจ Git repository ได้'
        }
        if ($gitStatus) {
            throw 'Git working tree must be clean before production deployment'
        }

        Write-Step 'หยุด API และ Web ชั่วคราวก่อนติดตั้ง'
        $localPm2 = Join-Path $RepositoryRoot 'api\node_modules\.bin\pm2.cmd'
        $pm2ForStop = $null
        if (Test-Path -LiteralPath $localPm2) {
            $pm2ForStop = $localPm2
        } else {
            $globalPm2 = Get-Command pm2.cmd -ErrorAction SilentlyContinue
            if ($globalPm2) { $pm2ForStop = $globalPm2.Source }
        }
        if ($pm2ForStop) {
            foreach ($processName in @('3d-api', '3d-web')) {
                if (Test-Pm2ProcessExists $pm2ForStop $processName) {
                    Invoke-Checked $pm2ForStop @('stop', $processName)
                }
            }
        } else {
            Write-Host 'ยังไม่พบ PM2 เดิม ข้ามขั้นตอนหยุดบริการ'
        }

        Write-Step 'ติดตั้งส่วนประกอบของระบบ'
        Invoke-Checked $npm @('--prefix', 'api', 'ci', '--loglevel=error', '--no-audit', '--no-fund')
        Invoke-Checked $npm @('--prefix', 'web', 'ci', '--loglevel=error', '--no-audit', '--no-fund')

        Write-Step 'สร้างโปรแกรมสำหรับใช้งานจริง'
        Invoke-Checked $npm @('run', 'build')

        Write-Step 'ตรวจค่าระบบหลังติดตั้งส่วนประกอบ'
        Invoke-Checked $npm @('run', 'preflight:production')
    }

    Write-Step 'เตรียมบัญชีเข้าเว็บ'
    $loginUsername = 'admin'
    $adminResult = Invoke-AdminTool -Mode 'initialize-default' -Username 'admin'
    if ($adminResult.created) {
        Write-Host 'สร้างบัญชี admin และรหัสชั่วคราวแล้ว' -ForegroundColor Green
    } else {
        Write-Host 'รีเซ็ตรหัสบัญชี admin เป็นรหัสชั่วคราวแล้ว' -ForegroundColor Green
    }
    Write-Host 'Username: admin'
    Write-Host 'รหัสชั่วคราว: 123456789'
    Write-Host 'ระบบจะบังคับเปลี่ยนรหัสเมื่อ Login ครั้งแรก'

    if ($AdminOnly) {
        Write-Host "`nจัดการบัญชีเรียบร้อย" -ForegroundColor Green
        Write-Host "Username: $loginUsername"
        exit 0
    }

    Write-Step 'เปิด API และ Web'
    Invoke-Checked $npm @('--prefix', 'api', 'exec', '--', 'pm2', 'startOrReload', $Pm2Config, '--env', 'production')
    Invoke-Checked $npm @('--prefix', 'api', 'exec', '--', 'pm2', 'save')

    Write-Step 'ตรวจหน้าเว็บ'
    if (-not (Wait-ForWeb)) {
        throw 'เปิดหน้าเว็บไม่สำเร็จภายใน 60 วินาที ใช้คำสั่ง npm.cmd run monit เพื่อตรวจ log'
    }

    Write-Host "`nติดตั้งสำเร็จ" -ForegroundColor Green
    Write-Host "หน้าเว็บ: $WebUrl"
    Write-Host "Username: $loginUsername"
    Write-Host 'รหัสชั่วคราว: 123456789'
    Write-Host 'หลังเข้าเว็บ ให้ตั้งค่ารหัสสถานี ชื่อสถานี IP และอุปกรณ์ ก่อนเปิดรับข้อมูลรถ'
    Start-Process $WebUrl
    exit 0
} catch {
    Write-Host "`nติดตั้งไม่สำเร็จ" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
