# 启动开发服务器：优先 dev 脚本，没有就 start；一直运行，用卡片上的「■ 停止」结束
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    $pkg = Require-PackageJson '启动开发服务器'

    $scriptName = $null
    foreach ($name in @('dev', 'start', 'serve')) {
        if (Test-PackageScript $pkg $name) { $scriptName = $name; break }
    }
    if (-not $scriptName) {
        $names = (Get-PackageScripts $pkg | ForEach-Object { $_.脚本 }) -join '、'
        if (-not $names) { $names = '（没有任何脚本）' }
        Exit-Fail 'package.json 里没有 dev / start / serve 脚本，不知道怎么启动开发服务器' '' "现有脚本：$names"
    }

    $pm = Get-PackageManager
    $exe = Require-PackageManager $pm.Name
    if (-not (Test-Path -LiteralPath (Join-Path (Get-Location).Path 'node_modules'))) {
        Write-Warn '还没有 node_modules 文件夹，可能需要先点「安装依赖」'
    }

    Write-Section "$($pm.Name) run $scriptName"
    Write-Host '开发服务器会一直运行，日志实时显示在这里；要结束请点卡片上的「■ 停止」。'
    Write-Host ''
    $code = Invoke-Native { & $exe run $scriptName }
    Write-Host ''
    if ($code -ne 0) { Exit-Fail "开发服务器退出了（退出码 $code）" '' '看上面的输出找原因；如果提示端口被占用，可以用「端口进程管家」释放端口' }
    Write-Ok '开发服务器已结束'
}
