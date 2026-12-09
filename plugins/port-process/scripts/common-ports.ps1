# 常用开发端口：检查常见开发端口是否被监听（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\proc-lib.ps1"

Invoke-Main {
    Write-Section 'Common development port'
    $listen = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue)
    $table = Get-ProcessTable

    $busy = 0
    $rows = foreach ($dp in $script:DevPorts) {
        $port = $dp.Port
        $ids = @($listen | Where-Object { $_.LocalPort -eq $port } | Select-Object -ExpandProperty OwningProcess -Unique)
        if ($ids.Count -eq 0) {
            [pscustomobject]@{ Port = $port; State = 'Available'; PID = ''; Process = ''; CommonUse = $dp.Use }
        } else {
            $busy++
            foreach ($id in $ids) {
                [pscustomobject]@{ Port = $port; State = 'Occupied'; PID = $id; Process = (Get-ProcName $id $table); CommonUse = $dp.Use }
            }
        }
    }
    $rows | Write-Table

    Write-Host ''
    if ($busy -eq 0) {
        Write-Ok "Checked. $($script:DevPorts.Count) A common port, all free"
    } else {
        Write-Host "Checked. $($script:DevPorts.Count) A common port, of which $busy One is occupied."
        Write-Host 'To release a port, the point " finish process by port " and enter the port number.'
    }
}
