# 常用开发端口：检查常见开发端口是否被监听（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\proc-lib.ps1"

Invoke-Main {
    Write-Section '常用开发端口'
    $listen = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue)
    $table = Get-ProcessTable

    $busy = 0
    $rows = foreach ($dp in $script:DevPorts) {
        $port = $dp.Port
        $ids = @($listen | Where-Object { $_.LocalPort -eq $port } | Select-Object -ExpandProperty OwningProcess -Unique)
        if ($ids.Count -eq 0) {
            [pscustomobject]@{ 端口 = $port; 状态 = '空闲'; PID = ''; 进程 = ''; 常见用途 = $dp.Use }
        } else {
            $busy++
            foreach ($id in $ids) {
                [pscustomobject]@{ 端口 = $port; 状态 = '占用'; PID = $id; 进程 = (Get-ProcName $id $table); 常见用途 = $dp.Use }
            }
        }
    }
    $rows | Write-Table

    Write-Host ''
    if ($busy -eq 0) {
        Write-Ok "检查了 $($script:DevPorts.Count) 个常用端口，全部空闲"
    } else {
        Write-Host "检查了 $($script:DevPorts.Count) 个常用端口，其中 $busy 个被占用。"
        Write-Host '要释放某个端口，点「按端口结束进程」并输入端口号。'
    }
}
