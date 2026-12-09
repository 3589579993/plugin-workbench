# 提交所有改动：列出文件 → 输入提交说明 → 确认 → git add -A + git commit
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo

    # 没配置作者信息时 git commit 会失败，提前说明
    $name = Git-Value @('config', 'user.name')
    $mail = Git-Value @('config', 'user.email')
    if (-not $name -or -not $mail) {
        Write-Fail 'Could not close temporary folder: %s'
        Write-Host '  Execute at the terminal (for your own name and mailbox):'
        Write-Host '    git config --global user.name "Your name."'
        Write-Host '    git config --global user.email "you@example.com"'
        exit 1
    }

    $changes = Get-GitChanges
    if ($changes.Count -eq 0) {
        Write-Ok 'No changes required'
        return
    }
    if ($changes | Where-Object { (Format-GitChange $_) -match '[CONFLICT]' }) {
        Exit-Fail 'There are unresolved merger conflicts in the warehouse that cannot be submitted directly' '' 'Conflict resolution in the editor first, then submission.'
    }

    Write-Section "Documents to be submitted (to be submitted) ($($changes.Count) (numbers)"
    Write-GitChanges $changes 30

    $msg = $null
    $draft = ''
    while ($true) {
        $msg = Ask-Text "Please enter the submission instructions (simple description of what has been changed):`n`nTo be submitted $($changes.Count) Changes to documents." $draft 'Submit all changes'
        if ($null -eq $msg) { Exit-Cancelled }
        if ($msg.Trim()) { $msg = $msg.Trim(); break }
        Write-Warn 'Submission of instructions cannot be empty. Please re-enter'
        Show-Message 'The submission of the statement cannot be empty, nor can it be a blank space.' 'Submission of statement is empty' 'Warning'
        $draft = ''
    }

    $preview = ($changes | Select-Object -First 10 | ForEach-Object { (Format-GitChange $_).Trim() }) -join "`n"
    if ($changes.Count -gt 10) { $preview += "`nTotal $($changes.Count) File" }
    $confirm = "The following changes will be submitted:`n`n$preview`n`nSubmission of notes:$msg`n`nAre you sure?"
    if (-not (Ask-YesNo 'Confirmation of submission' $confirm)) { Exit-Cancelled }

    Write-Section 'Submit'
    $code = Git-Run @('add', '-A')
    if ($code -ne 0) { Exit-Fail 'git add failed, nothing was submitted' }

    # 提交说明写进临时文件再 git commit -F：说明里有引号、换行都不用转义
    # 文件必须是不带 BOM 的 UTF-8，否则 BOM 会混进提交说明
    $tmp = [System.IO.Path]::GetTempFileName()
    try {
        Write-Utf8NoBom $tmp ($msg + "`n")
        $code = Git-Run @('commit', '-F', $tmp)
    } finally {
        Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
    }
    if ($code -ne 0) { Exit-Fail 'gitcommittee failed' '' 'Look at the output of the git above; if pre-submission check (pre-committee hook) is configured, it may not pass.' }

    Write-Host ''
    Write-Ok "Submitted:$(Git-Value @('log', '-1', '--oneline'))"
    Write-Host 'Synchronizes to a remote, point " push " .'
}
