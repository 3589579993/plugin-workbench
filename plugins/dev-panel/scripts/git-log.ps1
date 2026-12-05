# 最近提交：git log --oneline --graph --decorate -15（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo
    if (-not (Git-Value @('rev-parse', '--verify', '-q', 'HEAD'))) {
        Write-Ok '这个仓库还没有任何提交'
        return
    }
    Write-Section '最近 15 次提交'
    $code = Git-Run @('log', '--oneline', '--graph', '--decorate', '-15')
    if ($code -ne 0) { Exit-Fail 'git log 执行失败' }
}
