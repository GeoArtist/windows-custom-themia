# Quickstart: Custom Themia Development & Build

## Prerequisites

- **Vite+ (`vp`)** (manages Node.js 22+, pnpm, Rolldown, Vitest, Oxlint, Oxfmt)
- **Rust (`stable-x86_64-pc-windows-gnu`)** with `clippy` & `rustfmt` components
- **WinLibs MinGW POSIX UCRT** (`winget install BrechtSanders.WinLibs.POSIX.UCRT`)
- **Windows 10 / 11** with WebView2 runtime

## 1. Install Dependencies

```powershell
pnpm install
```

## 2. Run Full Frontend Verification Gate

```powershell
pnpm run verify
```

This executes:
1. `vp check` — **Oxfmt** formatting & **Oxlint** lint compliance
2. `tsc --noEmit` — strict **TypeScript** check (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`)
3. `vp test run` — **Vitest** unit test suites (`tests/*.test.ts`)
4. `fallow dead-code && fallow dupes --threshold 1` — **Fallow** zero dead-code & `< 1%` duplication gate
5. `vp build` — production Vite+ bundle into `dist/`

## 3. Run Rust Backend Checks & Unit Tests

```powershell
$mingwBin = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\BrechtSanders.WinLibs.POSIX.UCRT*" -Recurse -Filter "gcc.exe" | Select-Object -First 1 -ExpandProperty DirectoryName
$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"
$env:PATH = "$mingwBin;$env:USERPROFILE\.rustup\toolchains\stable-x86_64-pc-windows-gnu\bin;$env:PATH"

cargo fmt --manifest-path src-tauri\Cargo.toml -- --check
cargo clippy --manifest-path src-tauri\Cargo.toml --offline --all-targets -- -D warnings
cargo test --manifest-path src-tauri\Cargo.toml --offline --lib
```

## 4. Build Standalone Release `.exe`

```powershell
.\build.ps1
```

Or manually (always include `--features custom-protocol` so `dist/` is embedded inside the executable!):

```powershell
pnpm build
cargo build --release --offline --features custom-protocol --manifest-path src-tauri\Cargo.toml
```

Output binary: `src-tauri\target\release\custom-themia.exe` (keep `WebView2Loader.dll` alongside it).
