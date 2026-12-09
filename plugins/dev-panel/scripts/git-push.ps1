# 推送：显示将推送的提交 → 确认 → git push
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo

    $b = Get-GitBranch
    if (-not $b) { Exit-Fail 'Currently in the "separate head" state, not on any branch, not to be pushed.' '' 'Switch to a branch first in the terminal, for example, git switchmain' }

    $up = Get-GitUpstream
    if (-not $up) {
        $remotes = @(Git-Lines @('remote') | Where-Object { $_ })
        if ($remotes.Count -eq 0) {
            Exit-Fail 'There''s no remote warehouse yet. I don''t know where to send it.' '' 'Try again after the terminal executes the git remote add origin < warehouse address>'
        }
        $remote = if ($remotes -contains 'origin') { 'origin' } else { $remotes[0] }
        Write-Warn "Branch$b* There's no upper branch yet *)"
        Write-Host "  The corresponding order is: git push-u $remote $b"
        $msg = "Branch$bI don't know.`n`nWhether or not to send $remote/$bAnd set it up as a upstream branch?`n(corresponds to the execution of git push-u) $remote $b）"
        if (-not (Ask-YesNo 'First push.' $msg)) { Exit-Cancelled }
        Write-Section "git push -u $remote $b"
        $code = Git-Run @('push', '-u', $remote, $b)
        if ($code -ne 0) { Exit-Fail 'Failed to push' '' 'Check the network, warehouse address and login; look at the output of the git above' }
        Write-Ok "Sent $remote/$b"
        return
    }

    $commits = @(Git-Lines @('log', '@{u}..', '--oneline') | Where-Object { $_ })
    if ($commits.Count -eq 0) {
        Write-Ok "No submissions to be forwarded (summated and closed) $up Unanimously)"
        $changes = Get-GitChanges
        if ($changes.Count -gt 0) { Write-Host "Yes. $($changes.Count) Changes to a document have not yet been submitted, with the words “submitting all changes”." }
        return
    }

    Write-Section "♪ And push to ♪ $up the submission of the ($($commits.Count) (numbers)"
    $commits | ForEach-Object { Write-Host "  $_" }

    $list = ($commits | Select-Object -First 10) -join "`n"
    if ($commits.Count -gt 10) { $list += "`nTotal $($commits.Count) Submit" }
    if (-not (Ask-YesNo 'Confirm the push-off.' "The following will be provided $($commits.Count) One submission to be delivered $up：`n`n$list`n`nAre you sure?")) { Exit-Cancelled }

    Write-Section 'git push'
    $code = Git-Run @('push')
    if ($code -ne 0) {
        Exit-Fail 'Failed to push' '' 'If hinted / non-last-forward indicates that the remote has new submissions that you do not have locally, then "pull the latest" before "check the network and login."'
    }
    Write-Ok "Organisation $($commits.Count) Submit to $up"
}
