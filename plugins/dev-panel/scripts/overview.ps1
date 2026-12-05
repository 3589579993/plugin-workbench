# 项目概况：路径、分支、远端、最近一次提交、未提交改动、package.json 脚本（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    $p = Get-CurrentProject

    Write-Section 'Git'
    if (-not (Test-HasGit)) {
        Write-Warn '没有安装 git，跳过 git 信息'
    } elseif (-not (Test-GitRepo)) {
        Write-Warn '不是 git 仓库，跳过 git 信息'
    } else {
        $b = Get-GitBranch
        Write-Host "分支：$(if ($b) { $b } else { '（分离头指针）' })"
        $up = Get-GitUpstream
        if ($up) { Write-Host "上游分支：$up" } else { Write-Host '上游分支：（未设置）' }

        $remotes = @(Git-Lines @('remote') | Where-Object { $_ })
        if ($remotes.Count -eq 0) {
            Write-Host '远端：（没有配置远端仓库）'
        } else {
            foreach ($r in $remotes) { Write-Host "远端：$r → $(Git-Value @('remote', 'get-url', $r))" }
        }

        $last = Git-Value @('log', '-1', '--format=%an|%ad|%s', '--date=format:%Y-%m-%d %H:%M')
        if ($last) {
            $parts = $last.Split('|', 3)
            Write-Host "最近提交：$($parts[2])"
            Write-Host "          作者 $($parts[0])，时间 $($parts[1])"
        } else {
            Write-Host '最近提交：（还没有任何提交）'
        }

        $changes = Get-GitChanges
        if ($changes.Count -eq 0) { Write-Host '未提交改动：无' }
        else { Write-Host "未提交改动：$($changes.Count) 个文件（点「Git 状态」查看）" }
    }

    Write-Section 'package.json 脚本'
    if (-not (Test-Path -LiteralPath (Join-Path $p 'package.json'))) {
        Write-Host '（没有 package.json）'
    } else {
        $pkg = Read-PackageJson
        if ($pkg) {
            if ($pkg.name) { Write-Host "包名：$($pkg.name)$(if ($pkg.version) { '  版本：' + $pkg.version })" }
            $pm = Get-PackageManager
            Write-Host "包管理器：$($pm.Name)（$($pm.Reason)）"
            $scripts = Get-PackageScripts $pkg
            if ($scripts.Count -eq 0) { Write-Host '（package.json 里没有 scripts）' }
            else { $scripts | ForEach-Object { [pscustomobject]@{ 脚本 = $_.脚本; 命令 = (Limit-Text $_.命令 120) } } | Write-Table }
        }
    }
}
