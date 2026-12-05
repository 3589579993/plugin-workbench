# 按 PID 结束进程：输入 PID → 确认 → 结束
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\proc-lib.ps1"

Invoke-Main {
    $n = Ask-Int "要结束哪个进程？`n`n请输入进程的 PID（可以在「开发相关进程」或任务管理器里看到）。" 0 2147483647 '输入 PID'
    if ($null -eq $n) { Exit-Cancelled }
    $id = [int]$n

    Write-Section "结束进程 PID $id"
    $table = Get-ProcessTable
    $info = Get-ProcInfo $id $table
    if (-not $info) { Exit-Fail "没有找到 PID 为 $id 的进程（可能已经退出，或者输错了）" }

    [pscustomobject]@{ PID = $info.Id; 进程 = $info.Name; 程序路径 = $info.Path; 命令行 = (Limit-Text $info.CommandLine 120) } | Write-Table
    Write-Host ''

    $reason = Get-ProtectReason $info (Get-AncestorIds $table)
    if ($reason) { Exit-Fail "不能结束 $($info.Name)（PID $id）：$reason" }

    $msg = "将结束以下进程：`n`n$(Format-ProcForConfirm $info -WithCommandLine)`n`n这个程序里未保存的数据会丢失。确定要结束吗？"
    if (-not (Ask-YesNo "结束进程 PID $id" $msg)) { Exit-Cancelled }

    $okCount = Stop-ProcList @($info)
    if ($okCount -eq 0) { exit 1 }

    Start-Sleep -Milliseconds 500
    if (Get-Process -Id $id -ErrorAction SilentlyContinue) {
        Write-Warn "进程 PID $id 似乎还在运行，请稍后用「开发相关进程」再确认一次"
        exit 1
    }
}
