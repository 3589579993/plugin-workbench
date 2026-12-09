# 最近提交：git log --oneline --graph --decorate -15（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo
    if (-not (Git-Value @('rev-parse', '--verify', '-q', 'HEAD'))) {
        Write-Ok 'This warehouse hasn''t been submitted yet.'
        return
    }
    Write-Section 'Latest 15 submissions'
    $code = Git-Run @('log', '--oneline', '--graph', '--decorate', '-15')
    if ($code -ne 0) { Exit-Fail 'git log execution failed' }
}
