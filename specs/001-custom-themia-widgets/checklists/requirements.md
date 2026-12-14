# Specification Quality Checklist: Custom Themia

**Purpose**: Validate specification completeness, architecture compliance, and verification gate pass status.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

## Content & Requirements Quality
- [X] All 5 core user stories (Desktop Dashboard, Edit Mode, Multi-Monitor/ViewBar, Dark Theme & Eyedropper, Catalog & Tray) include independent test criteria and Given/When/Then scenarios
- [X] Every functional requirement (FR-001 through FR-010) and non-functional requirement (NFR-001 through NFR-003) is concrete and verifiable
- [X] All Windows-specific edge cases (WebView2 OLE cursor, multi-monitor DPI, Win32 subclass cleanup, premature standalone absorb, v4→v5 migration, tray-minimized startup, single-instance Named Event reactivation, `StartupApproved\Run` autostart) are explicitly documented

## Constitution & Quality Gate Compliance
- [X] Principle I (Desktop-layer Win32 anchoring, minimized cold start, single-instance Mutex + Named Event activation & `StartupApproved\Run` autostart) verified
- [X] Principle II (Dark-mode-only aesthetic & native Win32 pipette cursor) verified
- [X] Principle III (Uniform `360 × 210 px` cards, 8-way resize, squeeze reorder, undo snapshot) verified
- [X] Principle IV (Physical-pixel DPI & async window IPC) verified
- [X] Principle V (Zero-key Open-Meteo + Yahoo/CoinGecko/Binance with fallback) verified
- [X] Principle VI (`vp run verify`, `cargo fmt`, `cargo clippy -D warnings`, 10 Rust unit tests via `cargo test`, `--features custom-protocol`) verified
- [X] Principle VII (Pure `src/domain/`, DI `BackendGateway`, modular Rust & CSS, 0 dead code) verified
- [X] Principle VIII (100% clean-room implementation) verified
