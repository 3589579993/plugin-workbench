# =====================================================================
#  proc-lib.ps1 —— 端口与进程管家专用函数（进程信息、保护名单、结束进程）
#  依赖 common.ps1（先 . common.ps1 再 . proc-lib.ps1）
# =====================================================================

# 常见开发端口与用途（「常用开发端口」按钮使用）
# 注意：不要用 [ordered]@{ 3000 = ... }——有序字典用整数取值时会被当成「第几项」。
$script:DevPorts = @(
    [pscustomobject]@{ Port = 3000;  Use = 'React / Next.js / Express' }
    [pscustomobject]@{ Port = 3001;  Use = '第二个 Node 服务' }
    [pscustomobject]@{ Port = 4200;  Use = 'Angular' }
    [pscustomobject]@{ Port = 5000;  Use = 'Flask / .NET' }
    [pscustomobject]@{ Port = 5173;  Use = 'Vite' }
    [pscustomobject]@{ Port = 8000;  Use = 'Django / Python http.server' }
    [pscustomobject]@{ Port = 8080;  Use = 'Tomcat / Spring / 通用 HTTP' }
    [pscustomobject]@{ Port = 8888;  Use = 'Jupyter' }
    [pscustomobject]@{ Port = 3306;  Use = 'MySQL' }
    [pscustomobject]@{ Port = 5432;  Use = 'PostgreSQL' }
    [pscustomobject]@{ Port = 6379;  Use = 'Redis' }
    [pscustomobject]@{ Port = 27017; Use = 'MongoDB' }
)

# 结束了会让系统不稳定或崩溃的进程（小写、不带 .exe）
$script:CriticalNames = @('system', 'idle', 'smss', 'csrss', 'wininit', 'winlogon', 'services', 'lsass', 'svchost')

# TCP 连接状态 → 中文
$script:StateNames = @{
    'Listen' = '监听'; 'Established' = '已建立'; 'TimeWait' = '等待关闭'; 'CloseWait' = '等待对方关闭'
    'SynSent' = '正在连接'; 'SynReceived' = '收到连接'; 'FinWait1' = '正在关闭'; 'FinWait2' = '正在关闭'
    'Closing' = '正在关闭'; 'LastAck' = '正在关闭'; 'Closed' = '已关闭'; 'Bound' = '已绑定'
}

<# 端口号输入框（1–65535，输错重新输入；取消返回 $null） #>
function Ask-Port([string]$Prompt) {
    $n = Ask-Int "$Prompt`n`n请输入 1–65535 之间的整数，例如 3000。" 1 65535 '输入端口号'
    if ($null -eq $n) { return $null }
    return [int]$n
}

<# 一次取出所有进程（Win32_Process），按 PID 建索引 #>
function Get-ProcessTable {
    $table = @{}
    foreach ($p in @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue)) {
        $table[[int]$p.ProcessId] = $p
    }
    return $table
}

<# 进程信息：PID、名称（不带 .exe）、路径、命令行、父进程。进程不存在返回 $null #>
function Get-ProcInfo([int]$Id, $Table) {
    if ($Id -eq 0) {
        return [pscustomobject]@{ Id = 0; Name = 'System Idle Process'; Path = ''; CommandLine = ''; ParentId = 0; StartTime = $null; MemoryMB = 0 }
    }
    if ($null -eq $Table) { $Table = @{}; $c = Get-CimInstance Win32_Process -Filter "ProcessId=$Id" -ErrorAction SilentlyContinue; if ($c) { $Table[$Id] = $c } }
    $p = $Table[$Id]
    if (-not $p) {
        # CIM 里没有，再用 Get-Process 试一次（进程可能刚启动）
        $gp = Get-Process -Id $Id -ErrorAction SilentlyContinue
        if (-not $gp) { return $null }
        return [pscustomobject]@{ Id = $Id; Name = $gp.ProcessName; Path = ''; CommandLine = ''; ParentId = 0; StartTime = $null; MemoryMB = [math]::Round($gp.WorkingSet64 / 1MB, 1) }
    }
    $name = [string]$p.Name
    if ($name.ToLower().EndsWith('.exe')) { $name = $name.Substring(0, $name.Length - 4) }
    return [pscustomobject]@{
        Id          = $Id
        Name        = $name
        Path        = [string]$p.ExecutablePath
        CommandLine = [string]$p.CommandLine
        ParentId    = [int]$p.ParentProcessId
        StartTime   = $p.CreationDate
        MemoryMB    = [math]::Round([double]$p.WorkingSetSize / 1MB, 1)
    }
}

<# 显示用的进程名（找不到时给出说明） #>
function Get-ProcName([int]$Id, $Table) {
    $i = Get-ProcInfo $Id $Table
    if ($i) { return $i.Name }
    return '（已退出）'
}

<#
  当前脚本的祖先进程集合：powershell → cmd → 工作台（electron / 可插件化工作台）……
  结束这些进程会把工作台本身或正在执行的这个动作一起关掉，所以一律保护。
#>
function Get-AncestorIds($Table) {
    if ($null -eq $Table) { $Table = Get-ProcessTable }
    $set = @{}
    $cur = $PID
    for ($i = 0; $i -lt 64 -and $cur -gt 0 -and -not $set.ContainsKey($cur); $i++) {
        $set[$cur] = $true
        $p = $Table[$cur]
        if (-not $p) { break }
        $cur = [int]$p.ParentProcessId
    }
    return $set
}

<# 保护名单检查：返回拒绝原因；可以结束则返回 $null #>
function Get-ProtectReason($Info, $Ancestors) {
    $lower = ([string]$Info.Name).ToLower()
    if ($Info.Id -eq 0 -or $Info.Id -eq 4) {
        return '这是 Windows 系统进程（System），结束它会让系统崩溃'
    }
    if ($script:CriticalNames -contains $lower) {
        return "「$($Info.Name)」是 Windows 关键系统进程，结束它可能导致系统不稳定、注销或蓝屏"
    }
    if ($lower -eq 'explorer') {
        return '「explorer」是 Windows 资源管理器（桌面、任务栏、开始菜单都靠它），结束后桌面会消失'
    }
    if ($Ancestors -and $Ancestors.ContainsKey([int]$Info.Id)) {
        if ($lower -eq 'electron' -or $lower -eq '可插件化工作台') {
            return '这是可插件化工作台自身，结束它会直接关闭工作台'
        }
        return '这是正在运行本动作的进程（工作台 → 命令行 → 本脚本），结束它会中断当前动作'
    }
    return $null
}

<# PID 4 占用 80 / 443 时的说明 #>
function Write-HttpSysHint([int]$Port) {
    Write-Host ''
    Write-Host "说明：端口 $Port 被 PID 4（System）占用，通常是 Windows 自带的 HTTP 服务（http.sys），"
    Write-Host '      常见来源：IIS（World Wide Web 发布服务）、SQL Server Reporting Services、'
    Write-Host '      Web 部署代理服务（MsDepSvc）、BranchCache、工作文件夹等。'
    Write-Host '排查方向：'
    Write-Host '  1. 以管理员身份打开命令行，执行  netsh http show servicestate  查看是哪个程序注册了这个端口'
    Write-Host '  2. 在「服务」（services.msc）里停止对应服务，例如 World Wide Web Publishing Service'
    Write-Host '  3. 或者让你的开发服务器换一个端口'
}

<#
  结束一个进程，返回结果：'ok' / 'gone'（本来就已退出）/ 'denied'（没有权限）/ 'error'
  失败时把原因写进 $script:LastStopError
#>
function Stop-ProcSafe([int]$Id) {
    $script:LastStopError = ''
    try {
        Stop-Process -Id $Id -Force -ErrorAction Stop
        return 'ok'
    } catch {
        $e = $_.Exception
        $script:LastStopError = $e.Message
        if (-not (Get-Process -Id $Id -ErrorAction SilentlyContinue)) { return 'gone' }
        $inner = $e.InnerException
        if (($inner -is [System.ComponentModel.Win32Exception] -and $inner.NativeErrorCode -eq 5) -or
            $e.Message -match 'Access is denied|拒绝访问|denied') {
            return 'denied'
        }
        return 'error'
    }
}

<# 结束一组进程并逐个输出结果；返回成功数 #>
function Stop-ProcList($Infos) {
    $okCount = 0
    foreach ($t in $Infos) {
        $label = "$($t.Name)（PID $($t.Id)）"
        switch (Stop-ProcSafe $t.Id) {
            'ok'     { Write-Ok "已结束 $label"; $okCount++ }
            'gone'   { Write-Ok "$label 已经退出"; $okCount++ }
            'denied' { Write-Fail "没有权限结束 $label，请以管理员身份运行工作台后再试" $script:LastStopError }
            default  { Write-Fail "结束 $label 失败" $script:LastStopError }
        }
    }
    return $okCount
}

<# 确认框里的一段进程描述 #>
function Format-ProcForConfirm($Info, [switch]$WithCommandLine) {
    $s = "• $($Info.Name)（PID $($Info.Id)）"
    if ($Info.Path) { $s += "`n   路径：$($Info.Path)" }
    if ($WithCommandLine -and $Info.CommandLine) { $s += "`n   命令行：$(Limit-Text $Info.CommandLine 300)" }
    return $s
}
