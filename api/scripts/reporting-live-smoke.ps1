param(
    [string]$BaseUrl = 'http://127.0.0.1:3210',
    [string]$StartDate = '',
    [string]$StopDate = '',
    [string]$Token = '',
    [int]$Rounds = 10
)

$ErrorActionPreference = 'Stop'

function Get-DefaultWindow {
    $now = Get-Date
    $date = $now.ToString('dd-MM-yyyy')
    return @{ startDate = "$date 00:00"; stopDate = "$date 23:59" }
}

function Invoke-ReportJson([string]$Path, [hashtable]$Body) {
    $headers = @{}
    if ($Token) { $headers.Authorization = "Bearer $Token" }
    $request = @{ Uri = "$($BaseUrl.TrimEnd('/'))$Path"; Method = 'Post'; ContentType = 'application/json'; Body = ($Body | ConvertTo-Json -Compress); ErrorAction = 'Stop' }
    if ($headers.Count) { $request.Headers = $headers }
    return Invoke-RestMethod @request
}

function Get-LatencyStats([double[]]$Values) {
    $sorted = @($Values | Sort-Object)
    $count = $sorted.Count
    $middle = [math]::Floor($count / 2)
    $median = if ($count % 2 -eq 0) { ($sorted[$middle - 1] + $sorted[$middle]) / 2 } else { $sorted[$middle] }
    $p95 = $sorted[[math]::Max(0, [math]::Ceiling($count * 0.95) - 1)]
    return [ordered]@{ n = $count; medianMs = [math]::Round($median, 2); p95Ms = [math]::Round($p95, 2); maxMs = [math]::Round($sorted[$count - 1], 2) }
}

$defaults = Get-DefaultWindow
if (-not $StartDate) { $StartDate = $defaults.startDate }
if (-not $StopDate) { $StopDate = $defaults.stopDate }
$window = @{ startDate = $StartDate; stopDate = $StopDate }

$summary = Invoke-ReportJson '/report-3d/summary' $window
$page1 = Invoke-ReportJson '/report-3d/transactions/search' (@{ startDate = $StartDate; stopDate = $StopDate; page = 1; pageSize = 50 })
$page2 = Invoke-ReportJson '/report-3d/transactions/search' (@{ startDate = $StartDate; stopDate = $StopDate; page = 2; pageSize = 50 })
$legacyHeaders = @{}
if ($Token) { $legacyHeaders.Authorization = "Bearer $Token" }
$legacyRequest = @{ Uri = "$($BaseUrl.TrimEnd('/'))/report-3d/transaction"; Method = 'Post'; ContentType = 'application/json'; Body = ($window | ConvertTo-Json -Compress); ErrorAction = 'Stop' }
if ($legacyHeaders.Count) { $legacyRequest.Headers = $legacyHeaders }
$legacy = Invoke-RestMethod @legacyRequest

$page1Ids = @($page1.data.items | ForEach-Object { [string]$_.PSObject.Properties['_id'].Value })
$page2Ids = @($page2.data.items | ForEach-Object { [string]$_.PSObject.Properties['_id'].Value })
$overlap = @($page1Ids | Where-Object { $page2Ids -contains $_ }).Count
$summaryTotal = [int]$summary.data.total
$searchTotal = [int]$page1.data.total
$legacyTotal = @($legacy.data).Count

$summaryTimes = New-Object System.Collections.Generic.List[double]
$searchTimes = New-Object System.Collections.Generic.List[double]
for ($index = 0; $index -lt [math]::Max(1, $Rounds); $index++) {
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Invoke-ReportJson '/report-3d/summary' $window | Out-Null
    $watch.Stop(); $summaryTimes.Add($watch.Elapsed.TotalMilliseconds)
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    Invoke-ReportJson '/report-3d/transactions/search' (@{ startDate = $StartDate; stopDate = $StopDate; page = 1; pageSize = 50 }) | Out-Null
    $watch.Stop(); $searchTimes.Add($watch.Elapsed.TotalMilliseconds)
}

$result = [ordered]@{
    baseUrl = $BaseUrl
    range = $window
    parity = [ordered]@{ legacyTotal = $legacyTotal; summaryTotal = $summaryTotal; searchTotal = $searchTotal; totalsMatch = ($legacyTotal -eq $summaryTotal -and $summaryTotal -eq $searchTotal) }
    pagination = [ordered]@{ page1 = @($page1.data.items).Count; page2 = @($page2.data.items).Count; overlap = $overlap; noOverlap = ($overlap -eq 0) }
    latency = [ordered]@{ summary = Get-LatencyStats $summaryTimes.ToArray(); search = Get-LatencyStats $searchTimes.ToArray() }
}

$result | ConvertTo-Json -Depth 6
if (-not $result.parity.totalsMatch -or -not $result.pagination.noOverlap) { exit 1 }
