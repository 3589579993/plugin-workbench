<#
AI 助手启动器（Windows PowerShell 版）
---------------------------------------------------------------
用法：
  powershell -NoProfile -ExecutionPolicy Bypass -File open-ai.ps1 <模型名>
      可选参数：-DryRun  只打印计划，不弹窗/不下载/不启动
                -Missing 假装本机什么都没装（测试用）
                -Choice install|page|cli|web|cancel  跳过弹窗直接选

为什么不用 Node：
  普通用户的电脑上不一定装了 Node.js。如果启动器本身要用 node 跑，
  “没装 AI 时引导安装”就会先卡在“没装 Node”上。PowerShell 是
  Windows 10/11 自带的，所以这里完全不需要 Node。

点击按钮后的顺序：
  1. 本机已装桌面版 → 直接打开桌面版；
  2. 本机已装命令行版 → 新窗口启动命令行版；
  3. 都没装 → 弹窗让用户选：
       · 自动下载安装包到「下载」并启动安装（有官方直链的模型）
       · 打开官方下载页
       · 安装命令行版（本机有 npm 时）
       · 先用网页版
       · 取消
#>

param(
  [Parameter(Position = 0)][string]$Model = '',
  [switch]$DryRun,
  [switch]$Missing,
  [string]$Choice = ''
)

$ErrorActionPreference = 'Stop'

try {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  $OutputEncoding = [System.Text.Encoding]::UTF8
} catch { }

function Write-Line([string]$Text = '') {
  [Console]::Out.WriteLine($Text)
}

$NodeDownload = 'https://nodejs.org/en/download'

# 每个模型的资料。InstallerUrl 必须是**官方**安装包直链；
# 拿不到可靠直链的就留空，改为打开官方下载页，不编造地址。
$Models = [ordered]@{
  claude = @{
    Label        = 'Claude (Anthropic)'
    Cli          = @('claude')
    CliPkg       = '@anthropic-ai/claude-code'
    AppMatch     = 'Claude'
    InstallerUrl = 'https://storage.googleapis.com/osprey-downloads-c02f6a0d-347c-492b-a752-3e0651722e97/nest-win-x64/Claude-Setup-x64.exe'
    InstallerFile = 'Claude-Setup-x64.exe'
    Url          = 'https://claude.ai/new'
    DownloadUrl  = 'https://claude.ai/download'
  }
  deepseek = @{
    Label        = 'DeepSeek'
    Cli          = @('deepseek')
    CliPkg       = $null
    AppMatch     = 'DeepSeek'
    InstallerUrl = $null
    InstallerFile = $null
    Url          = 'https://chat.deepseek.com/'
    DownloadUrl  = 'https://www.deepseek.com/'
  }
  gemini = @{
    Label        = 'Gemini (Google)'
    Cli          = @('gemini')
    CliPkg       = '@google/gemini-cli'
    AppMatch     = 'Gemini'
    InstallerUrl = $null
    InstallerFile = $null
    Url          = 'https://gemini.google.com/app'
    DownloadUrl  = 'https://github.com/google-gemini/gemini-cli'
  }
  doubao = @{
    Label        = 'Doubao (ByteDance)'
    Cli          = @('doubao')
    CliPkg       = $null
    AppMatch     = '\u8c46\u5305|Doubao'
    InstallerUrl = $null
    InstallerFile = $null
    Url          = 'https://www.doubao.com/chat/'
    DownloadUrl  = 'https://www.doubao.com/download'
  }
  chatgpt = @{
    Label        = 'ChatGPT (OpenAI)'
    Cli          = @('codex', 'chatgpt')
    CliPkg       = '@openai/codex'
    AppMatch     = 'ChatGPT|Codex'
    InstallerUrl = $null
    InstallerFile = $null
    Url          = 'https://chatgpt.com/'
    DownloadUrl  = 'https://openai.com/chatgpt/download/'
  }
  qwen = @{
    Label        = 'Qwen (Alibaba)'
    Cli          = @('qwen')
    CliPkg       = '@qwen-code/qwen-code'
    AppMatch     = '\u901a\u4e49|\u5343\u95ee|Qwen'
    InstallerUrl = $null
    InstallerFile = $null
    Url          = 'https://tongyi.aliyun.com/qianwen/'
    DownloadUrl  = 'https://tongyi.aliyun.com/qianwen/'
  }
}

$script:StartAppsCache = $null

function Get-InstalledApps {
  if ($null -ne $script:StartAppsCache) { return $script:StartAppsCache }
  $script:StartAppsCache = @()
  try {
    $script:StartAppsCache = @(Get-StartApps -ErrorAction Stop | Where-Object { $_.Name -and $_.AppID })
  } catch {
    $script:StartAppsCache = @()
  }
  return $script:StartAppsCache
}

function Find-DesktopApp($m) {
  foreach ($app in (Get-InstalledApps)) {
    if ($app.Name -match $m.AppMatch) { return $app }
  }
  return $null
}

function Find-Cli($m) {
  foreach ($name in $m.Cli) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($cmd) { return $cmd }
  }
  return $null
}

function Get-Npm {
  return (Get-Command npm -ErrorAction SilentlyContinue | Select-Object -First 1)
}

function Start-DesktopApp($app) {
  Start-Process -FilePath 'explorer.exe' -ArgumentList ('shell:AppsFolder\' + $app.AppID) | Out-Null
}

function Start-Cli($cli) {
  $path = [string]$cli.Source
  Start-Process -FilePath 'cmd.exe' -ArgumentList '/k', ('"' + $path + '"') | Out-Null
}

function Open-Url([string]$url) {
  if (-not $url) { return }
  Start-Process $url | Out-Null
}

function Show-InstallDialog($m, $options, [string]$detail) {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing

  $form = New-Object System.Windows.Forms.Form
  $form.Text = 'AI Assistant... ' + $m.Label
  $form.ClientSize = New-Object System.Drawing.Size(620, 360)
  $form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::FixedDialog
  $form.MaximizeBox = $false
  $form.MinimizeBox = $false
  $form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
  $form.TopMost = $true
  $form.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 9)

  $title = New-Object System.Windows.Forms.Label
  $title.Text = 'Not found on this machine. ' + $m.Label
  $title.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 11, [System.Drawing.FontStyle]::Bold)
  $title.SetBounds(20, 18, 580, 28)
  $form.Controls.Add($title)

  $body = New-Object System.Windows.Forms.Label
  $body.Text = $detail
  $body.AutoSize = $false
  $body.SetBounds(20, 54, 580, 184)
  $form.Controls.Add($body)

  $script:DialogChoice = ''
  $cancelButton = $null
  $defaultButton = $null
  $x = 20
  $y = 250
  foreach ($opt in $options) {
    $btn = New-Object System.Windows.Forms.Button
    $btn.Text = [string]$opt.Text
    $btn.Tag = [string]$opt.Key
    $btn.SetBounds($x, $y, 138, 36)
    if ($opt.Primary) {
      $btn.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 9, [System.Drawing.FontStyle]::Bold)
      $defaultButton = $btn
    }
    $btn.Add_Click({
      $script:DialogChoice = [string]$this.Tag
      $form.Close()
    })
    $form.Controls.Add($btn)
    if ($opt.Key -eq 'cancel') { $cancelButton = $btn }
    $x += 146
    if ($x -gt 600) { $x = 20; $y += 44 }
  }
  if ($defaultButton) { $form.AcceptButton = $defaultButton }
  if ($cancelButton) { $form.CancelButton = $cancelButton }

  [void]$form.ShowDialog()
  $form.Dispose()
  return $script:DialogChoice
}

function Build-Detail($m, [bool]$hasInstaller, [bool]$hasNpm) {
  $lines = New-Object System.Collections.Generic.List[string]
  $lines.Add('We haven''t found it on this computer yet. ' + $m.Label + '。')
  $lines.Add('')
  if ($hasInstaller) {
    $lines.Add('"Auto Download and Install": Download the installation package from the official address to the "Down" folder and start the installation program.')
    $lines.Add('Once the installation is complete, back to the workstation, and this button is called again, it opens directly.')
  } else {
    $lines.Add('Open the Official Download Page: Open the Official Page with a Browser and use the Page Tip ' + $m.Label + ' Put it on the computer.')
  }
  if ($m.CliPkg -and $hasNpm) {
    $lines.Add('')
    $lines.Add('Install command line: install with npm ' + $m.CliPkg + 'It''s for people who like to use it in the terminal.')
  } elseif ($m.CliPkg) {
    $lines.Add('')
    $lines.Add('(There is no npm on this machine; if you need a command line, you will be downloaded from Node.js)')
  }
  $lines.Add('')
  $lines.Add('Web version:' + $m.Url)
  return ($lines -join "`r`n")
}

function Save-Installer($m) {
  $dir = Join-Path $env:USERPROFILE 'Downloads'
  if (-not (Test-Path -LiteralPath $dir)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
  }
  $out = Join-Path $dir $m.InstallerFile
  $tmp = $out + '.part'
  if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }

  Write-Line ('  Organisation:' + $m.InstallerUrl)
  Write-Line ('  Save to:' + $out)

  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $req = [Net.HttpWebRequest]::Create([string]$m.InstallerUrl)
  $req.UserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) PluginWorkbench-AIAssistant/1.2'
  $req.Timeout = 30000
  $req.ReadWriteTimeout = 60000

  $resp = $null
  $total = [int64]0
  $done = [int64]0
  try {
    $resp = $req.GetResponse()
    $total = [int64]$resp.ContentLength
    $inStream = $resp.GetResponseStream()
    $outStream = [System.IO.File]::Create($tmp)
    try {
      $buf = New-Object byte[] 81920
      $last = [DateTime]::UtcNow
      while (($n = $inStream.Read($buf, 0, $buf.Length)) -gt 0) {
        $outStream.Write($buf, 0, $n)
        $done += $n
        $now = [DateTime]::UtcNow
        if (($now - $last).TotalMilliseconds -ge 800) {
          $last = $now
          if ($total -gt 0) {
            $pct = [Math]::Floor($done * 100 / $total)
            [Console]::Out.Write(("`r  Downloaded {0:N1} MB / {1:N1} MB ({2}%)" -f ($done / 1MB), ($total / 1MB), $pct))
          } else {
            [Console]::Out.Write(("`r  Downloaded {0:N1} MB" -f ($done / 1MB)))
          }
        }
      }
    } finally {
      $outStream.Dispose()
      $inStream.Dispose()
    }
  } finally {
    if ($resp) { $resp.Dispose() }
  }

  [Console]::Out.WriteLine('')
  if ($total -gt 0 -and $done -ne $total) {
    throw ('Download incomplete:' + $done + '/' + $total + ' Bytes')
  }
  if ((Get-Item -LiteralPath $tmp).Length -lt 1MB) {
    throw 'The downloads are too small. Maybe they''re not installed.'
  }
  Move-Item -LiteralPath $tmp -Destination $out -Force
  Write-Line ('  Download completed:' + $out)
  return $out
}

function Show-Signature([string]$file) {
  try {
    $sig = Get-AuthenticodeSignature -FilePath $file
    $subject = ''
    if ($sig.SignerCertificate) { $subject = $sig.SignerCertificate.Subject }
    Write-Line ('  Digital signature:' + $sig.Status + $(if ($subject) { ' / ' + $subject } else { '' }))
  } catch { }
}

function Install-Cli($m, $npm) {
  if (-not $npm) {
    Write-Line ('  Nopm is not available. Open Node.js download page first:' + $NodeDownload)
    Open-Url $NodeDownload
    return
  }
  $line = 'chcp 65001 >nul & npm install -g ' + $m.CliPkg + ' & Echo. & & echo installed. Please return to the workstation for another call ' + $m.Label + '。'
  Write-Line ('  Installing new window: npm install-g ' + $m.CliPkg)
  Write-Line '  Once the installation is complete, back to the workstation, and just click this button again.'
  Start-Process -FilePath 'cmd.exe' -ArgumentList '/k', $line | Out-Null
}

function Invoke-Install($m) {
  if (-not $m.InstallerUrl) {
    Write-Line ('  This model does not have an official installation package that can be downloaded automatically. Instead, it opens the download page:' + $m.DownloadUrl)
    Open-Url $m.DownloadUrl
    return
  }
  Write-Line '  Downloading installation package from official address...'
  try {
    $file = Save-Installer $m
    Show-Signature $file
    Write-Line '  Launching installation program...'
    Start-Process -FilePath $file | Out-Null
    Write-Line '  The installation program has been started. Once you have completed the reminder, you can open it directly when you return to the workstation again.'
  } catch {
    Write-Line ('  Autodown failed:' + $_.Exception.Message)
    Write-Line ('  Replaced by opening the official download page:' + $m.DownloadUrl)
    Open-Url $m.DownloadUrl
  }
}

function Get-StateText($m) {
  $app = Find-DesktopApp $m
  if ($app) { return 'Desktop:' + $app.Name }
  $cli = Find-Cli $m
  if ($cli) { return 'Command line:' + $cli.Source }
  return 'Not installed'
}

# ── 入口 ────────────────────────────────────────────────────────
$key = [string]$Model
if ($key -eq '') { $key = 'list' }
$key = $key.ToLowerInvariant()

if ($key -eq 'list') {
  foreach ($k in $Models.Keys) {
    $m = $Models[$k]
    $state = Get-StateText $m
    $pkg = if ($m.CliPkg) { '   npm: ' + $m.CliPkg } else { '' }
    Write-Line ($k.PadRight(9) + ' ' + $m.Label + '   ' + $state + $pkg)
  }
  exit 0
}

$m = $Models[$key]
if (-not $m) {
  [Console]::Error.WriteLine('Unknown model: ' + $Model)
  [Console]::Error.WriteLine('Available:' + (($Models.Keys) -join ', '))
  exit 1
}

Write-Line ('▸ ' + $m.Label)

$app = $null
$cli = $null
if (-not $Missing) {
  $app = Find-DesktopApp $m
  $cli = Find-Cli $m
}

if ($app) {
  Write-Line ('  Desktop version installed on this machine:' + $app.Name + '（' + $app.AppID + '）')
  if ($DryRun) {
    Write-Line '  Opens the desktop version directly.'
    Write-Line '(dry-run: No real start)'
    exit 0
  }
  Start-DesktopApp $app
  Write-Line '  Open.'
  exit 0
}

if ($cli) {
  Write-Line ('  This machine has installed command lines:' + $cli.Source)
  if ($DryRun) {
    Write-Line '  Starts the command line in the new window.'
    Write-Line '(dry-run: No real start)'
    exit 0
  }
  Write-Line '  Starting with new window...'
  Start-Cli $cli
  exit 0
}

Write-Line ('  This machine is not installed ' + $m.Label + $(if ($Missing) { '(simulation)' } else { '' }) + '。')

$npm = Get-Npm
$hasNpm = [bool]$npm

$options = New-Object System.Collections.Generic.List[object]
if ($m.InstallerUrl) {
  $options.Add(@{ Key = 'install'; Text = 'Download and install automatically'; Primary = $true })
} else {
  $options.Add(@{ Key = 'page'; Text = 'Open the official download page'; Primary = $true })
}
if ($m.InstallerUrl) {
  $options.Add(@{ Key = 'page'; Text = 'Open the official download page'; Primary = $false })
}
if ($m.CliPkg) {
  $options.Add(@{ Key = 'cli'; Text = 'Install the CLI'; Primary = $false })
}
$options.Add(@{ Key = 'web'; Text = 'Use the web page first.'; Primary = $false })
$options.Add(@{ Key = 'cancel'; Text = 'Cancel'; Primary = $false })

$detail = Build-Detail $m ([bool]$m.InstallerUrl) $hasNpm

if ($DryRun) {
  Write-Line '  Options:'
  foreach ($opt in $options) { Write-Line ('    · ' + $opt.Text) }
  if ($Choice) {
    $chosen = ([string]$Choice).ToLowerInvariant()
    $plan = switch ($chosen) {
      'install' {
        if ($m.InstallerUrl) { 'Download and install automatically: ' + $m.InstallerUrl }
        else { 'Open the official download page: ' + $m.DownloadUrl }
      }
      'page' { 'Open the official download page: ' + $m.DownloadUrl }
      'cli' {
        if (-not $m.CliPkg) { 'This model has no command line.' }
        elseif ($hasNpm) { 'Install command line: npm install-g ' + $m.CliPkg }
        else { 'Open Node.js download page:' + $NodeDownload }
      }
      'web' { 'Open the web app: ' + $m.Url }
      default { 'Cancel' }
    }
    Write-Line ('  Selected: ' + $plan)
  }
  if ($m.InstallerUrl) {
    Write-Line ('  Automatic download:' + $m.InstallerUrl)
    Write-Line ('  Save to:' + (Join-Path (Join-Path $env:USERPROFILE 'Downloads') $m.InstallerFile))
  }
  Write-Line ('  Official download page:' + $m.DownloadUrl)
  Write-Line ('  Web version:' + $m.Url)
  Write-Line ('  Command line:' + $(if ($m.CliPkg) { $m.CliPkg } else { '(none)' }) + '   npm：' + $(if ($hasNpm) { 'Available' } else { 'Not installed' }))
  Write-Line '(dry-run: No real window pops, downloads or starts)'
  exit 0
}

$action = $Choice
if (-not $action) {
  $action = Show-InstallDialog $m $options $detail
}
if (-not $action) { $action = 'cancel' }
$action = ([string]$action).ToLowerInvariant()

switch ($action) {
  'install' {
    Invoke-Install $m
  }
  'page' {
    Write-Line ('  Open the official download page: ' + $m.DownloadUrl)
    Open-Url $m.DownloadUrl
  }
  'cli' {
    Install-Cli $m $npm
  }
  'web' {
    Write-Line ('  Open the web app: ' + $m.Url)
    Open-Url $m.Url
  }
  default {
    Write-Line '  Cancelled.'
  }
}

exit 0
