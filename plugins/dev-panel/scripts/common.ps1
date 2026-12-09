# =====================================================================
#  common.ps1 —— 内置插件公共函数（弹窗 / 输出格式 / 外部程序 / 插件数据）
#  每个内置插件包里都有一份**完全相同**的副本（包要能单独分发，不能互相引用）；
#  test/builtin-plugins.test.js 会检查各份副本是否一致——改一份就要同步改全部。
#
#  用法（每个动作脚本开头）：
#      . "$PSScriptRoot\common.ps1"
#      Invoke-Main {
#          ...脚本主体...
#      }
#
#  约定（插件需求文档 §2）：
#    · 文件保存为 UTF-8 带 BOM（PowerShell 5.1 才能正确读中文）
#    · 退出码 0 = 成功（用户在弹窗里点取消也算 0，输出「（已取消）」）；1 = 失败
#    · 行首：== 标题 ==  /  [OK]  /  [警告]  /  [失败]  /  结论：
# =====================================================================

# ── 编码与基本设置 ──────────────────────────────────────────────────
# 用不带 BOM 的 UTF-8：带 BOM 的编码对象在输出被重定向时可能在开头多写出一个 BOM。
$script:Utf8NoBom = New-Object System.Text.UTF8Encoding $false
[Console]::OutputEncoding = $script:Utf8NoBom   # 我们写给宿主的输出、以及读外部程序输出时的解码
$OutputEncoding = $script:Utf8NoBom             # PowerShell 通过管道写给外部程序的编码
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'        # 进度条在只读输出区里没有意义

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

# ── 输出格式 ───────────────────────────────────────────────────────
function Write-Section([string]$Title) { Write-Host ''; Write-Host "== $Title ==" }
function Write-Ok([string]$Text)       { Write-Host "[OK] $Text" }
function Write-Warn([string]$Text)     { Write-Host "[Warning] $Text" }
<# Detail：原始错误信息；Hint：建议怎么办 #>
function Write-Fail([string]$Text, [string]$Detail, [string]$Hint) {
    Write-Host "[Failure] $Text"
    if ($Hint)   { Write-Host "  Recommendations:$Hint" }
    if ($Detail) { Write-Host "  Details:$Detail" }
}
function Write-Conclusion([string]$Text) { Write-Host "Conclusions:$Text" }

<# 用户取消：输出「（已取消）」并以 0 退出 #>
function Exit-Cancelled { Write-Host '(Cancelled)'; exit 0 }

<# 失败：输出 [失败] 行并以 1 退出 #>
function Exit-Fail([string]$Text, [string]$Detail, [string]$Hint) { Write-Fail $Text $Detail $Hint; exit 1 }

<# 表格输出：用宽输出避免被截断。用法：$rows | Write-Table #>
function Write-Table {
    param([Parameter(ValueFromPipeline = $true)] $InputObject)
    begin   { $items = New-Object System.Collections.ArrayList }
    process { if ($null -ne $InputObject) { [void]$items.Add($InputObject) } }
    end {
        if ($items.Count -gt 0) {
            $text = ($items | Format-Table -AutoSize -Wrap | Out-String -Width 200)
            Write-Host $text.Trim("`r", "`n")
        }
    }
}

<# 把过长的文字截断，末尾加「…」 #>
function Limit-Text([string]$Text, [int]$Max = 120) {
    if ($null -eq $Text) { return '' }
    $t = ($Text -replace '\s+', ' ').Trim()
    if ($t.Length -le $Max) { return $t }
    return $t.Substring(0, $Max - 1) + '…'
}

<#
  脚本主体包装：未捕获的异常翻译成中文 [失败] 行（原始信息放在「详情」里），退出码 1。
  主体里的 exit 照常生效（exit 不会被 catch 拦下）。
#>
function Invoke-Main([scriptblock]$Body) {
    try {
        . $Body
        exit 0
    } catch {
        $msg = $_.Exception.Message
        Write-Host '[failed] An unexpected error occurred while the script was running, the action was not completed.'
        Write-Host "  Details:$msg"
        if ($_.InvocationInfo -and $_.InvocationInfo.ScriptLineNumber) {
            $file = Split-Path -Leaf $_.InvocationInfo.ScriptName
            Write-Host "  Organisation:$file Rule $($_.InvocationInfo.ScriptLineNumber) Okay."
        }
        exit 1
    }
}

# ── 外部程序 ───────────────────────────────────────────────────────
<#
  调用外部程序（git / npm / node …）并把输出实时转给宿主，返回退出码。
  为什么要包一层：外部程序常把进度信息写到 stderr；PowerShell 5.1 在
  $ErrorActionPreference='Stop' 下可能把它当成异常直接中断脚本。这里临时改为 Continue，
  stdout 逐行转出（实时），stderr 不重定向、直接进宿主的 stderr。
  用法：$code = Invoke-Native { git -C $p status -sb }
#>
function Invoke-Native([scriptblock]$Command) {
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $Command | Out-Host
        return $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prev
    }
}

<#
  调用外部程序并取回 stdout 的各行（stderr 丢弃）。之后可读 $LASTEXITCODE。
  用法：$lines = @(Get-NativeOutput { git -C $p status --porcelain })
#>
function Get-NativeOutput([scriptblock]$Command) {
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $out = & $Command 2>$null
        return $out
    } finally {
        $ErrorActionPreference = $prev
    }
}

<# 检查外部程序是否存在；不存在就输出中文说明并以 1 退出。返回命令信息。 #>
function Require-Command([string]$Name, [string]$Hint) {
    $c = Get-Command $Name -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $c) { Exit-Fail $Hint }
    return $c
}

# ── 弹窗（全部置顶，避免被工作台窗口挡住、让用户以为卡住了）──────────
$script:UiFont = New-Object System.Drawing.Font('Microsoft YaHei UI', 9)

function New-Point([int]$X, [int]$Y) { New-Object System.Drawing.Point($X, $Y) }
function New-Size([int]$W, [int]$H)  { New-Object System.Drawing.Size($W, $H) }

<# 一个看不见的置顶窗体，作为系统对话框的 owner，让对话框显示在最前面 #>
function New-TopOwner {
    $f = New-Object System.Windows.Forms.Form
    $f.TopMost = $true
    $f.ShowInTaskbar = $false
    $f.FormBorderStyle = 'None'
    $f.Opacity = 0
    $f.StartPosition = 'CenterScreen'
    $f.Size = New-Size 1 1
    $f.Show()
    $f.Activate()
    return $f
}

<# 输入框：返回输入的文字；点取消/关闭返回 $null #>
function Ask-Text([string]$Prompt, [string]$Default = '', [string]$Title = 'Please enter') {
    $form = New-Object System.Windows.Forms.Form
    $form.Text = $Title
    $form.Font = $script:UiFont
    $form.TopMost = $true
    $form.StartPosition = 'CenterScreen'
    $form.FormBorderStyle = 'FixedDialog'
    $form.MaximizeBox = $false
    $form.MinimizeBox = $false
    $form.ShowInTaskbar = $true
    $form.AutoScaleMode = 'Font'
    $form.ClientSize = New-Size 440 160

    $label = New-Object System.Windows.Forms.Label
    $label.Text = $Prompt
    $label.Location = New-Point 14 12
    $label.Size = New-Size 412 58

    $box = New-Object System.Windows.Forms.TextBox
    $box.Text = $Default
    $box.Location = New-Point 14 76
    $box.Size = New-Size 412 26

    $ok = New-Object System.Windows.Forms.Button
    $ok.Text = 'OK'
    $ok.DialogResult = [System.Windows.Forms.DialogResult]::OK
    $ok.Location = New-Point 252 116
    $ok.Size = New-Size 82 30

    $cancel = New-Object System.Windows.Forms.Button
    $cancel.Text = 'Cancel'
    $cancel.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
    $cancel.Location = New-Point 344 116
    $cancel.Size = New-Size 82 30

    $form.Controls.AddRange(@($label, $box, $ok, $cancel))
    $form.AcceptButton = $ok
    $form.CancelButton = $cancel
    $form.Add_Shown({ $form.Activate(); $box.SelectAll(); $box.Focus() })

    $result = $form.ShowDialog()
    $text = $box.Text
    $form.Dispose()
    if ($result -ne [System.Windows.Forms.DialogResult]::OK) { return $null }
    return $text
}

<# 输入一个整数，范围 [Min, Max]；输错就提示后重新输入；取消返回 $null #>
function Ask-Int([string]$Prompt, [long]$Min, [long]$Max, [string]$Title = 'Please enter a number.') {
    $default = ''
    while ($true) {
        $t = Ask-Text $Prompt $default $Title
        if ($null -eq $t) { return $null }
        $t = $t.Trim()
        $n = 0L
        if ($t -match '^\d+$' -and [long]::TryParse($t, [ref]$n) -and $n -ge $Min -and $n -le $Max) {
            return $n
        }
        Write-Warn "Invalid input:$t* Yes, I do * $Min–$Max Integer between %1 and %1"
        Show-Message "「$t* Not a valid input.`n`nPlease enter $Min–$Max The integer between them." 'Input Invalid' 'Warning'
        $default = $t
    }
}

<# 确认框（是/否），默认选中「否」；返回 $true / $false #>
function Ask-YesNo([string]$Title, [string]$Message) {
    $owner = New-TopOwner
    try {
        $r = [System.Windows.Forms.MessageBox]::Show($owner, $Message, $Title,
            [System.Windows.Forms.MessageBoxButtons]::YesNo,
            [System.Windows.Forms.MessageBoxIcon]::Question,
            [System.Windows.Forms.MessageBoxDefaultButton]::Button2)
        return ($r -eq [System.Windows.Forms.DialogResult]::Yes)
    } finally {
        $owner.Dispose()
    }
}

<# 提示框（只有「确定」）。Icon：Information / Warning / Error #>
function Show-Message([string]$Message, [string]$Title = 'Hints', [string]$Icon = 'Information') {
    $owner = New-TopOwner
    try {
        [void][System.Windows.Forms.MessageBox]::Show($owner, $Message, $Title,
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::$Icon)
    } finally {
        $owner.Dispose()
    }
}

<# 选文件夹：返回绝对路径；取消返回 $null #>
function Pick-Folder([string]$Prompt, [string]$Initial = '') {
    $owner = New-TopOwner
    $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
    try {
        $dlg.Description = $Prompt
        $dlg.ShowNewFolderButton = $false
        if ($Initial -and (Test-Path -LiteralPath $Initial -PathType Container)) { $dlg.SelectedPath = $Initial }
        if ($dlg.ShowDialog($owner) -ne [System.Windows.Forms.DialogResult]::OK) { return $null }
        return $dlg.SelectedPath
    } finally {
        $dlg.Dispose()
        $owner.Dispose()
    }
}

# ── 插件数据目录（插件需求文档 §2.7）──────────────────────────────
<# %APPDATA%\可插件化工作台\plugin-data\<插件 id>\，不存在就创建 #>
function Get-PluginDataDir([string]$PluginId) {
    $dir = Join-Path $env:APPDATA ('Pluginable Workstation\plugin-data\' + $PluginId)
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    return $dir
}

<# 读文本文件（自动识别 BOM，默认 UTF-8）；文件不存在返回 $null #>
function Read-TextFile([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
    return [System.IO.File]::ReadAllText($Path)
}

<# 写文本文件：UTF-8 不带 BOM #>
function Write-Utf8NoBom([string]$Path, [string]$Text) {
    [System.IO.File]::WriteAllText($Path, $Text, $script:Utf8NoBom)
}
