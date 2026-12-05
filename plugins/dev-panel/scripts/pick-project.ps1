# 选择项目文件夹：选好后记住，之后的按钮都在这个文件夹里执行
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    $p = Pick-Folder '选择要管理的项目文件夹（含 .git 或 package.json 的那一层）' (Get-SavedProject)
    if (-not $p) { Exit-Cancelled }

    Write-Utf8NoBom $script:ProjectFile $p
    Write-Host "项目：$p"
    Write-Ok '已记住当前项目，之后的按钮都在这个文件夹里执行'
    Set-Location -LiteralPath $p

    Write-Section '项目信息'
    if (-not (Test-HasGit)) {
        Write-Warn 'Git 仓库：无法判断（没有安装 git，git 类按钮将不可用）'
    } elseif (Test-GitRepo) {
        $b = Get-GitBranch
        if (-not $b) { $b = '（分离头指针，不在任何分支上）' }
        Write-Host "Git 仓库：是，当前分支 $b"
    } else {
        Write-Host 'Git 仓库：否（git 类按钮将不可用）'
    }

    if (Test-Path -LiteralPath (Join-Path $p 'package.json')) {
        $pm = Get-PackageManager
        Write-Host "package.json：有"
        Write-Host "包管理器：$($pm.Name)（$($pm.Reason)）"
    } else {
        Write-Host 'package.json：没有（「安装依赖」「运行测试」「启动开发服务器」不可用）'
    }
}
