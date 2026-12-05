# 用 VS Code 打开当前项目
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    $p = Get-CurrentProject

    # 1) PATH 里的 code 命令（code.cmd 在 <安装目录>\bin\ 下，Code.exe 在 <安装目录>\ 下）
    $code = Get-Command code -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($code) {
        $exe = Join-Path (Split-Path -Parent (Split-Path -Parent $code.Source)) 'Code.exe'
        if (Test-Path -LiteralPath $exe) {
            Start-Process -FilePath $exe -ArgumentList "`"$p`""
        } else {
            # 找不到 Code.exe 就直接调 code.cmd，并隐藏它自己的命令行窗口
            Start-Process -FilePath $code.Source -ArgumentList "`"$p`"" -WindowStyle Hidden
        }
        Write-Ok "已用 VS Code 打开（PATH 里的 code：$($code.Source)）"
        return
    }
    # 2) 默认安装位置
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\Code.exe'),
        (Join-Path $env:ProgramFiles 'Microsoft VS Code\Code.exe')
    )
    foreach ($exe in $candidates) {
        if (Test-Path -LiteralPath $exe) {
            Start-Process -FilePath $exe -ArgumentList "`"$p`""
            Write-Ok "已用 VS Code 打开（$exe）"
            return
        }
    }
    Exit-Fail '没有找到 VS Code' '' '从 https://code.visualstudio.com/ 下载安装（安装时勾选「添加到 PATH」）；装在别的位置的话，把 code 命令加入 PATH 后重启工作台'
}
