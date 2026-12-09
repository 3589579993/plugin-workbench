# 启动开发服务器：优先 dev 脚本，没有就 start；一直运行，用卡片上的「■ 停止」结束
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    $pkg = Require-PackageJson 'Start development server'

    $scriptName = $null
    foreach ($name in @('dev', 'start', 'serve')) {
        if (Test-PackageScript $pkg $name) { $scriptName = $name; break }
    }
    if (-not $scriptName) {
        $names = (Get-PackageScripts $pkg | ForEach-Object { $_.脚本 }) -join '、'
        if (-not $names) { $names = '(No scripts available)' }
        Exit-Fail 'No dev/ start/serve script in package. json, no idea how to start the development server' '' "Existing scripts:$names"
    }

    $pm = Get-PackageManager
    $exe = Require-PackageManager $pm.Name
    if (-not (Test-Path -LiteralPath (Join-Path (Get-Location).Path 'node_modules'))) {
        Write-Warn 'No node_modules folders are available and may need to be pre-positioned.'
    }

    Write-Section "$($pm.Name) run $scriptName"
    Write-Host 'The development server will always run and the log will be displayed here in real time; to finish the "    stop " card.'
    Write-Host ''
    $code = Invoke-Native { & $exe run $scriptName }
    Write-Host ''
    if ($code -ne 0) { Exit-Fail "Develop server exited (exit code) $code）" '' 'Look at the output above for reasons; if the tip port is occupied, the port can be released by the Port Process Manager.' }
    Write-Ok 'The development server has been closed.'
}
