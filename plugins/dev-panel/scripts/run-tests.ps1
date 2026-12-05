# 运行测试：<包管理器> test
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    $pkg = Require-PackageJson '运行测试'
    if (-not (Test-PackageScript $pkg 'test')) {
        Exit-Fail 'package.json 里没有 "test" 脚本，不知道怎么运行测试' '' '在 package.json 的 scripts 里加一行，例如 "test": "node --test"'
    }
    $testCmd = (Get-PackageScripts $pkg | Where-Object { $_.脚本 -eq 'test' }).命令
    if ($testCmd -match 'no test specified') {
        Exit-Fail '这个项目还没有写测试（"test" 脚本是 npm init 生成的占位命令）' '' '在 package.json 里把 "test" 改成真正的测试命令'
    }

    $pm = Get-PackageManager
    $exe = Require-PackageManager $pm.Name
    # CI=true：让 jest / react-scripts 等跑一遍就结束，而不是进入监听模式一直不退出
    $env:CI = 'true'

    Write-Section "$($pm.Name) test"
    Write-Host "（test 脚本：$testCmd）"
    $code = Invoke-Native { & $exe test }
    Write-Host ''
    if ($code -ne 0) { Exit-Fail "测试没有通过（退出码 $code）" '' '看上面的输出找出失败的用例' }
    Write-Ok '测试全部通过'
}
