# Git 状态：git status -sb（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo
    Write-Section 'git status -sb'
    $code = Git-Run @('status', '-sb')
    if ($code -ne 0) { Exit-Fail 'git status failed' }
    if ((Get-GitChanges).Count -eq 0) { Write-Ok 'The workspace was clean and there were no unsubmitted changes.' }
}
