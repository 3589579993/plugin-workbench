# 按端口结束进程：找出监听该端口的进程 → 确认 → 结束 → 再查一次端口
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\proc-lib.ps1"

Invoke-Main {
    $port = Ask-Port '要释放哪个端口？（会结束正在监听它的进程）'
    if ($null -eq $port) { Exit-Cancelled }

    Write-Section "结束占用端口 $port 的进程"
    $ids = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
             Select-Object -ExpandProperty OwningProcess -Unique)
    if ($ids.Count -eq 0) {
        Write-Ok "端口 $port 当前没有进程在监听，无需结束"
        return
    }

    $table = Get-ProcessTable
    $ancestors = Get-AncestorIds $table
    $infos = @($ids | ForEach-Object { Get-ProcInfo $_ $table } | Where-Object { $_ })

    $infos | ForEach-Object {
        [pscustomobject]@{ PID = $_.Id; 进程 = $_.Name; 程序路径 = $_.Path; 命令行 = (Limit-Text $_.CommandLine 120) }
    } | Write-Table
    Write-Host ''

    $targets = @()
    foreach ($i in $infos) {
        $reason = Get-ProtectReason $i $ancestors
        if ($reason) {
            Write-Fail "不能结束 $($i.Name)（PID $($i.Id)）：$reason"
            if ($i.Id -eq 4) { Write-HttpSysHint $port }
        } else {
            $targets += $i
        }
    }
    if ($targets.Count -eq 0) {
        Write-Host ''
        Write-Host '没有可以结束的进程。'
        exit 1
    }

    $list = ($targets | ForEach-Object { Format-ProcForConfirm $_ }) -join "`n`n"
    $msg = "将结束以下 $($targets.Count) 个正在监听端口 $port 的进程：`n`n$list`n`n这些程序里未保存的数据会丢失。确定要结束吗？"
    if (-not (Ask-YesNo "结束占用端口 $port 的进程" $msg)) { Exit-Cancelled }

    $okCount = Stop-ProcList $targets

    # 结束后再查一次端口
    Start-Sleep -Milliseconds 800
    $still = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
               Select-Object -ExpandProperty OwningProcess -Unique)
    Write-Host ''
    if ($still.Count -eq 0) {
        Write-Ok "端口 $port 已释放"
    } else {
        $names = ($still | ForEach-Object { "$(Get-ProcName $_)（PID $_）" }) -join '、'
        Write-Warn "端口 $port 仍被占用（进程可能自动重启了）：$names"
        exit 1
    }
    if ($okCount -lt $targets.Count) { exit 1 }
}
