# 拉取最新：先 fetch，再判断能否快进；能快进才 pull --ff-only，不自动合并
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo

    $b = Get-GitBranch
    if (-not $b) { Exit-Fail '当前处于「分离头指针」状态，不在任何分支上，无法拉取' '' '先在终端里切换到一个分支，例如 git switch main' }
    $up = Get-GitUpstream
    if (-not $up) {
        Exit-Fail "当前分支「$b」没有设置上游分支，不知道从哪里拉取" '' "在终端执行  git branch --set-upstream-to=origin/$b  后再试"
    }

    $changes = Get-GitChanges
    if ($changes.Count -gt 0) {
        Write-Section "有 $($changes.Count) 个未提交的改动"
        Write-GitChanges $changes 20
        $msg = "当前有 $($changes.Count) 个文件的改动还没有提交。`n`n拉取时如果远端也改了这些文件，拉取会失败（不会丢失你的改动）。`n`n仍要拉取吗？"
        if (-not (Ask-YesNo '拉取最新' $msg)) { Exit-Cancelled }
    }

    Write-Section "获取远端更新（$up）"
    $code = Git-Run @('fetch', '--prune')
    if ($code -ne 0) { Exit-Fail '连接远端仓库失败' '' '检查网络、远端地址（点「项目概况」查看）和登录凭据' }

    $counts = Git-Value @('rev-list', '--left-right', '--count', 'HEAD...@{u}')
    $ahead = 0; $behind = 0
    if ($counts) { $nums = $counts -split '\s+'; $ahead = [int]$nums[0]; $behind = [int]$nums[1] }

    if ($behind -eq 0) {
        Write-Ok '已经是最新的，无需拉取'
        if ($ahead -gt 0) { Write-Host "本地有 $ahead 个提交还没有推送，可以点「推送」。" }
        return
    }
    if ($ahead -gt 0) {
        Exit-Fail "本地和远端都有新提交（本地领先 $ahead 个、落后 $behind 个），需要手动合并" '' "在终端执行  git pull --rebase  或  git merge $up  并处理冲突；工作台不会自动合并"
    }

    Write-Section "拉取 $behind 个新提交"
    $before = Git-Value @('rev-parse', 'HEAD')
    $code = Git-Run @('pull', '--ff-only')
    if ($code -ne 0) {
        Exit-Fail '拉取失败' '' '常见原因：未提交的改动和远端改动了同一个文件。可以先「提交所有改动」，或在终端执行 git stash 暂存后再拉取'
    }
    Write-Ok "已拉取 $behind 个新提交"
    if ($before) {
        Write-Host ''
        [void](Git-Run @('log', '--oneline', "$before..HEAD"))
    }
}
