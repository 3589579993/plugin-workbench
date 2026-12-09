# 安装依赖：按锁文件识别 pnpm / yarn / npm，执行 install
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    [void](Require-PackageJson 'Install Dependencies')
    $pm = Get-PackageManager
    $exe = Require-PackageManager $pm.Name
    Write-Host "Package Manager:$($pm.Name)（$($pm.Reason)）"

    Write-Section "$($pm.Name) install"
    $code = Invoke-Native { & $exe install }
    Write-Host ''
    if ($code -ne 0) { Exit-Fail "Dependency installation failed (exit code $code)" '' 'Check the installation output for details.' }
    Write-Ok 'Reliance on installation completed'
}
