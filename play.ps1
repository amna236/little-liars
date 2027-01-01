# Little Liars: sets everything up on the first run, then starts the game and opens it.
param([int]$Port = 8000, [switch]$NoBrowser)
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$python = "$root\backend\.venv\Scripts\python.exe"

function Assert-Step($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed. See the messages above." } }

if (-not (Test-Path $python)) {
    Write-Host "First run: setting up Python..."
    py -3.11 -m venv "$root\backend\.venv"; Assert-Step "Creating the Python environment (needs Python 3.11)"
    & $python -m pip install -q -r "$root\backend\requirements.txt"; Assert-Step "Installing Python packages"
}
if (-not (Test-Path "$root\backend\.venv\Lib\site-packages\kokoro_onnx")) {
    Write-Host "Adding the voice engine..."
    & $python -m pip install -q -r "$root\backend\requirements.txt"; Assert-Step "Installing Python packages"
}
# The suspects' voices: 120 MB, fetched once. Without them the game uses the voices built into Windows.
$voice = "$root\backend\data\voice"
$files = @{
    "kokoro-v1.0.int8.onnx" = "6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb"
    "voices-v1.0.bin"       = "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d"
}
foreach ($name in $files.Keys) {
    if (Test-Path "$voice\$name") { continue }
    New-Item -ItemType Directory -Force $voice | Out-Null
    Write-Host "Downloading the suspects' voices ($name)..."
    try {
        $ProgressPreference = "SilentlyContinue"
        Invoke-WebRequest "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$name" -OutFile "$voice\$name.part" -UseBasicParsing
        if ((Get-FileHash "$voice\$name.part").Hash -ne $files[$name]) { throw "the file is damaged" }
        Move-Item "$voice\$name.part" "$voice\$name"
    } catch { Write-Warning "No natural voices this time: $_" }
}
if (-not (Test-Path "$root\backend\.env")) { Copy-Item "$root\backend\.env.example" "$root\backend\.env" }
if (-not (Test-Path "$root\frontend\dist\index.html")) {
    Write-Host "First run: building the interface (needs Node.js 20.19 or newer)..."
    Push-Location "$root\frontend"
    try {
        if (-not (Test-Path node_modules)) { npm.cmd ci; Assert-Step "Installing interface packages" }
        npm.cmd run build; Assert-Step "Building the interface"
    } finally { Pop-Location }
}

$url = "http://127.0.0.1:$Port"
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
    $health = try { Invoke-RestMethod "$url/api/health" -TimeoutSec 5 } catch { $null }
    if ($health.status -eq "ok") {
        Write-Host "The game is already running: $url"
        if (-not $NoBrowser) { Start-Process $url }
        exit 0
    }
    throw "Another program is using port $Port. Close it and try again."
}
Write-Host "Little Liars: $url   (Ctrl+C stops it; save your case first)"
if (-not $NoBrowser) { Start-Job { for ($i = 0; $i -lt 60; $i++) { try { Invoke-WebRequest "$using:url/api/health" -UseBasicParsing | Out-Null; Start-Process $using:url; break } catch { Start-Sleep -Milliseconds 500 } } } | Out-Null }
Set-Location "$root\backend"
& $python -m uvicorn app.main:app --env-file .env --port $Port
