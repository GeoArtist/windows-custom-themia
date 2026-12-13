# Verifies code quality and builds standalone Custom Themia (.exe)
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

$gnuToolchain = "$env:USERPROFILE\.rustup\toolchains\stable-x86_64-pc-windows-gnu"
$mingwBin = Get-ChildItem -Path "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\BrechtSanders.WinLibs.POSIX.UCRT*" -Recurse -Filter "gcc.exe" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty DirectoryName

$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
$extraPaths = @()
if ($mingwBin) { $extraPaths += $mingwBin }
if (Test-Path "$gnuToolchain\bin") { $extraPaths += "$gnuToolchain\bin" }
if ($extraPaths.Count -gt 0) {
  $env:PATH = ($extraPaths -join ";") + ";" + $env:PATH
}

pnpm run verify
cargo fmt --manifest-path src-tauri\Cargo.toml -- --check
cargo clippy --manifest-path src-tauri\Cargo.toml --offline --all-targets -- -D warnings
cargo test --manifest-path src-tauri\Cargo.toml --offline --lib
cargo build --release --offline --features custom-protocol --manifest-path src-tauri\Cargo.toml

Write-Host ""
Write-Host "Gotowe! Plik wykonywalny: $repoRoot\src-tauri\target\release\custom-themia.exe" -ForegroundColor Green
