# 选择项目文件夹：选好后记住，之后的按钮都在这个文件夹里执行
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    $p = Pick-Folder 'Select the folder of the items to manage (the one that contains. git or package. json)' (Get-SavedProject)
    if (-not $p) { Exit-Cancelled }

    Write-Utf8NoBom $script:ProjectFile $p
    Write-Host "Projects:$p"
    Write-Ok 'Remembers the current item and the buttons are executed in this folder.'
    Set-Location -LiteralPath $p

    Write-Section 'Project information'
    if (-not (Test-HasGit)) {
        Write-Warn 'Git Repository: Unjudgeable ( git, git type button not installed will not be available)'
    } elseif (Test-GitRepo) {
        $b = Get-GitBranch
        if (-not $b) { $b = '(Separate head pointer, not on any branch)' }
        Write-Host "Git Repository: Yes, current branch $b"
    } else {
        Write-Host 'Git Repository: No (git class button not available)'
    }

    if (Test-Path -LiteralPath (Join-Path $p 'package.json')) {
        $pm = Get-PackageManager
        Write-Host "I don't know what you're talking about, package."
        Write-Host "Package Manager:$($pm.Name)（$($pm.Reason)）"
    } else {
        Write-Host 'Package.json: No (installation dependency running test " start development server not available)'
    }
}
