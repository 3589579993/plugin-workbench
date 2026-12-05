# 提交所有改动：列出文件 → 输入提交说明 → 确认 → git add -A + git commit
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo

    # 没配置作者信息时 git commit 会失败，提前说明
    $name = Git-Value @('config', 'user.name')
    $mail = Git-Value @('config', 'user.email')
    if (-not $name -or -not $mail) {
        Write-Fail '还没有设置 git 作者信息，无法提交'
        Write-Host '  在终端执行（换成你自己的名字和邮箱）：'
        Write-Host '    git config --global user.name "你的名字"'
        Write-Host '    git config --global user.email "you@example.com"'
        exit 1
    }

    $changes = Get-GitChanges
    if ($changes.Count -eq 0) {
        Write-Ok '没有需要提交的改动'
        return
    }
    if ($changes | Where-Object { (Format-GitChange $_) -match '\[冲突\]' }) {
        Exit-Fail '仓库里有未解决的合并冲突，不能直接提交' '' '先在编辑器里解决冲突，再提交'
    }

    Write-Section "将提交的文件（$($changes.Count) 个）"
    Write-GitChanges $changes 30

    $msg = $null
    $draft = ''
    while ($true) {
        $msg = Ask-Text "请输入提交说明（简单说明这次改了什么）：`n`n将提交 $($changes.Count) 个文件的改动。" $draft '提交所有改动'
        if ($null -eq $msg) { Exit-Cancelled }
        if ($msg.Trim()) { $msg = $msg.Trim(); break }
        Write-Warn '提交说明不能为空，请重新输入'
        Show-Message '提交说明不能为空，也不能只有空格。' '提交说明为空' 'Warning'
        $draft = ''
    }

    $preview = ($changes | Select-Object -First 10 | ForEach-Object { (Format-GitChange $_).Trim() }) -join "`n"
    if ($changes.Count -gt 10) { $preview += "`n… 共 $($changes.Count) 个文件" }
    $confirm = "将提交以下改动：`n`n$preview`n`n提交说明：$msg`n`n确定提交吗？"
    if (-not (Ask-YesNo '确认提交' $confirm)) { Exit-Cancelled }

    Write-Section '提交'
    $code = Git-Run @('add', '-A')
    if ($code -ne 0) { Exit-Fail 'git add 失败，没有提交任何内容' }

    # 提交说明写进临时文件再 git commit -F：说明里有引号、换行都不用转义
    # 文件必须是不带 BOM 的 UTF-8，否则 BOM 会混进提交说明
    $tmp = [System.IO.Path]::GetTempFileName()
    try {
        Write-Utf8NoBom $tmp ($msg + "`n")
        $code = Git-Run @('commit', '-F', $tmp)
    } finally {
        Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
    }
    if ($code -ne 0) { Exit-Fail 'git commit 失败' '' '看上面 git 的输出；如果配置了提交前检查（pre-commit 钩子），可能是检查没通过' }

    Write-Host ''
    Write-Ok "已提交：$(Git-Value @('log', '-1', '--oneline'))"
    Write-Host '要同步到远端，点「推送」。'
}
