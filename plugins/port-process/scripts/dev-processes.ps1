# 开发相关进程：列出 node / python / java 等进程（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\proc-lib.ps1"

Invoke-Main {
    $names = @('node', 'python', 'pythonw', 'java', 'javaw', 'dotnet', 'php', 'php-cgi', 'ruby', 'go', 'deno', 'bun')
    Write-Section 'Development of related processes'

    $procs = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
        $n = ([string]$_.Name).ToLower() -replace '\.exe$', ''
        $names -contains $n
    })
    if ($procs.Count -eq 0) {
        Write-Ok "No development-related processes were found ($($names -join '、')）"
        return
    }

    $rows = $procs | ForEach-Object {
        $start = ''
        if ($_.CreationDate) { $start = ([datetime]$_.CreationDate).ToString('MM-dd HH:mm:ss') }
        [pscustomobject]@{
            PID        = [int]$_.ProcessId
            Process       = ([string]$_.Name) -replace '\.exe$', ''
            'Memory' = [math]::Round([double]$_.WorkingSetSize / 1MB, 1)
            StartedAt   = $start
            CommandLine     = $(if ($_.CommandLine) { Limit-Text $_.CommandLine 120 } else { '(No permission to read)' })
        }
    } | Sort-Object Process, @{ Expression = 'Memory'; Descending = $true }
    $rows | Write-Table

    $total = ($rows | Measure-Object -Property 'Memory' -Sum).Sum
    Write-Host ''
    Write-Host "Total $($rows.Count) Process, totals memory $([math]::Round($total, 1)) MB。"
    Write-Host 'To finish one of these processes, take a PID, dot "PID to finish the process."'
}
