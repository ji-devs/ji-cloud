---
hide:
  - toc
---

# Developing a module

Each activity is a pair of WASM apps, an editor and a player, built on shared [module](../product/glossary.md#module) frameworks so steps, undo history, autosave and scoring come for free. At runtime both run in iframes inside the [JIG](../product/glossary.md#jig) editor or player and talk to their host with `postMessage`; the editor saves straight to the API.

Related: [Module framework](module-framework.md) · [Draft and live](../how-it-runs/draft-and-live.md) · [Background jobs](../operations/background-jobs.md) · [Local, sandbox and release](../operations/environments.md)

[![Developing a module](../../assets/diagrams/module-development-steps.drawio.svg)](../../assets/diagrams/module-development-steps.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## At runtime: modules run in iframes

[![Developing a module: At runtime: modules run in iframes](../../assets/diagrams/module-development-runtime.drawio.svg)](../../assets/diagrams/module-development-runtime.drawio.svg)

!!! note "Adding a new module kind touches"
    - shared: `ModuleKind` (its number is stored in the DB), a Body variant and `body/<kind>.rs`
    - `frontend/apps/Cargo.toml` members and `frontend/available-app.mjs`
    - `entry/module/<kind>/edit` and `/play` crates
    - `frontend/elements/src/module/<kind>`
    - both build matrices in `.github/workflows/frontend.yml`

## Modules that students make

Students make JIGs in KidZone's studio, not in the `edit` apps. The studio has a small editor for each kind in `STUDENT_MODULES` (`shared/rust/src/domain/class.rs`), which reads and writes the same body as the `edit` app. When you change a module's body, check its editor in `frontend/apps/crates/entry/kids/src/kidzone/studio/` too. To let students make another kind, add it to `STUDENT_MODULES` implement `Editor` for it (`studio/editor.rs`), and say when it's finished in `is_finished` (`shared/rust/src/domain/student.rs`). The API uses that to refuse an unfinished JIG that a student tries to show the teacher.

## Where this lives in the code

- [`shared/rust/src/domain/module.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/module.rs)
- [`shared/rust/src/domain/module/body/memory.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/module/body/memory.rs)
- [`frontend/elements/src/module/memory/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/elements/src/module/memory)
- [`frontend/apps/crates/entry/module/memory/edit/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/apps/crates/entry/module/memory/edit)
- [`frontend/apps/crates/entry/module/memory/play/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/apps/crates/entry/module/memory/play)
- [`frontend/apps/crates/components/src/module/_common/edit/entry/actions.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/components/src/module/_common/edit/entry/actions.rs) (`save`)
- [`frontend/apps/crates/utils/src/iframe.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/utils/src/iframe.rs) (all message enums)
- [`frontend/apps/crates/entry/asset/edit/src/edit/module_iframe/dom.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/entry/asset/edit/src/edit/module_iframe/dom.rs)
- [`frontend/apps/crates/entry/asset/play/src/jig/dom.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/entry/asset/play/src/jig/dom.rs)
- [`frontend/apps/crates/entry/asset/play/src/jig/actions.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/entry/asset/play/src/jig/actions.rs)
- [`frontend/available-app.mjs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/available-app.mjs)
- [`frontend/apps/Cargo.toml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/Cargo.toml)
- [`.github/workflows/frontend.yml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/.github/workflows/frontend.yml)

*Checked against the code at commit 3f232e6 (2026-12-17).*
