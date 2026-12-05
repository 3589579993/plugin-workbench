# 安装依赖：按锁文件识别 pnpm / yarn / npm，执行 install
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    [void](Require-PackageJson '安装依赖')
    $pm = Get-PackageManager
    $exe = Require-PackageManager $pm.Name
    Write-Host "包管理器：$($pm.Name)（$($pm.Reason)）"

    Write-Section "$($pm.Name) install"
    $code = Invoke-Native { & $exe install }
    Write-Host ''
    if ($code -ne 0) { Exit-Fail "依赖安装失败（退出码 $code）" '' '看上面的输出找原因；常见的是网络问题，可以换国内镜像，例如 npm config set registry https://registry.npmmirror.com' }
    Write-Ok '依赖安装完成'
}
