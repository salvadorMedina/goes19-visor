# Compila el APK debug localmente (sin nube).
# Uso: powershell -ExecutionPolicy Bypass -File scripts/build-apk.ps1
$ErrorActionPreference = 'Stop'

$root = Split-Path $PSScriptRoot -Parent
$toolsRoot = Join-Path $env:USERPROFILE 'tools'
$jdkHome = Join-Path $toolsRoot 'jdk21'
$sdkHome = Join-Path $toolsRoot 'android-sdk'

if (-not (Test-Path (Join-Path $jdkHome 'bin\java.exe'))) {
    throw "Falta JDK 21 en $jdkHome. Ejecutá primero: powershell -ExecutionPolicy Bypass -File scripts/setup-android.ps1"
}
if (-not (Test-Path $sdkHome)) {
    throw "Falta Android SDK en $sdkHome. Ejecutá primero: powershell -ExecutionPolicy Bypass -File scripts/setup-android.ps1"
}

$env:JAVA_HOME = $jdkHome
$env:ANDROID_HOME = $sdkHome
$env:Path = "$jdkHome\bin;$env:Path"

Push-Location $root
try {
    cmd /c "npm.cmd run build"
    if ($LASTEXITCODE -ne 0) { throw 'Falló npm run build' }
    cmd /c "npx.cmd cap sync android"
    if ($LASTEXITCODE -ne 0) { throw 'Falló cap sync android' }
} finally {
    Pop-Location
}

Push-Location (Join-Path $root 'android')
try {
    & (Join-Path $root 'android\gradlew.bat') assembleDebug --no-daemon --console=plain
    if ($LASTEXITCODE -ne 0) { throw 'Falló Gradle assembleDebug' }
} finally {
    Pop-Location
}

$apk = Join-Path $root 'android\app\build\outputs\apk\debug\app-debug.apk'
if (-not (Test-Path $apk)) { throw "No se generó el APK en $apk" }
$outDir = Join-Path $root 'artifacts'
New-Item -ItemType Directory -Force $outDir | Out-Null
$out = Join-Path $outDir 'GOES-19-debug.apk'
Copy-Item $apk $out -Force
Write-Host "APK listo: $out"
