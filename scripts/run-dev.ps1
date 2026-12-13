# Uruchamia Custom Themia w trybie deweloperskim (Tauri v2 + Vite)
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

$gnuToolchain = "$env:USERPROFILE\.rustup\toolchains\stable-x86_64-pc-windows-gnu"
$mingwBin = Get-ChildItem -Path "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\BrechtSanders.WinLibs.POSIX.UCRT*" -Recurse -Filter "gcc.exe" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty DirectoryName

$extraPaths = @()
if ($mingwBin) { $extraPaths += $mingwBin }
if (Test-Path "$gnuToolchain\bin") { $extraPaths += "$gnuToolchain\bin" }
if ($extraPaths.Count -gt 0) {
  $env:PATH = ($extraPaths -join ";") + ";" + $env:PATH
}

pnpm tauri dev
