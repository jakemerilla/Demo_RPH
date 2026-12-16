$ErrorActionPreference = 'Stop'
$siteRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$contentRoot = Join-Path $siteRoot 'essay-content'
$manifest = Get-Content -LiteralPath (Join-Path $contentRoot 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$library = foreach ($entry in $manifest.essays) {
    $textPath = Join-Path $contentRoot $entry.file
    if (-not (Test-Path -LiteralPath $textPath -PathType Leaf)) {
        throw "Essay text file is missing: $textPath"
    }
    $essayText = Get-Content -LiteralPath $textPath -Raw -Encoding UTF8
    if ($null -eq $essayText) { $essayText = '' }
    [pscustomobject]@{
        id = $entry.id
        lesson = $entry.lesson
        name = $entry.name
        topic = $entry.topic
        aliases = @($entry.aliases)
        photo = $entry.photo
        preview = $entry.preview
        file = $entry.file
        sourceFile = $entry.source_file
        kind = $entry.kind
        hasContent = [bool](-not [string]::IsNullOrWhiteSpace($essayText))
        content = $essayText.Trim()
    }
}
$json = ConvertTo-Json -InputObject @($library) -Depth 6 -Compress
Set-Content -LiteralPath (Join-Path $siteRoot 'essay-library.js') -Value "window.RPH_ESSAYS = $json;" -Encoding UTF8
Write-Output "Built essay-library.js from $($library.Count) student text files."
& (Join-Path $siteRoot 'build-essay-card-pdfs.ps1')

