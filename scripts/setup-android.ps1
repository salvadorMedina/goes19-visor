# Instala JDK 21 y Android SDK portables en %USERPROFILE%\tools (sin admin, sin nube).
# Uso: powershell -ExecutionPolicy Bypass -File scripts/setup-android.ps1
$ErrorActionPreference = 'Stop'

$toolsRoot = Join-Path $env:USERPROFILE 'tools'
$downloads = Join-Path $toolsRoot 'downloads'
$jdkHome = Join-Path $toolsRoot 'jdk21'
$sdkHome = Join-Path $toolsRoot 'android-sdk'
New-Item -ItemType Directory -Force $downloads | Out-Null

$jdkUrl = 'https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse?project=jdk'
$cmdlineToolsUrl = 'https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip'

if (-not (Test-Path (Join-Path $jdkHome 'bin\java.exe'))) {
    Write-Host 'Descargando JDK 21 (Temurin)...'
    $jdkZip = Join-Path $downloads 'jdk21.zip'
    if (-not (Test-Path $jdkZip)) { curl.exe -s -L -o $jdkZip $jdkUrl }
    $tmp = Join-Path $toolsRoot 'jdk21-tmp'
    if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
    if (Test-Path $jdkHome) { Remove-Item -Recurse -Force $jdkHome }
    Expand-Archive -Path $jdkZip -DestinationPath $tmp -Force
    $dir = Get-ChildItem $tmp -Directory | Select-Object -First 1
    Move-Item $dir.FullName $jdkHome
    Remove-Item -Recurse -Force $tmp
}

$sdkManager = Join-Path $sdkHome 'cmdline-tools\latest\bin\sdkmanager.bat'
if (-not (Test-Path $sdkManager)) {
    Write-Host 'Descargando Android command-line tools...'
    $ctZip = Join-Path $downloads 'cmdline-tools.zip'
    if (-not (Test-Path $ctZip)) { curl.exe -s -L -o $ctZip $cmdlineToolsUrl }
    $tmp = Join-Path $toolsRoot 'ct-tmp'
    if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
    New-Item -ItemType Directory -Force (Split-Path $sdkManager) | Out-Null
    Expand-Archive -Path $ctZip -DestinationPath $tmp -Force
    Move-Item (Join-Path $tmp 'cmdline-tools\*') (Split-Path $sdkManager)
    Remove-Item -Recurse -Force $tmp
}

$env:JAVA_HOME = $jdkHome
$env:ANDROID_HOME = $sdkHome
$env:Path = "$jdkHome\bin;$env:Path"

Write-Host 'Aceptando licencias e instalando plataformas...'
$answers = ("y`n" * 60)
$answers | & $sdkManager --sdk_root="$sdkHome" --licenses | Out-Null
& $sdkManager --sdk_root="$sdkHome" "platform-tools" "platforms;android-37.0" "platforms;android-36" "build-tools;37.0.0" "build-tools;36.0.0"

$localProps = Join-Path (Split-Path $PSScriptRoot -Parent) 'android\local.properties'
if (Test-Path (Split-Path $localProps -Parent)) {
    $escaped = $sdkHome -replace '\\', '\\'
    Set-Content -Path $localProps -Value "sdk.dir=$escaped"
}

Write-Host "Listo. JAVA_HOME=$jdkHome  ANDROID_HOME=$sdkHome"
