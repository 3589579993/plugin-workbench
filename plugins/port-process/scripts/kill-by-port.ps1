# 按端口结束进程：找出监听该端口的进程 → 确认 → 结束 → 再查一次端口
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\proc-lib.ps1"

Invoke-Main {
    $port = Ask-Port 'Which port is to be released?)'
    if ($null -eq $port) { Exit-Cancelled }

    Write-Section "End of port occupancy $port Process"
    $ids = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
             Select-Object -ExpandProperty OwningProcess -Unique)
    if ($ids.Count -eq 0) {
        Write-Ok "Port $port There's no listening process, no need to end it."
        return
    }

    $table = Get-ProcessTable
    $ancestors = Get-AncestorIds $table
    $infos = @($ids | ForEach-Object { Get-ProcInfo $_ $table } | Where-Object { $_ })

    $infos | ForEach-Object {
        [pscustomobject]@{ PID = $_.Id; Process = $_.Name; Executable = $_.Path; CommandLine = (Limit-Text $_.CommandLine 120) }
    } | Write-Table
    Write-Host ''

    $targets = @()
    foreach ($i in $infos) {
        $reason = Get-ProtectReason $i $ancestors
        if ($reason) {
            Write-Fail "It can't end. $($i.Name)（PID $($i.Id)）：$reason"
            if ($i.Id -eq 4) { Write-HttpSysHint $port }
        } else {
            $targets += $i
        }
    }
    if ($targets.Count -eq 0) {
        Write-Host ''
        Write-Host 'There is no process that can be concluded.'
        exit 1
    }

    $list = ($targets | ForEach-Object { Format-ProcForConfirm $_ }) -join "`n`n"
    $msg = "will end with $($targets.Count) One is listening to the port. $port Process:`n`n$list`n`nUnsaved data in these programs will be lost. Are you sure you want to end it?"
    if (-not (Ask-YesNo "End of port occupancy $port Process" $msg)) { Exit-Cancelled }

    $okCount = Stop-ProcList $targets

    # 结束后再查一次端口
    Start-Sleep -Milliseconds 800
    $still = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
               Select-Object -ExpandProperty OwningProcess -Unique)
    Write-Host ''
    if ($still.Count -eq 0) {
        Write-Ok "Port $port Released"
    } else {
        $names = ($still | ForEach-Object { "$(Get-ProcName $_)（PID $_）" }) -join '、'
        Write-Warn "Port $port Still occupied (procedure may be automatically restarted):$names"
        exit 1
    }
    if ($okCount -lt $targets.Count) { exit 1 }
}
