# 在资源管理器打开当前项目
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    $p = Get-CurrentProject
    Start-Process -FilePath 'explorer.exe' -ArgumentList "`"$p`""
    Write-Ok 'Opened in resource manager'
}
