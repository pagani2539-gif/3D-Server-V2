param(
    [string]$BaseUrl = 'http://127.0.0.1:3210',
    [string]$EndDate = '',
    [string]$Token = '',
    [int]$Rounds = 10,
    [string]$Label = 'measurement-current'
)

$ErrorActionPreference = 'Stop'

function Format-ReportDate([datetime]$Value, [string]$Time) {
    return "$($Value.ToString('dd-MM-yyyy')) $Time"
}

function Invoke-Measurement([hashtable]$Body) {
    $headers = @{}
    if ($Token) { $headers.Authorization = "Bearer $Token" }
    $request = @{ Uri = "$($BaseUrl.TrimEnd('/'))/report-3d/measurement-statistics"; Method = 'Post'; ContentType = 'application/json'; Body = ($Body | ConvertTo-Json -Compress); ErrorAction = 'Stop' }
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

function Get-BucketCount($Items) {
    return @($Items | ForEach-Object { [int]$_.count } | Measure-Object -Sum).Sum
}

$end = if ($EndDate) { [datetime]::ParseExact($EndDate, 'yyyy-MM-dd', $null) } else { (Get-Date).Date }
$durations = @(1, 7, 30, 180)
$results = New-Object System.Collections.Generic.List[object]

foreach ($days in $durations) {
    $start = $end.AddDays(-($days - 1))
    $body = @{ startDate = Format-ReportDate $start '00:00'; stopDate = Format-ReportDate $end '23:59'; groupBy = 'day' }
    $warmup = Invoke-Measurement $body
    $times = New-Object System.Collections.Generic.List[double]
    for ($round = 0; $round -lt [math]::Max(1, $Rounds); $round++) {
        $watch = [System.Diagnostics.Stopwatch]::StartNew()
        $response = Invoke-Measurement $body
        $watch.Stop(); $times.Add($watch.Elapsed.TotalMilliseconds)
    }

    $data = $response.data
    $issueTotal = [int]$data.issues.zero + [int]$data.issues.missing + [int]$data.issues.invalid
    $histogramChecks = @('length', 'width', 'height', 'speed') | ForEach-Object {
        [ordered]@{ metric = $_; buckets = Get-BucketCount $data.distributions.$_; matchesComplete = ((Get-BucketCount $data.distributions.$_) -eq [int]$data.complete) }
    }
    $laneTotal = @($data.lanes | ForEach-Object { [int]$_.total } | Measure-Object -Sum).Sum
    $classTotal = @($data.vehicleClasses | ForEach-Object { [int]$_.total } | Measure-Object -Sum).Sum
    $results.Add([ordered]@{
        days = $days
        range = $body
        total = [int]$data.total
        complete = [int]$data.complete
        issues = [ordered]@{ zero = [int]$data.issues.zero; missing = [int]$data.issues.missing; invalid = [int]$data.issues.invalid; sum = $issueTotal }
        units = $data.units
        latency = Get-LatencyStats $times.ToArray()
        invariants = [ordered]@{
            statusPartition = (([int]$data.complete + $issueTotal) -eq [int]$data.total)
            histogram = $histogramChecks
            laneTotal = ($laneTotal -eq [int]$data.total)
            vehicleClassTotal = ($classTotal -eq [int]$data.total)
        }
    })
}

[ordered]@{ label = $Label; baseUrl = $BaseUrl; generatedAt = (Get-Date).ToString('o'); ranges = $results } | ConvertTo-Json -Depth 8
