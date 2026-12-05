# 推送：显示将推送的提交 → 确认 → git push
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo

    $b = Get-GitBranch
    if (-not $b) { Exit-Fail '当前处于「分离头指针」状态，不在任何分支上，无法推送' '' '先在终端里切换到一个分支，例如 git switch main' }

    $up = Get-GitUpstream
    if (-not $up) {
        $remotes = @(Git-Lines @('remote') | Where-Object { $_ })
        if ($remotes.Count -eq 0) {
            Exit-Fail '还没有配置远端仓库，不知道推送到哪里' '' '在终端执行  git remote add origin <仓库地址>  后再试'
        }
        $remote = if ($remotes -contains 'origin') { 'origin' } else { $remotes[0] }
        Write-Warn "分支「$b」还没有上游分支（应该是第一次推送）"
        Write-Host "  对应的命令是：git push -u $remote $b"
        $msg = "分支「$b」还没有推送过。`n`n是否推送到 $remote/$b，并把它设为上游分支？`n（相当于执行 git push -u $remote $b）"
        if (-not (Ask-YesNo '第一次推送' $msg)) { Exit-Cancelled }
        Write-Section "git push -u $remote $b"
        $code = Git-Run @('push', '-u', $remote, $b)
        if ($code -ne 0) { Exit-Fail '推送失败' '' '检查网络、仓库地址和登录凭据；看上面 git 的输出' }
        Write-Ok "已推送到 $remote/$b"
        return
    }

    $commits = @(Git-Lines @('log', '@{u}..', '--oneline') | Where-Object { $_ })
    if ($commits.Count -eq 0) {
        Write-Ok "没有需要推送的提交（已经和 $up 一致）"
        $changes = Get-GitChanges
        if ($changes.Count -gt 0) { Write-Host "有 $($changes.Count) 个文件的改动还没有提交，先点「提交所有改动」。" }
        return
    }

    Write-Section "将推送到 $up 的提交（$($commits.Count) 个）"
    $commits | ForEach-Object { Write-Host "  $_" }

    $list = ($commits | Select-Object -First 10) -join "`n"
    if ($commits.Count -gt 10) { $list += "`n… 共 $($commits.Count) 个提交" }
    if (-not (Ask-YesNo '确认推送' "将把以下 $($commits.Count) 个提交推送到 $up：`n`n$list`n`n确定推送吗？")) { Exit-Cancelled }

    Write-Section 'git push'
    $code = Git-Run @('push')
    if ($code -ne 0) {
        Exit-Fail '推送失败' '' '如果提示 rejected / non-fast-forward，说明远端有你本地没有的新提交，先点「拉取最新」；否则检查网络和登录凭据'
    }
    Write-Ok "已推送 $($commits.Count) 个提交到 $up"
}
