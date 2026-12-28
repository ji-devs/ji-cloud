---
hide:
  - toc
---

# Code dependencies

The frontend is one TypeScript project that builds 38 bundles. The API and the pages server are Rust. Both sides rest on the shared crate: the servers use it directly, and the frontend uses the TypeScript that is generated from it. Arrows point from a part to what it depends on, so a change ripples upward: edit `shared/rust` and every server rebuilds; edit `frontend/src/lib` and every bundle does.

Related: [Architecture](../index.md) · [Module framework](module-framework.md) · [Layout and build](../../frontend/layout.md) · [Risk map](../operations/risk-map.md)

[![Code dependencies](../../assets/diagrams/crate-dependencies.drawio.svg)](../../assets/diagrams/crate-dependencies.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

!!! note "Inside the frontend"
    Imports go one way, from the entries down to the contract. Two pages, or two module kinds, never import each other. `task frontend:check` fails on any other import.

!!! note "The contract is generated"
    After a change to a type or an endpoint in `shared/rust`, run `task contract:generate` and commit the result. `task contract:check` fails in the pull request when it is missing. See [API contract](../../frontend/contract.md).

!!! warning "Orphan"
    `build-utils/image-upload` needs a `config/rust` crate that no longer exists, so it doesn't build.

!!! warning "Lock files and toolchain"
    Each backend crate has its own `Cargo.lock`, and `rust-toolchain.toml` asks for nightly with no date, so the compiler can change under you. The npm packages of the frontend are locked in one file.

!!! note "Feature flags"
    The servers use the shared crate with its `backend` feature, which adds the sqlx and actix parts. The contract is generated with it too.

## Where this lives in the code

- [`frontend/package.json`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/package.json)
- [`frontend/src/entries/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/entries) (one directory per bundle)
- [`frontend/build-utils/check-source.mjs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/build-utils/check-source.mjs) (the import rules)
- [`shared/rust/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/Cargo.toml) (the features)
- [`backend/api/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/Cargo.toml)
- [`backend/pages/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/Cargo.toml)
- [`backend/ji_core/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/ji_core/Cargo.toml)
- [`rust-toolchain.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/rust-toolchain.toml)

*Checked against the code on 2026-12-25.*
