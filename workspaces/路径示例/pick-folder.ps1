# 演示「路径由脚本自己问用户」的写法（工作台不参与选路径）
# 工作台只负责：站在本工作区包目录里把这个脚本启动起来。
# 于是脚本能用相对路径找到同包的文件，也能自己弹窗问用户要路径——
# 这样这个工作区包换到任何人电脑上、或拿去命令行里跑，都一样能用。

$shell = New-Object -ComObject Shell.Application
$folder = $shell.BrowseForFolder(0, 'Select a folder where its contents are listed', 0)

if (-not $folder) {
  Write-Host '(Closed: folder not selected)'
  exit 0
}

$path = $folder.Self.Path
Write-Host ('_Other Organiser:' + $path)
Write-Host ''

$items = Get-ChildItem -LiteralPath $path -ErrorAction SilentlyContinue
if (-not $items) { Write-Host 'This folder is empty, or it can''t be read)'; exit 0 }

$items | Select-Object -First 20 | ForEach-Object {
  if ($_.PSIsContainer) { Write-Host ('  [Together] ' + $_.Name) }
  else                  { Write-Host ('  [Documentation] ' + $_.Name) }
}

$total = ($items | Measure-Object).Count
if ($total -gt 20) { Write-Host ('  And... ' + ($total - 20) + ' Item') }
