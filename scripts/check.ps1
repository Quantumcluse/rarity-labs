# Runs every automated check for RARITY LABS. Exits non-zero on the first failure.
# Usage (from anywhere):  powershell -ExecutionPolicy Bypass -File scripts\check.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (Test-Path 'D:\tools\node\node.exe') { $env:Path = "D:\tools\node;D:\tools\npm-global;$env:Path" }
$py = Join-Path $root '.venv\Scripts\python.exe'

function Invoke-Step([string]$name, [scriptblock]$block) {
    Write-Host "`n=== $name ===" -ForegroundColor Cyan
    & $block
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: $name" -ForegroundColor Red; exit $LASTEXITCODE }
}

Push-Location (Join-Path $root 'pipeline')
try { Invoke-Step 'pytest (pipeline)' { & $py -m pytest -q } } finally { Pop-Location }

Push-Location (Join-Path $root 'web')
try {
    Invoke-Step 'vitest (web)' { npm test --silent }
    Invoke-Step 'typecheck (web)' { npm run typecheck --silent }
    Invoke-Step 'build (web)' { npm run build --silent }
} finally { Pop-Location }

Write-Host "`nAll checks passed." -ForegroundColor Green
