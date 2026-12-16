param(
  [string]$StudentId,
  [switch]$RefreshThumbnails
)

$ErrorActionPreference = 'Stop'

$Root = $PSScriptRoot
$LibraryPath = Join-Path $Root 'essay-library.js'
$PagePath = Join-Path $Root 'student-essay.html'
$OutputDirectory = Join-Path $Root 'essay-content\cards'
$ThumbnailDirectory = Join-Path $Root 'assets\student-card-thumbnails'
$ThumbnailManifestPath = Join-Path $Root 'assets\card-thumbnails.js'
$PdfWorkDirectory = Join-Path ([System.IO.Path]::GetTempPath()) "RPH-Card-Pdf-Build-$([guid]::NewGuid().ToString('N'))"
$EdgeCandidates = @(
  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
) | Where-Object { $_ -and (Test-Path -LiteralPath $_) }

if (-not (Test-Path -LiteralPath $LibraryPath)) { throw "Essay library not found: $LibraryPath" }
if (-not (Test-Path -LiteralPath $PagePath)) { throw "Essay page not found: $PagePath" }
if (-not $EdgeCandidates) { throw 'Microsoft Edge was not found. Install or repair Edge, then run this script again.' }

$EdgePath = [string]($EdgeCandidates | Select-Object -First 1)
$LibraryText = Get-Content -LiteralPath $LibraryPath -Raw
$LibraryJson = $LibraryText -replace '^window\.RPH_ESSAYS\s*=\s*', '' -replace ';\s*$', ''
$AllEssays = ConvertFrom-Json -InputObject $LibraryJson
if ($RefreshThumbnails -and $StudentId) { throw 'Use -RefreshThumbnails for a full rebuild, without -StudentId.' }
$Essays = if ($StudentId) { @($AllEssays | Where-Object { $_.id -eq $StudentId }) } else { @($AllEssays) }
if (-not $Essays.Count) { throw "No essay found for student key: $StudentId" }
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
New-Item -ItemType Directory -Path $ThumbnailDirectory -Force | Out-Null
New-Item -ItemType Directory -Path $PdfWorkDirectory -Force | Out-Null
if ($RefreshThumbnails) {
  Get-ChildItem -LiteralPath $ThumbnailDirectory -Filter '*.jpg' -File -ErrorAction SilentlyContinue | Remove-Item -Force
}

Add-Type -AssemblyName System.Drawing
$ThumbnailIds = @()

function New-ThumbnailWithEdge {
  param(
    [string]$PhotoPath,
    [string]$ThumbnailPath,
    [string]$StudentId,
    [string]$EdgePath,
    [string]$WorkDirectory
  )

  $PhotoUri = ([Uri]::new((Resolve-Path -LiteralPath $PhotoPath).Path)).AbsoluteUri
  $HtmlPath = Join-Path $WorkDirectory "$StudentId-thumbnail.html"
  $ScreenshotPath = Join-Path $WorkDirectory "$StudentId-thumbnail.png"
  $ProfilePath = Join-Path ([System.IO.Path]::GetTempPath()) "RPH-Thumb-$([guid]::NewGuid().ToString('N'))"
  $Html = "<!doctype html><meta charset='utf-8'><style>html,body{width:420px;height:420px;margin:0;overflow:hidden;background:#fff}img{display:block;width:420px;height:420px;object-fit:cover}</style><img src='$PhotoUri' alt=''>"
  [System.IO.File]::WriteAllText($HtmlPath, $Html, [System.Text.Encoding]::UTF8)
  $HtmlUri = ([Uri]::new($HtmlPath)).AbsoluteUri
  $EdgeArguments = @(
    '--headless'
    '--disable-gpu'
    '--disable-background-mode'
    '--disable-extensions'
    '--hide-scrollbars'
    '--no-first-run'
    '--no-default-browser-check'
    '--run-all-compositor-stages-before-draw'
    '--virtual-time-budget=3000'
    '--window-size=420,420'
    "--user-data-dir=$ProfilePath"
    "--screenshot=$ScreenshotPath"
    $HtmlUri
  )

  try {
    $EdgeProcess = Start-Process -FilePath $EdgePath -ArgumentList $EdgeArguments -PassThru -Wait -WindowStyle Hidden
    if ($EdgeProcess.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $ScreenshotPath)) {
      throw "Edge could not read the image for $StudentId."
    }
    $ThumbnailImage = [System.Drawing.Image]::FromFile($ScreenshotPath)
    try {
      $ThumbnailImage.Save($ThumbnailPath, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    } finally {
      $ThumbnailImage.Dispose()
    }
  } finally {
    if (Test-Path -LiteralPath $ProfilePath) {
      Remove-Item -LiteralPath $ProfilePath -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
}

foreach ($Essay in $Essays) {
  if (-not $Essay.photo) { continue }
  $PhotoRelativePath = [Uri]::UnescapeDataString([string]$Essay.photo).Replace('/', [System.IO.Path]::DirectorySeparatorChar)
  $PhotoPath = Join-Path $Root $PhotoRelativePath
  if (-not (Test-Path -LiteralPath $PhotoPath -PathType Leaf)) { continue }
  $ThumbnailPath = Join-Path $ThumbnailDirectory "$($Essay.id).jpg"
  if (Test-Path -LiteralPath $ThumbnailPath) { continue }

  $SourceImage = $null
  $Thumbnail = $null
  $Graphics = $null
  try {
    $SourceImage = [System.Drawing.Image]::FromFile($PhotoPath)
    $Thumbnail = [System.Drawing.Bitmap]::new(420, 420)
    $Graphics = [System.Drawing.Graphics]::FromImage($Thumbnail)
    $Graphics.Clear([System.Drawing.Color]::White)
    $Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $Graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $SquareSize = [Math]::Min($SourceImage.Width, $SourceImage.Height)
    $SourceRectangle = [System.Drawing.Rectangle]::new(
      [int](($SourceImage.Width - $SquareSize) / 2),
      [int](($SourceImage.Height - $SquareSize) / 2),
      $SquareSize,
      $SquareSize
    )
    $TargetRectangle = [System.Drawing.Rectangle]::new(0, 0, 420, 420)
    $Graphics.DrawImage($SourceImage, $TargetRectangle, $SourceRectangle, [System.Drawing.GraphicsUnit]::Pixel)
    $ThumbnailPath = Join-Path $ThumbnailDirectory "$($Essay.id).jpg"
    $Thumbnail.Save($ThumbnailPath, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $ThumbnailIds += [string]$Essay.id
  } catch {
    try {
      $ThumbnailPath = Join-Path $ThumbnailDirectory "$($Essay.id).jpg"
      New-ThumbnailWithEdge -PhotoPath $PhotoPath -ThumbnailPath $ThumbnailPath -StudentId ([string]$Essay.id) -EdgePath $EdgePath -WorkDirectory $PdfWorkDirectory
      $ThumbnailIds += [string]$Essay.id
    } catch {
      Write-Warning "Using the original portrait for $($Essay.name): $($_.Exception.Message)"
    }
  } finally {
    if ($Graphics) { $Graphics.Dispose() }
    if ($Thumbnail) { $Thumbnail.Dispose() }
    if ($SourceImage) { $SourceImage.Dispose() }
  }
}
$ThumbnailIds = @(Get-ChildItem -LiteralPath $ThumbnailDirectory -Filter '*.jpg' -File | ForEach-Object BaseName)
$ThumbnailJson = ConvertTo-Json -InputObject @($ThumbnailIds) -Compress
[System.IO.File]::WriteAllText($ThumbnailManifestPath, "window.RPH_CARD_THUMBNAIL_IDS = $ThumbnailJson;", [System.Text.Encoding]::ASCII)

foreach ($Essay in $Essays) {
  $PdfName = [System.IO.Path]::ChangeExtension($Essay.file, '.pdf')
  $PdfPath = Join-Path $PdfWorkDirectory $PdfName
  $ModuleName = [System.IO.Path]::ChangeExtension($Essay.file, '.js')
  $ModulePath = Join-Path $OutputDirectory $ModuleName
  $ProfilePath = Join-Path ([System.IO.Path]::GetTempPath()) "RPH-Card-Pdf-$([guid]::NewGuid().ToString('N'))"
  $StudentQuery = [Uri]::EscapeDataString([string]$Essay.id)
  $PageUri = ([Uri]::new($PagePath).AbsoluteUri) + "?student=$StudentQuery&pdf=1"

  try {
    $EdgeArguments = @(
      '--headless'
      '--disable-gpu'
      '--disable-background-mode'
      '--disable-extensions'
      '--no-first-run'
      '--no-default-browser-check'
      '--no-pdf-header-footer'
      '--run-all-compositor-stages-before-draw'
      '--virtual-time-budget=6000'
      "--user-data-dir=$ProfilePath"
      "--print-to-pdf=$PdfPath"
      $PageUri
    )
    $EdgeProcess = Start-Process -FilePath $EdgePath -ArgumentList $EdgeArguments -PassThru -Wait -WindowStyle Hidden

    if ($EdgeProcess.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $PdfPath) -or (Get-Item -LiteralPath $PdfPath).Length -lt 1000) {
      throw "Edge could not create the card PDF for $($Essay.name)."
    }

    $PdfBase64 = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($PdfPath))
    [System.IO.File]::WriteAllText($ModulePath, "window.RPH_CARD_PDF_BASE64 = '$PdfBase64';", [System.Text.Encoding]::ASCII)
    Write-Output "Created $ModuleName"
  } finally {
    if (Test-Path -LiteralPath $ProfilePath) {
      Remove-Item -LiteralPath $ProfilePath -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
}

Remove-Item -LiteralPath $PdfWorkDirectory -Recurse -Force -ErrorAction SilentlyContinue
Write-Output "Created $($Essays.Count) downloadable essay card PDF data files in essay-content\cards."
