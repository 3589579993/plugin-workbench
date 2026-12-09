# 项目概况：路径、分支、远端、最近一次提交、未提交改动、package.json 脚本（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    $p = Get-CurrentProject

    Write-Section 'Git'
    if (-not (Test-HasGit)) {
        Write-Warn 'Git is not installed.'
    } elseif (-not (Test-GitRepo)) {
        Write-Warn 'This folder is not a Git repository.'
    } else {
        $b = Get-GitBranch
        Write-Host "Branch: $(if ($b) { $b } else { '(detached HEAD)' })"
        $up = Get-GitUpstream
        if ($up) { Write-Host "Upstream: $up" } else { Write-Host 'Upstream:  (not set)' }

        $remotes = @(Git-Lines @('remote') | Where-Object { $_ })
        if ($remotes.Count -eq 0) {
            Write-Host 'Remote: (not configured)'
        } else {
            foreach ($r in $remotes) { Write-Host "Remote: $r → $(Git-Value @('remote', 'get-url', $r))" }
        }

        $last = Git-Value @('log', '-1', '--format=%an|%ad|%s', '--date=format:%Y-%m-%d %H:%M')
        if ($last) {
            $parts = $last.Split('|', 3)
            Write-Host "Latest commit: $($parts[2])"
            Write-Host "          Author: $($parts[0]), Date: $($parts[1])"
        } else {
            Write-Host 'Latest commit:  (no commits yet)'
        }

        $changes = Get-GitChanges
        if ($changes.Count -eq 0) { Write-Host 'Uncommitted changes:  none' }
        else { Write-Host "Uncommitted changes: $($changes.Count) files (see `"Git status`" view)" }
    }

    Write-Section 'package.json scripts'
    if (-not (Test-Path -LiteralPath (Join-Path $p 'package.json'))) {
        Write-Host '(no package.json)'
    } else {
        $pkg = Read-PackageJson
        if ($pkg) {
            if ($pkg.name) { Write-Host "Package: $($pkg.name)$(if ($pkg.version) { '  Version: ' + $pkg.version })" }
            $pm = Get-PackageManager
            Write-Host "Package manager: $($pm.Name) ($($pm.Reason))"
            $scripts = Get-PackageScripts $pkg
            if ($scripts.Count -eq 0) { Write-Host '(no scripts in package.json)' }
            else { $scripts | ForEach-Object { [pscustomobject]@{ Script = $_.脚本; Command = (Limit-Text $_.命令 120) } } | Write-Table }
        }
    }
}
