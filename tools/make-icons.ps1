# Draws the app icon and the Fire TV banner (PNG) with Windows' built-in drawing library.
# Run:  powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
Add-Type -AssemblyName System.Drawing
$res = Join-Path $PSScriptRoot '..\android\app\src\main\res'

function New-Star([float]$cx, [float]$cy, [float]$ro, [float]$ri) {
  $pts = New-Object 'System.Drawing.PointF[]' 10
  for ($i = 0; $i -lt 10; $i++) {
    $r = if ($i % 2) { $ri } else { $ro }
    $a = -[Math]::PI / 2 + $i * [Math]::PI / 5
    $pts[$i] = New-Object System.Drawing.PointF ([float]($cx + [Math]::Cos($a) * $r)), ([float]($cy + [Math]::Sin($a) * $r))
  }
  return ,$pts
}

function Draw-Art($g, [int]$w, [int]$h, [bool]$withText) {
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  $rect = New-Object System.Drawing.Rectangle 0, 0, $w, $h
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(255, 95, 184, 255)), ([System.Drawing.Color]::FromArgb(255, 255, 196, 230)), 90
  $g.FillRectangle($bg, $rect)
  $cols = @('#ff5a5a', '#ffa53b', '#ffe74a', '#5ee06b', '#4fb3ff', '#a66bff')
  $s = [Math]::Min($w, $h)
  $cx = $w / 2; $cy = $h * 0.92
  $outerR = $s * 0.62; $band = $s * 0.065
  for ($i = 0; $i -lt $cols.Count; $i++) {
    $pen = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml($cols[$i])), $band
    $r = $outerR - $i * $band
    $g.DrawArc($pen, [float]($cx - $r), [float]($cy - $r), [float](2 * $r), [float](2 * $r), [float]180, [float]180)
  }
  if ($withText) {
    $font = New-Object System.Drawing.Font 'Trebuchet MS', ([float]($h * 0.26)), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
    $fmt = New-Object System.Drawing.StringFormat; $fmt.Alignment = 'Center'; $fmt.LineAlignment = 'Center'
    $shadow = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 123, 92, 255))
    $g.DrawString('Skyhoof', $font, $shadow, (New-Object System.Drawing.RectangleF 0, ([float]($h * 0.04 + $h * 0.025)), $w, ([float]($h * 0.6))), $fmt)
    $g.DrawString('Skyhoof', $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF 0, ([float]($h * 0.04)), $w, ([float]($h * 0.6))), $fmt)
    $star = New-Star ($w * 0.5) ($h * 0.74) ($h * 0.13) ($h * 0.055)
  } else {
    $star = New-Star ($w * 0.5) ($h * 0.47) ($s * 0.3) ($s * 0.13)
  }
  $g.FillPolygon((New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#ffd23a'))), $star)
  $g.DrawPolygon((New-Object System.Drawing.Pen ([System.Drawing.Color]::White), ([float]($s * 0.025))), $star)
}

$sizes = @{ 'mipmap-mdpi' = 48; 'mipmap-hdpi' = 72; 'mipmap-xhdpi' = 96; 'mipmap-xxhdpi' = 144; 'mipmap-xxxhdpi' = 192 }
foreach ($k in $sizes.Keys) {
  $n = $sizes[$k]
  $dir = Join-Path $res $k; New-Item -ItemType Directory -Force $dir | Out-Null
  $bmp = New-Object System.Drawing.Bitmap $n, $n
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  Draw-Art $g $n $n $false
  $bmp.Save((Join-Path $dir 'ic_launcher.png'), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
$dir = Join-Path $res 'drawable-xhdpi'; New-Item -ItemType Directory -Force $dir | Out-Null
$bmp = New-Object System.Drawing.Bitmap 320, 180
$g = [System.Drawing.Graphics]::FromImage($bmp)
Draw-Art $g 320 180 $true
$bmp.Save((Join-Path $dir 'banner.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
# A bigger copy for the README / store listing
$bmp = New-Object System.Drawing.Bitmap 1280, 720
$g = [System.Drawing.Graphics]::FromImage($bmp)
Draw-Art $g 1280 720 $true
$out = Join-Path $PSScriptRoot '..\public'; New-Item -ItemType Directory -Force $out | Out-Null
$bmp.Save((Join-Path $out 'banner.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output 'icons done'
