# Đóng gói extension thành .zip để nộp Chrome Web Store / Edge Add-ons
# Chạy:  powershell -ExecutionPolicy Bypass -File tools\build.ps1
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root "extension"
$dist = Join-Path $root "dist"

if (-not (Test-Path (Join-Path $src "manifest.json"))) {
    throw "Không thấy extension\manifest.json"
}

$configPath = Join-Path $src "config.js"
if (-not (Test-Path $configPath)) {
    throw "Không thấy extension\config.js. Sao chép mẫu: Copy-Item extension\config.example.js extension\config.js"
}

$manifest = Get-Content (Join-Path $src "manifest.json") -Raw | ConvertFrom-Json
$version = $manifest.version
$slug = "otp-autofill-gmail-$version"
$stage = Join-Path $dist $slug
$zip = Join-Path $dist "$slug.zip"

$configText = Get-Content $configPath -Raw
if ($configText -match "REPLACE_WITH_") {
    Write-Warning "config.js van con gia tri giu cho (clientId/clientSecret). Ban build nay KHONG dang nhap duoc."
}

New-Item -ItemType Directory -Force -Path $dist | Out-Null
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
Copy-Item $src $stage -Recurse

# Bỏ tệp không cần cho store
Get-ChildItem $stage -Recurse -File | Where-Object { $_.Extension -in ".map", ".md" } |
    Remove-Item -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $stage "config.example.js") -Force -ErrorAction SilentlyContinue

if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zip -CompressionLevel Optimal

$size = [math]::Round((Get-Item $zip).Length / 1KB, 1)
Write-Host ""
Write-Host ("Da tao: {0}  ({1} KB)" -f $zip, $size) -ForegroundColor Green
Write-Host "Nop tep nay cho ca Chrome Web Store va Edge Add-ons."
