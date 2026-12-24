<#
.SYNOPSIS
Builds a standalone Android Release APK (with embedded Hermes/JS bundle) for PAUSE Safe Pay.

.DESCRIPTION
Repeatable Windows PowerShell script to generate a self-contained Android APK
that installs and runs directly on a real Android phone without Metro/Dev Client.
Environment variables from apps/mobile/.env (or -ApiUrl) are baked into the JS bundle
at release build time.

.PARAMETER ApiUrl
Optional override for EXPO_PUBLIC_API_BASE_URL baked into the standalone APK
(e.g. "https://pause-safe-pay-api.onrender.com").

.PARAMETER Arch
Target ABI(s) for Gradle reactNativeArchitectures. Defaults to "arm64-v8a"
for modern physical Android phones (~smaller/faster). Pass "arm64-v8a,armeabi-v7a"
for older 32-bit + 64-bit devices.

.PARAMETER Prebuild
Run `npx expo prebuild --platform android --clean --no-install` before building.

.PARAMETER Install
Install the built APK onto the connected Android device via `adb install -r`.

.EXAMPLE
.\scripts\build_standalone_apk.ps1 -ApiUrl "https://pause-safe-pay-api.onrender.com"

.EXAMPLE
.\scripts\build_standalone_apk.ps1 -ApiUrl "https://pause-safe-pay-api.onrender.com" -Install
#>
[CmdletBinding()]
param(
    [string]$ApiUrl = "",
    [string]$Arch = "arm64-v8a",
    [switch]$Prebuild,
    [switch]$Clean,
    [switch]$Install
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$MobileDir = Join-Path $RepoRoot "apps\mobile"
$AndroidDir = Join-Path $MobileDir "android"
$EnvFile = Join-Path $MobileDir ".env"
$DistDir = Join-Path $RepoRoot "dist"
$OutApk = Join-Path $DistDir "pause-safe-pay-standalone.apk"
$GradleApk = Join-Path $AndroidDir "app\build\outputs\apk\release\app-release.apk"

Write-Host "=== PAUSE Safe Pay — Standalone Android APK Builder ===" -ForegroundColor Cyan
Write-Host "Repo root : $RepoRoot"
Write-Host "Target ABI: $Arch"

if (-not (Test-Path (Join-Path $MobileDir "node_modules"))) {
    throw "apps/mobile/node_modules missing. Run 'npm install' inside apps/mobile first."
}

if (-not $env:ANDROID_HOME) {
    $DefaultSdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
    if (Test-Path $DefaultSdk) {
        $env:ANDROID_HOME = $DefaultSdk
    } else {
        throw "ANDROID_HOME is not set and Android SDK was not found at $DefaultSdk."
    }
}
Write-Host "Android SDK: $env:ANDROID_HOME"

# Resolve EXPO_PUBLIC_API_BASE_URL hygiene check (never prints secrets)
$ConfiguredApi = ""
if ($ApiUrl) {
    if ($ApiUrl -notmatch '^https?://') {
        throw "Invalid -ApiUrl '$ApiUrl'. Expected http:// or https:// URL."
    }
    $env:EXPO_PUBLIC_API_BASE_URL = $ApiUrl.TrimEnd('/')
    $ConfiguredApi = $env:EXPO_PUBLIC_API_BASE_URL
    Write-Host "Using -ApiUrl override: $ConfiguredApi" -ForegroundColor Green
} elseif (Test-Path $EnvFile) {
    $ApiLine = Get-Content $EnvFile | Where-Object { $_ -match '^EXPO_PUBLIC_API_BASE_URL=' } | Select-Object -First 1
    if ($ApiLine) {
        $ConfiguredApi = ($ApiLine -split '=', 2)[1].Trim()
        Write-Host "Using apps/mobile/.env EXPO_PUBLIC_API_BASE_URL: $ConfiguredApi"
    }
} else {
    Write-Warning "apps/mobile/.env not found. Standalone build will fall back to offline rules unless -ApiUrl or .env is provided."
}

if ($ConfiguredApi -match '10\.0\.2\.2') {
    Write-Warning "EXPO_PUBLIC_API_BASE_URL uses 10.0.2.2 (Android Emulator ONLY). Pass -ApiUrl https://<your-render-service>.onrender.com or update apps/mobile/.env for a real Android phone!"
}

$env:EXPO_NO_TELEMETRY = "1"

if ($Prebuild -or -not (Test-Path $AndroidDir)) {
    Write-Host "`n[1/3] Running Expo Android prebuild..." -ForegroundColor Yellow
    Push-Location $MobileDir
    try {
        npx expo prebuild --platform android --no-install
        if ($LASTEXITCODE -ne 0) {
            throw "expo prebuild failed with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }
} else {
    Write-Host "`n[1/3] Reusing existing apps/mobile/android (pass -Prebuild to regenerate)..." -ForegroundColor DarkGray
}

Write-Host "`n[2/3] Building standalone release APK via Gradle (assembleRelease)..." -ForegroundColor Yellow
Push-Location $AndroidDir
try {
    if ($Clean) {
        .\gradlew.bat clean --no-daemon
        if ($LASTEXITCODE -ne 0) {
            throw "Gradle clean failed with exit code $LASTEXITCODE"
        }
    }
    $ArchArg = "-PreactNativeArchitectures=$Arch"
    .\gradlew.bat assembleRelease $ArchArg --no-daemon
    if ($LASTEXITCODE -ne 0) {
        throw "Gradle assembleRelease failed with exit code $LASTEXITCODE"
    }
} finally {
    Pop-Location
}

if (-not (Test-Path $GradleApk)) {
    throw "Expected APK was not produced at $GradleApk"
}

Write-Host "`n[3/3] Packaging standalone APK artifact..." -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path $DistDir | Out-Null
Copy-Item -Force $GradleApk $OutApk

$ApkInfo = Get-Item $OutApk
$HashInfo = Get-FileHash -Algorithm SHA256 $OutApk
$SizeMb = [Math]::Round($ApkInfo.Length / 1MB, 2)

Write-Host "`n=== Standalone APK Ready ===" -ForegroundColor Green
Write-Host "Output : $OutApk"
Write-Host "Size   : $($ApkInfo.Length) bytes ($SizeMb MB)"
Write-Host "SHA-256: $($HashInfo.Hash)"
Write-Host "API URL: $(if ($ConfiguredApi) { $ConfiguredApi } else { '<not configured / offline rules fallback>' })"

if ($Install) {
    Write-Host "`nInstalling onto connected Android device..." -ForegroundColor Yellow
    $AdbCmd = Get-Command adb -ErrorAction SilentlyContinue
    $AdbExe = if ($AdbCmd) { $AdbCmd.Source } else { Join-Path $env:ANDROID_HOME "platform-tools\adb.exe" }
    if (-not (Test-Path $AdbExe)) {
        throw "adb executable not found. Add Android SDK platform-tools to PATH."
    }
    & $AdbExe install -r $OutApk
    if ($LASTEXITCODE -ne 0) {
        throw "adb install failed with exit code $LASTEXITCODE"
    }
    Write-Host "Installed cleanly on Android device." -ForegroundColor Green
}
