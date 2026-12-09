# 本机 IP 地址：列出各网卡的 IPv4 地址，说明局域网怎么访问开发服务器（只读）
. "$PSScriptRoot\common.ps1"

Invoke-Main {
    Write-Section 'IPv4 address'
    $addrs = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {
        $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*'
    })
    if ($addrs.Count -eq 0) {
        Exit-Fail 'No available IPv4 address found: the computer may not be connected to the network' '' 'Check if the network is plugged in and Wi-Fi connected'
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
        $kind = 'Physical adapter'
        if ("$($a.InterfaceAlias) $desc" -match $virtualPattern) { $kind = 'Virtual adapter' }
        [pscustomobject]@{
            Adapter     = $a.InterfaceAlias
            IPAddress   = $a.IPAddress
            PrefixLength = $a.PrefixLength
            Type     = $kind
            DefaultGateway = $(if ($gwIndex.ContainsKey([int]$a.InterfaceIndex)) { 'Yes' } else { '' })
            Description     = $desc
        }
    }
    $rows = @($rows | Sort-Object @{ Expression = { $_.DefaultGateway -ne '' }; Descending = $true }, Type)
    $rows | Write-Table

    $main = $rows | Where-Object { $_.DefaultGateway } | Select-Object -First 1
    if (-not $main) { $main = $rows | Where-Object { $_.Type -eq 'Physical adapter' } | Select-Object -First 1 }
    if (-not $main) { $main = $rows[0] }

    Write-Host ''
    Write-Host "Other devices on this network can reach your development server at http://$($main.IPAddress):<port>."
    Write-Host "For example, Vite default port: http://$($main.IPAddress):5173"
    Write-Host 'Note:'
    Write-Host '  • Develop servers to listen to all web cards and not just localhost (Vite plus --host, webpack-dev-server)'
    Write-Host '  • Windows firewalls may pop windows for questioning on first visit, opting to allow "special network"'
    Write-Host '  • Two devices must be connected to the same local area network / Wi-Fi'
}
