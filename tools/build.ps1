# Đóng gói extension thành .zip để nộp Chrome Web Store / Edge Add-ons
#
#   powershell -ExecutionPolicy Bypass -File tools\build.ps1              # Chrome (giữ 'key')
#   powershell -ExecutionPolicy Bypass -File tools\build.ps1 -Target edge # Edge (bỏ 'key')
#
# Vì sao có 2 gói?
#   - Chrome Web Store: giữ trường `key` để extension ID cố định
#     (odkafeindiambcbpjgjclphcaipfdoen) → redirect URI OAuth không đổi.
#   - Edge Add-ons: validation của Microsoft từ chối manifest có `key`
#     ("The manifest shouldn't contain the key field") → Edge tự sinh ID mới,
#     nên cần thêm redirect URI tương ứng vào Google Cloud Console.
param(
    [ValidateSet("chrome", "edge")]
    [string]$Target = "chrome"
)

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
$slug = "otp-autofill-gmail-$version-$Target"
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
Get-ChildItem $stage -Recurse -File | Where-Object { $_.Extension -in ".map", ".md", ".lnk", ".zip", ".url", ".exe" } |
    Remove-Item -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $stage "config.example.js") -Force -ErrorAction SilentlyContinue

# Edge không cho phép trường `key` trong manifest
if ($Target -eq "edge") {
    & node (Join-Path $PSScriptRoot "strip-key.mjs") (Join-Path $stage "manifest.json")
    if ($LASTEXITCODE -ne 0) { throw "Khong bo duoc truong 'key' khoi manifest" }
}

if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zip -CompressionLevel Optimal

$size = [math]::Round((Get-Item $zip).Length / 1KB, 1)
Write-Host ""
Write-Host ("Da tao: {0}  ({1} KB)" -f $zip, $size) -ForegroundColor Green
if ($Target -eq "edge") {
    Write-Host "Nop file nay cho Edge Add-ons. Sau khi upload, lay Edge extension ID va them redirect URI"
    Write-Host "  https://<edge-extension-id>.chromiumapp.org/"
    Write-Host "vao Authorized redirect URIs cua OAuth client trong Google Cloud Console."
} else {
    Write-Host "Nop tep nay cho Chrome Web Store."
}
