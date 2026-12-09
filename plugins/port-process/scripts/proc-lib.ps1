# =====================================================================
#  proc-lib.ps1 —— 端口与进程管家专用函数（进程信息、保护名单、结束进程）
#  依赖 common.ps1（先 . common.ps1 再 . proc-lib.ps1）
# =====================================================================

# 常见开发端口与用途（「常用开发端口」按钮使用）
# 注意：不要用 [ordered]@{ 3000 = ... }——有序字典用整数取值时会被当成「第几项」。
$script:DevPorts = @(
    [pscustomobject]@{ Port = 3000;  Use = 'React / Next.js / Express' }
    [pscustomobject]@{ Port = 3001;  Use = 'Second Node Service' }
    [pscustomobject]@{ Port = 4200;  Use = 'Angular' }
    [pscustomobject]@{ Port = 5000;  Use = 'Flask / .NET' }
    [pscustomobject]@{ Port = 5173;  Use = 'Vite' }
    [pscustomobject]@{ Port = 8000;  Use = 'Django / Python http.server' }
    [pscustomobject]@{ Port = 8080;  Use = 'Tomcat/ Spring/ Universal HTTP' }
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
    'Listen' = 'Listening.'; 'Established' = 'Established'; 'TimeWait' = 'Waiting for closure'; 'CloseWait' = 'Waiting for each other to close.'
    'SynSent' = 'Connecting'; 'SynReceived' = 'I''ve got a connection.'; 'FinWait1' = 'Closing'; 'FinWait2' = 'Closing'
    'Closing' = 'Closing'; 'LastAck' = 'Closing'; 'Closed' = 'Closed'; 'Bound' = 'Bound'
}

<# 端口号输入框（1–65535，输错重新输入；取消返回 $null） #>
function Ask-Port([string]$Prompt) {
    $n = Ask-Int "$Prompt`n`nPlease enter an integer between 1–65535, e.g. 3000." 1 65535 'Enter port number'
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
    return '(departed)'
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
        return 'This is Windows System Process. Ending it will break the system.'
    }
    if ($script:CriticalNames -contains $lower) {
        return "「$($Info.Name)`"is a Windows critical system process that may lead to system instability, write-off or blue screen ending"
    }
    if ($lower -eq 'explorer') {
        return '"Explorer" is a Windows resource manager (desktops, taskbars, start menus all depend on it), and the desktop disappears after the end.'
    }
    if ($Ancestors -and $Ancestors.ContainsKey([int]$Info.Id)) {
        if ($lower -eq 'electron' -or $lower -eq 'plugin workbench') {
            return 'This is the plug-in platform itself.'
        }
        return 'This is the process that is running this action (the workstation    command line    this script) and ending it will interrupt the current action.'
    }
    return $null
}

<# PID 4 占用 80 / 443 时的说明 #>
function Write-HttpSysHint([int]$Port) {
    Write-Host ''
    Write-Host "Note: Port $Port Used by PID 4 (System), usually Windows owns HTTP services (http.sys),"
    Write-Host '      Common sources: IIS (World Wide Web Release Service), SQL Server Reporting Services,'
    Write-Host '      Web Deployment Agent Service (MsDepSvc), BranchCache, work folders, etc.'
    Write-Host 'Orientation:'
    Write-Host '  Open command line as administrator and execute netsh http show server to see which program registered the port'
    Write-Host '  2. Discontinue the corresponding service in the Service, e.g. World Wide Web Publishing Service'
    Write-Host '  3. Or change your development server to one port.'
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
            $e.Message -match 'Access is denied|\u62d2\u7edd\u8bbf\u95ee|denied') {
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
            'ok'     { Write-Ok "Closed $label"; $okCount++ }
            'gone'   { Write-Ok "$label Quited"; $okCount++ }
            'denied' { Write-Fail "No permission to end. $label, run the workstation as a manager and try again" $script:LastStopError }
            default  { Write-Fail "End $label Failed" $script:LastStopError }
        }
    }
    return $okCount
}

<# 确认框里的一段进程描述 #>
function Format-ProcForConfirm($Info, [switch]$WithCommandLine) {
    $s = "• $($Info.Name)（PID $($Info.Id)）"
    if ($Info.Path) { $s += "`n   Path:$($Info.Path)" }
    if ($WithCommandLine -and $Info.CommandLine) { $s += "`n   Command Line:$(Limit-Text $Info.CommandLine 300)" }
    return $s
}
