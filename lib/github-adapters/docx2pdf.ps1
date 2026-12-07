param(
    [Parameter(Mandatory=$true)][string]$InputFile,
    [Parameter(Mandatory=$true)][string]$OutputFile
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$word = $null
$document = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $word.AutomationSecurity = 3
    $document = $word.Documents.Open([ref]$InputFile, [ref]$false, [ref]$true, [ref]$false)
    $document.ExportAsFixedFormat($OutputFile, 17)
} finally {
    if ($null -ne $document) {
        try { $document.Close([ref]0) } catch { Write-Verbose $_ } finally {
            [void][Runtime.InteropServices.Marshal]::ReleaseComObject($document)
        }
    }
    if ($null -ne $word) {
        try { $word.Quit([ref]0) } catch { Write-Verbose $_ } finally {
            [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
        }
    }
}
