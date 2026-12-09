# 按 PID 结束进程：输入 PID → 确认 → 结束
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\proc-lib.ps1"

Invoke-Main {
    $n = Ask-Int "What process is to end?`n`nPlease enter the process PID (which can be seen in the `"development-related process`" or task manager)." 0 2147483647 'Enter PID'
    if ($null -eq $n) { Exit-Cancelled }
    $id = [int]$n

    Write-Section "End Process PID $id"
    $table = Get-ProcessTable
    $info = Get-ProcInfo $id $table
    if (-not $info) { Exit-Fail "No PID found for $id the process (may have been withdrawn, or lost wrong)" }

    [pscustomobject]@{ PID = $info.Id; Process = $info.Name; Executable = $info.Path; CommandLine = (Limit-Text $info.CommandLine 120) } | Write-Table
    Write-Host ''

    $reason = Get-ProtectReason $info (Get-AncestorIds $table)
    if ($reason) { Exit-Fail "It can't end. $($info.Name)（PID $id）：$reason" }

    $msg = "The following process will be concluded:`n`n$(Format-ProcForConfirm $info -WithCommandLine)`n`nThe unsaved data in this program will be lost. Are you sure it's over?"
    if (-not (Ask-YesNo "End Process PID $id" $msg)) { Exit-Cancelled }

    $okCount = Stop-ProcList @($info)
    if ($okCount -eq 0) { exit 1 }

    Start-Sleep -Milliseconds 500
    if (Get-Process -Id $id -ErrorAction SilentlyContinue) {
        Write-Warn "Process PID $id Looks like it's still running. Please confirm it later with `"development-related processes`"."
        exit 1
    }
}
