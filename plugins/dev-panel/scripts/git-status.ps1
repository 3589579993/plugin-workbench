# Git 状态：git status -sb（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo
    Write-Section 'git status -sb'
    $code = Git-Run @('status', '-sb')
    if ($code -ne 0) { Exit-Fail 'git status 执行失败' }
    if ((Get-GitChanges).Count -eq 0) { Write-Ok '工作区是干净的，没有未提交的改动' }
}
