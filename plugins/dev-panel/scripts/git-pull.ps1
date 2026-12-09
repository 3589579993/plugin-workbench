# 拉取最新：先 fetch，再判断能否快进；能快进才 pull --ff-only，不自动合并
. "$PSScriptRoot\common.ps1"
. "$PSScriptRoot\project-lib.ps1"

Invoke-Main {
    [void](Get-CurrentProject)
    Assert-GitRepo

    $b = Get-GitBranch
    if (-not $b) { Exit-Fail 'Currently in the "separate head" state, not on any branch, not able to pull it.' '' 'Switch to a branch first in the terminal, for example, git switchmain' }
    $up = Get-GitUpstream
    if (-not $up) {
        Exit-Fail "Current Branch$b*There's no upper branch, no way to pull it *" '' "Givebranch-set-upstream-to=origan/$b  Try again."
    }

    $changes = Get-GitChanges
    if ($changes.Count -gt 0) {
        Write-Section "Yes. $($changes.Count) Unsubmitted changes"
        Write-GitChanges $changes 20
        $msg = "Current $($changes.Count) Changes to the document have not yet been submitted.`n`nIf the remote has also modified the documents, the extraction will fail (and your changes will not be lost).`n`nStill want to pull?"
        if (-not (Ask-YesNo 'Get the latest.' $msg)) { Exit-Cancelled }
    }

    Write-Section "Get Remote Updates ($up）"
    $code = Git-Run @('fetch', '--prune')
    if ($code -ne 0) { Exit-Fail 'Failed to connect remote repository' '' 'Check network, remote address (point " Project Profile " view) and login documents' }

    $counts = Git-Value @('rev-list', '--left-right', '--count', 'HEAD...@{u}')
    $ahead = 0; $behind = 0
    if ($counts) { $nums = $counts -split '\s+'; $ahead = [int]$nums[0]; $behind = [int]$nums[1] }

    if ($behind -eq 0) {
        Write-Ok 'It''s the newest. No need to pull it.'
        if ($ahead -gt 0) { Write-Host "Local. $ahead One submission has not yet been sent, so it can be called `"pull.`"" }
        return
    }
    if ($ahead -gt 0) {
        Exit-Fail "Both local and remote submissions (local lead) $ahead One, one, one. $behind ) requires manual consolidation" '' "git pull-rebase or git merge $up  and handle conflicts; workstations do not merge automatically"
    }

    Write-Section "Pull $behind New submission"
    $before = Git-Value @('rev-parse', 'HEAD')
    $code = Git-Run @('pull', '--ff-only')
    if ($code -ne 0) {
        Exit-Fail 'Failed to pull' '' 'Common cause: Unsubmitted changes and remote changes to the same file. You can either " submit all changes " first, or pull them after the end of the git sash temporary memory'
    }
    Write-Ok "Pulled $behind New submission"
    if ($before) {
        Write-Host ''
        [void](Git-Run @('log', '--oneline', "$before..HEAD"))
    }
}
