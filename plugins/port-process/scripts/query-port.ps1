# 查某个端口：列出该端口上的所有 TCP 连接（只读）
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\proc-lib.ps1"

function Format-Endpoint([string]$Address, [int]$Port) {
    if ($Address -like '*:*') { return "[$Address]:$Port" }   # IPv6 加方括号
    return "${Address}:$Port"
}

function ConvertTo-Rows($Conns, $Table) {
    foreach ($c in $Conns) {
        $id = [int]$c.OwningProcess
        $info = Get-ProcInfo $id $Table
        $state = [string]$c.State
        if ($script:StateNames.ContainsKey($state)) { $state = $script:StateNames[$state] }
        [pscustomobject]@{
            本地地址 = Format-Endpoint $c.LocalAddress $c.LocalPort
            远端地址 = Format-Endpoint $c.RemoteAddress $c.RemotePort
            状态     = $state
            PID      = $id
            进程     = $(if ($info) { $info.Name } else { '（已退出）' })
            程序路径 = $(if ($info) { $info.Path } else { '' })
        }
    }
}

Invoke-Main {
    $port = Ask-Port '要查询哪个端口？'
    if ($null -eq $port) { Exit-Cancelled }

    Write-Section "端口 $port 的连接"
    $local  = @(Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | Sort-Object State, OwningProcess)
    $remote = @(Get-NetTCPConnection -RemotePort $port -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -ne $port } | Sort-Object State, OwningProcess)

    if ($local.Count -eq 0 -and $remote.Count -eq 0) {
        Write-Ok "端口 $port 当前没有被使用"
        return
    }

    $table = Get-ProcessTable
    if ($local.Count -gt 0) {
        Write-Host "本机端口 $port 上的连接（$($local.Count) 条）："
        ConvertTo-Rows $local $table | Write-Table
        $listeners = @($local | Where-Object { [string]$_.State -eq 'Listen' } | Select-Object -ExpandProperty OwningProcess -Unique)
        Write-Host ''
        if ($listeners.Count -gt 0) {
            $names = ($listeners | ForEach-Object { "$(Get-ProcName $_ $table)（PID $_）" }) -join '、'
            Write-Host "正在监听这个端口的是：$names"
            if ($listeners -contains 4 -and ($port -eq 80 -or $port -eq 443)) { Write-HttpSysHint $port }
        } else {
            Write-Host "没有进程在监听端口 $port（只剩正在关闭或已建立的连接）。"
        }
    }
    if ($remote.Count -gt 0) {
        Write-Host ''
        Write-Host "本机连到其他地方 $port 端口的连接（$($remote.Count) 条）："
        ConvertTo-Rows $remote $table | Write-Table
    }
}
