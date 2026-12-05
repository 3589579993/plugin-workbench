# 本机 IP 地址：列出各网卡的 IPv4 地址，说明局域网怎么访问开发服务器（只读）
. "$PSScriptRoot\common.ps1"

Invoke-Main {
    Write-Section '本机 IPv4 地址'
    $addrs = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {
        $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*'
    })
    if ($addrs.Count -eq 0) {
        Exit-Fail '没有找到可用的 IPv4 地址：电脑可能没有连接网络' '' '检查网线是否插好、Wi-Fi 是否已连接'
    }

    $adapters = @{}
    foreach ($a in @(Get-NetAdapter -ErrorAction SilentlyContinue)) { $adapters[[int]$a.ifIndex] = $a }
    $gwIndex = @{}
    foreach ($c in @(Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object { $_.IPv4DefaultGateway })) {
        $gwIndex[[int]$c.InterfaceIndex] = $true
    }
    $virtualPattern = 'Hyper-V|VMware|VirtualBox|vEthernet|WSL|TAP-|Virtual|Loopback|Docker|ZeroTier|Tailscale|WireGuard'

    $rows = foreach ($a in $addrs) {
        $ad = $adapters[[int]$a.InterfaceIndex]
        $desc = if ($ad) { [string]$ad.InterfaceDescription } else { '' }
        $kind = '物理网卡'
        if ("$($a.InterfaceAlias) $desc" -match $virtualPattern) { $kind = '虚拟网卡' }
        [pscustomobject]@{
            网卡     = $a.InterfaceAlias
            IP地址   = $a.IPAddress
            前缀长度 = $a.PrefixLength
            类型     = $kind
            默认网关 = $(if ($gwIndex.ContainsKey([int]$a.InterfaceIndex)) { '有（上网用的就是它）' } else { '' })
            说明     = $desc
        }
    }
    $rows = @($rows | Sort-Object @{ Expression = { $_.默认网关 -ne '' }; Descending = $true }, 类型)
    $rows | Write-Table

    $main = $rows | Where-Object { $_.默认网关 } | Select-Object -First 1
    if (-not $main) { $main = $rows | Where-Object { $_.类型 -eq '物理网卡' } | Select-Object -First 1 }
    if (-not $main) { $main = $rows[0] }

    Write-Host ''
    Write-Host "局域网其他设备（手机、同事电脑）可通过 http://$($main.IP地址):<端口> 访问你的开发服务器，"
    Write-Host "例如 Vite 默认端口：http://$($main.IP地址):5173"
    Write-Host '注意：'
    Write-Host '  · 开发服务器要监听所有网卡，而不只是 localhost（Vite 加 --host，webpack-dev-server 设 host: 0.0.0.0）'
    Write-Host '  · 第一次访问时 Windows 防火墙可能弹窗询问，选择允许「专用网络」'
    Write-Host '  · 两台设备必须连在同一个局域网 / Wi-Fi 下'
}
