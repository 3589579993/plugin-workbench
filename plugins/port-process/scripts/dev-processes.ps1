# 开发相关进程：列出 node / python / java 等进程（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\proc-lib.ps1"

Invoke-Main {
    $names = @('node', 'python', 'pythonw', 'java', 'javaw', 'dotnet', 'php', 'php-cgi', 'ruby', 'go', 'deno', 'bun')
    Write-Section '开发相关进程'

    $procs = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
        $n = ([string]$_.Name).ToLower() -replace '\.exe$', ''
        $names -contains $n
    })
    if ($procs.Count -eq 0) {
        Write-Ok "没有发现开发相关进程（$($names -join '、')）"
        return
    }

    $rows = $procs | ForEach-Object {
        $start = ''
        if ($_.CreationDate) { $start = ([datetime]$_.CreationDate).ToString('MM-dd HH:mm:ss') }
        [pscustomobject]@{
            PID        = [int]$_.ProcessId
            进程       = ([string]$_.Name) -replace '\.exe$', ''
            '内存(MB)' = [math]::Round([double]$_.WorkingSetSize / 1MB, 1)
            启动时间   = $start
            命令行     = $(if ($_.CommandLine) { Limit-Text $_.CommandLine 120 } else { '（无权限读取）' })
        }
    } | Sort-Object 进程, @{ Expression = '内存(MB)'; Descending = $true }
    $rows | Write-Table

    $total = ($rows | Measure-Object -Property '内存(MB)' -Sum).Sum
    Write-Host ''
    Write-Host "共 $($rows.Count) 个进程，合计占用内存 $([math]::Round($total, 1)) MB。"
    Write-Host '要结束其中某个进程，记下它的 PID，点「按 PID 结束进程」。'
}
