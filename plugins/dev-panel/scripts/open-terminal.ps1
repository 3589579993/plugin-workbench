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
        Write-Ok 'Opened in Windows Terminal'
        return
    }
    Start-Process -FilePath 'cmd.exe' -ArgumentList "/k cd /d `"$arg`"" -WorkingDirectory $p
    Write-Ok 'Opened in command prompt (cmd)'
    Write-Host '(Windows Terminal is automatically replaced when installed: search Windows Terminal at Microsoft Street)'
}
