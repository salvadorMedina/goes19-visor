# Publica la web en GitHub Pages usando la rama gh-pages (sin GitHub Actions).
# Uso: powershell -ExecutionPolicy Bypass -File scripts/deploy-pages.ps1 [-Base "/goes19-visor/"]
param(
    [string]$Base = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent

Push-Location $root
try {
    $origin = (git remote get-url origin).Trim()
    if (-not $origin) { throw 'No hay remoto origin configurado.' }
    $repoName = (($origin -replace '\.git$', '') -split '/')[-1]

    if (-not $Base) {
        if ($repoName -match '\.github\.io$') {
            $Base = '/'
        } else {
            $Base = "/$repoName/"
        }
    }
    if (-not $Base.EndsWith('/')) { $Base = "$Base/" }

    $userName = (git config user.name)
    $userEmail = (git config user.email)
    if (-not $userName) { $userName = 'github-pages' }
    if (-not $userEmail) { $userEmail = 'github-pages@users.noreply.github.com' }
    $shortSha = (git rev-parse --short HEAD).Trim()

    Write-Host "Construyendo con VITE_BASE=$Base ..."
    $env:VITE_BASE = $Base
    try {
        cmd /c "npm.cmd run build"
        if ($LASTEXITCODE -ne 0) { throw 'Falló npm run build' }
    } finally {
        Remove-Item Env:VITE_BASE -ErrorAction SilentlyContinue
    }

    $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("goes19-pages-" + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force $tmp | Out-Null
    try {
        Copy-Item (Join-Path $root 'dist\*') $tmp -Recurse -Force
        New-Item -ItemType File -Path (Join-Path $tmp '.nojekyll') -Force | Out-Null

        Push-Location $tmp
        try {
            git init -q
            git add -A
            git -c user.name="$userName" -c user.email="$userEmail" commit -q -m "Deploy web $shortSha"
            git branch -M gh-pages
            git remote add origin $origin
            git push --force origin gh-pages
            if ($LASTEXITCODE -ne 0) { throw 'Falló git push a gh-pages' }
        } finally {
            Pop-Location
        }
    } finally {
        Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
    }

    Write-Host 'Listo. GitHub Pages reconstruye la rama gh-pages en ~1 minuto.'
} finally {
    Pop-Location
}
