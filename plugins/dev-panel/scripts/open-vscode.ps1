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
        Write-Ok "Opened with VS Code (PATH code):$($code.Source)）"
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
            Write-Ok "Opened with VS Code ($exe）"
            return
        }
    }
    Exit-Fail 'VS Code not found' '' 'Download installation from https://code.visualstudio.com/ (check "Add to PATH" at installation); reboot the workstation after adding code commands to PATH'
}
