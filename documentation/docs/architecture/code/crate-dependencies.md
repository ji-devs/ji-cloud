---
hide:
  - toc
---

# Crate dependencies

35 Rust apps compile to WASM for the browser, two servers and a few tools compile natively, and everything rests on the shared crate. Arrows point from a crate to what it depends on, so a change ripples upward: edit shared and every app and server rebuilds; edit components and all 35 WASM apps do.

Related: [Architecture](../index.md) · [Module framework](module-framework.md) · [Risk map](../operations/risk-map.md)

[![Crate dependencies](../../assets/diagrams/crate-dependencies.drawio.svg)](../../assets/diagrams/crate-dependencies.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

!!! note "Direct dependencies"
    Every app also depends on utils and shared directly; the arrows show the main layering only.

!!! warning "Orphans"
    renderer and `dev/showcase` are commented out of the workspace; templates-builder and image-upload need a config/rust crate that no longer exists.

!!! warning "Lock files and toolchain"
    Each backend crate has its own `Cargo.lock`, and `rust-toolchain.toml` asks for nightly with no date, so the compiler can change under you.

!!! note "Feature flags"
    The WASM workspace pins shared with feature wasm; the servers use feature backend, so code behind one feature can break the other.

## Where this lives in the code

- [`frontend/apps/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/Cargo.toml) (workspace members)
- [`shared/rust/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/Cargo.toml) (features `wasm` and `backend`)
- [`backend/api/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/Cargo.toml)
- [`backend/pages/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/Cargo.toml)
- [`backend/ji_core/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/ji_core/Cargo.toml)
- [`rust-toolchain.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/rust-toolchain.toml)

*Checked against the code at commit 3f232e6 (2026-12-17), and updated for later changes up to commit dcf516d.*
