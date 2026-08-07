param(
    [string]$ServiceRoot = "C:\3D-Server-V2",
    [string]$FtpHost = "127.0.0.1",
    [int]$FtpPort = 21
)

$ErrorActionPreference = "Stop"
$pcdRoot = Join-Path $ServiceRoot "public\sensor\pcd"
$failed = $false

Write-Host "PCD root: $pcdRoot"
if (-not (Test-Path -LiteralPath $pcdRoot -PathType Container)) {
    Write-Error "PCD root does not exist: $pcdRoot"
    $failed = $true
} else {
    Write-Host "PASS: PCD root exists"
}

$ftp = Test-NetConnection -ComputerName $FtpHost -Port $FtpPort -WarningAction SilentlyContinue
if ($ftp.TcpTestSucceeded) {
    Write-Host "PASS: FTP endpoint reachable at $FtpHost`:$FtpPort"
} else {
    Write-Error "FTP endpoint is not reachable at $FtpHost`:$FtpPort"
    $failed = $true
}

$listeners = @(Get-NetTCPConnection -LocalPort $FtpPort -State Listen -ErrorAction SilentlyContinue)
if ($listeners.Count -gt 1) {
    Write-Error "More than one process is listening on FTP port $FtpPort"
    $failed = $true
} elseif ($listeners.Count -eq 1) {
    $process = Get-Process -Id $listeners[0].OwningProcess -ErrorAction SilentlyContinue
    Write-Host "PASS: one process owns FTP port $FtpPort ($($process.ProcessName))"
} elseif ($ftp.TcpTestSucceeded) {
    Write-Warning "FTP port is reachable, but Windows did not expose listener ownership to this shell"
} else {
    Write-Error "No process is listening on FTP port $FtpPort"
    $failed = $true
}

Write-Host "Manual FileZilla check: user mount / -> $pcdRoot with Read + Write."
Write-Host "Manual Sensor check: upload one vehicle and verify a .pcd file under Lane1/Laser."

if ($failed) {
    exit 1
}

Write-Host "Local PCD/FTP preflight passed. Complete the FileZilla mount and Sensor upload test before release."
