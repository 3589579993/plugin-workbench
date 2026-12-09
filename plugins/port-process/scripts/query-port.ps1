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
            LocalAddress = Format-Endpoint $c.LocalAddress $c.LocalPort
            RemoteAddress = Format-Endpoint $c.RemoteAddress $c.RemotePort
            State     = $state
            PID      = $id
            Process     = $(if ($info) { $info.Name } else { '(departed)' })
            Executable = $(if ($info) { $info.Path } else { '' })
        }
    }
}

Invoke-Main {
    $port = Ask-Port 'Which port should I ask?'
    if ($null -eq $port) { Exit-Cancelled }

    Write-Section "Port $port Connections to"
    $local  = @(Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | Sort-Object State, OwningProcess)
    $remote = @(Get-NetTCPConnection -RemotePort $port -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -ne $port } | Sort-Object State, OwningProcess)

    if ($local.Count -eq 0 -and $remote.Count -eq 0) {
        Write-Ok "Port $port Not currently used"
        return
    }

    $table = Get-ProcessTable
    if ($local.Count -gt 0) {
        Write-Host "Port of this server $port Connections on ($($local.Count) Articles:"
        ConvertTo-Rows $local $table | Write-Table
        $listeners = @($local | Where-Object { [string]$_.State -eq 'Listen' } | Select-Object -ExpandProperty OwningProcess -Unique)
        Write-Host ''
        if ($listeners.Count -gt 0) {
            $names = ($listeners | ForEach-Object { "$(Get-ProcName $_ $table)（PID $_）" }) -join '、'
            Write-Host "The following is listening to this port:$names"
            if ($listeners -contains 4 -and ($port -eq 80 -or $port -eq 443)) { Write-HttpSysHint $port }
        } else {
            Write-Host "There's no process to listen to the port. $port(There are only links that are being closed or established."
        }
    }
    if ($remote.Count -gt 0) {
        Write-Host ''
        Write-Host "This plane is connected to the rest of the world. $port Port connection ($($remote.Count) Articles:"
        ConvertTo-Rows $remote $table | Write-Table
    }
}
