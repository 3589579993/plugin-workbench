# 在终端打开当前项目：有 Windows Terminal 就用 wt，否则用 cmd
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    $p = Get-CurrentProject

    # 路径末尾的反斜杠会和引号拼成 \"，被当成转义；盘符根目录写成 D:\. 
    $arg = $p.TrimEnd('\')
    if ($arg -match '^[A-Za-z]:$') { $arg += '\.' }

    $wt = Get-Command wt -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($wt) {
        Start-Process -FilePath $wt.Source -ArgumentList "-d `"$arg`""
        Write-Ok '已在 Windows Terminal 中打开'
        return
    }
    Start-Process -FilePath 'cmd.exe' -ArgumentList "/k cd /d `"$arg`"" -WorkingDirectory $p
    Write-Ok '已在命令提示符（cmd）中打开'
    Write-Host '（安装 Windows Terminal 后会自动改用它：在 Microsoft Store 搜索 Windows Terminal）'
}
