# =====================================================================
#  project-lib.ps1 —— 开发者面板专用函数（当前项目、git、包管理器）
#  依赖 common.ps1（先 . common.ps1 再 . project-lib.ps1）
# =====================================================================

$script:ProjectFile = Join-Path (Get-PluginDataDir 'dev-panel') 'project.txt'

# 外部程序的环境：
#  · GIT_TERMINAL_PROMPT=0：git 需要在命令行里输用户名密码时直接失败，而不是卡住
#    （输出区没有输入通道；Git Credential Manager 的登录窗口不受影响）
#  · NO_COLOR / FORCE_COLOR=0：关掉彩色输出，否则输出区会出现 [32m 这类乱码
$env:GIT_TERMINAL_PROMPT = '0'
$env:NO_COLOR = '1'
$env:FORCE_COLOR = '0'
$env:npm_config_color = 'false'

$script:GitHint  = '没有找到 git。请先安装 Git for Windows：https://git-scm.com/download/win ，安装后重启工作台。'
$script:NodeHint = '没有找到 Node.js。请先安装：https://nodejs.org/zh-cn （建议 LTS 版本），安装后重启工作台。'

<# 读取保存的项目路径（不检查是否存在）；没有返回 $null #>
function Get-SavedProject {
    $t = Read-TextFile $script:ProjectFile
    if ($null -eq $t) { return $null }
    $t = $t.Trim()
    if (-not $t) { return $null }
    return $t
}

<#
  取当前项目：没选 / 已不存在 → [失败] 并退出 1；
  否则输出第一行「项目：<路径>」，并切换到项目目录（之后调用的 git / npm 都在这里执行）。
#>
function Get-CurrentProject {
    $p = Get-SavedProject
    if (-not $p) { Exit-Fail '还没有选择项目，请先点「选择项目文件夹」' }
    if (-not (Test-Path -LiteralPath $p -PathType Container)) { Exit-Fail "项目文件夹不存在了：$p，请重新选择" }
    Write-Host "项目：$p"
    Set-Location -LiteralPath $p
    return $p
}

# ── git ───────────────────────────────────────────────────────────
function Test-HasGit { return [bool](Get-Command git -ErrorAction SilentlyContinue) }
function Require-Git { [void](Require-Command git $script:GitHint) }

<# 运行 git（输出实时转给宿主），返回退出码 #>
function Git-Run([string[]]$GitArgs) {
    return Invoke-Native { git -c core.quotepath=false -c color.ui=never @GitArgs }
}

<# 运行 git 并取回输出各行（之后可读 $LASTEXITCODE） #>
function Git-Lines([string[]]$GitArgs) {
    return @(Get-NativeOutput { git -c core.quotepath=false -c color.ui=never @GitArgs })
}

<# 运行 git 取回第一行文字（失败返回 $null） #>
function Git-Value([string[]]$GitArgs) {
    $lines = @(Git-Lines $GitArgs)
    if ($LASTEXITCODE -ne 0 -or $lines.Count -eq 0) { return $null }
    return ([string]$lines[0]).Trim()
}

function Test-GitRepo { return ((Test-HasGit) -and (Git-Value @('rev-parse', '--is-inside-work-tree')) -eq 'true') }

<# git 类动作的前置检查：装了 git、而且当前项目是 git 仓库 #>
function Assert-GitRepo {
    Require-Git
    if (-not (Test-GitRepo)) { Exit-Fail '当前项目不是 git 仓库' '' '可以在终端里执行 git init 初始化，或者重新选择项目文件夹' }
}

<# 当前分支名；分离头指针时返回 $null #>
function Get-GitBranch {
    $b = Git-Value @('branch', '--show-current')
    if ($b) { return $b }
    $b = Git-Value @('rev-parse', '--abbrev-ref', 'HEAD')   # 旧版 git 没有 --show-current
    if ($b -and $b -ne 'HEAD') { return $b }
    return $null
}

<# 上游分支（如 origin/main）；没有设置返回 $null。注意 @{u} 必须加引号 #>
function Get-GitUpstream { return (Git-Value @('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}')) }

<# 未提交改动（git status --porcelain 的各行） #>
function Get-GitChanges { return @(Git-Lines @('status', '--porcelain') | Where-Object { $_ }) }

<# 把 porcelain 行变成「状态 文件」的易读形式 #>
function Format-GitChange([string]$Line) {
    $code = $Line.Substring(0, 2)
    $file = $Line.Substring(3)
    $kind = switch -regex ($code) {
        '^\?\?' { '新文件'; break }
        'U|AA|DD' { '冲突'; break }
        'R' { '重命名'; break }
        'A' { '新增'; break }
        'D' { '删除'; break }
        'M' { '修改'; break }
        default { $code.Trim() }
    }
    return "  [$kind] $file"
}

<# 打印改动列表（最多 Max 条） #>
function Write-GitChanges($Changes, [int]$Max = 30) {
    $Changes | Select-Object -First $Max | ForEach-Object { Write-Host (Format-GitChange $_) }
    if ($Changes.Count -gt $Max) { Write-Host "  … 共 $($Changes.Count) 个文件，只显示前 $Max 个" }
}

# ── Node / 包管理器 ───────────────────────────────────────────────
<# 读 package.json；没有返回 $null；格式错误时警告并返回 $null #>
function Read-PackageJson {
    $f = Join-Path (Get-Location).Path 'package.json'
    $t = Read-TextFile $f
    if ($null -eq $t) { return $null }
    try { return ($t | ConvertFrom-Json) }
    catch { Write-Warn 'package.json 格式有误，无法读取' ; Write-Host "  详情：$($_.Exception.Message)"; return $null }
}

<# package.json 里的 scripts，返回 [名称, 命令] 对象数组 #>
function Get-PackageScripts($Pkg) {
    if (-not $Pkg -or -not $Pkg.scripts) { return @() }
    return @($Pkg.scripts.PSObject.Properties | ForEach-Object { [pscustomobject]@{ 脚本 = $_.Name; 命令 = [string]$_.Value } })
}

function Test-PackageScript($Pkg, [string]$Name) {
    return [bool](Get-PackageScripts $Pkg | Where-Object { $_.脚本 -eq $Name })
}

<# 按锁文件识别包管理器：返回 @{ Name; Reason } #>
function Get-PackageManager {
    $dir = (Get-Location).Path
    if (Test-Path -LiteralPath (Join-Path $dir 'pnpm-lock.yaml')) { return @{ Name = 'pnpm'; Reason = '发现 pnpm-lock.yaml' } }
    if (Test-Path -LiteralPath (Join-Path $dir 'yarn.lock'))      { return @{ Name = 'yarn'; Reason = '发现 yarn.lock' } }
    if (Test-Path -LiteralPath (Join-Path $dir 'package-lock.json')) { return @{ Name = 'npm'; Reason = '发现 package-lock.json' } }
    return @{ Name = 'npm'; Reason = '没有锁文件，默认使用 npm' }
}

<# 检查 node 和包管理器是否已安装；返回可执行的命令名（如 npm.cmd） #>
function Require-PackageManager([string]$Name) {
    [void](Require-Command node $script:NodeHint)
    $hint = switch ($Name) {
        'pnpm'  { '没有找到 pnpm。可以在终端执行  npm install -g pnpm  安装（或 corepack enable），然后重启工作台。' }
        'yarn'  { '没有找到 yarn。可以在终端执行  npm install -g yarn  安装（或 corepack enable），然后重启工作台。' }
        default { '没有找到 npm。npm 随 Node.js 一起安装，请重新安装 Node.js：https://nodejs.org/zh-cn' }
    }
    # 优先用 .cmd：避免 npm.ps1 之类的脚本受执行策略影响
    $c = Get-Command "$Name.cmd" -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $c) { $c = Get-Command $Name -ErrorAction SilentlyContinue | Select-Object -First 1 }
    if (-not $c) { Exit-Fail $hint }
    return $c.Source
}

<# 需要 package.json 的动作：没有就说明并退出 1 #>
function Require-PackageJson([string]$What) {
    if (-not (Test-Path -LiteralPath (Join-Path (Get-Location).Path 'package.json'))) {
        Exit-Fail "项目里没有 package.json，这不是一个 Node.js 项目，无法$What" '' '如果项目在子文件夹里，请用「选择项目文件夹」重新选到含 package.json 的那一层'
    }
    $pkg = Read-PackageJson
    if (-not $pkg) { exit 1 }
    return $pkg
}
