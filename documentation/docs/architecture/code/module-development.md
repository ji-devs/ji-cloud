---
hide:
  - toc
---

# Developing a module

Each activity is a pair of apps, an editor and a player, built on shared [module](../product/glossary.md#module) frameworks so steps, undo history, autosave and scoring come for free. At runtime both run in iframes inside the [JIG](../product/glossary.md#jig) editor or player and talk to their host with `postMessage`; the editor saves straight to the API.

Related: [Module framework](module-framework.md) · [Draft and live](../how-it-runs/draft-and-live.md) · [Background jobs](../operations/background-jobs.md) · [Local, sandbox and release](../operations/environments.md)

[![Developing a module](../../assets/diagrams/module-development-steps.drawio.svg)](../../assets/diagrams/module-development-steps.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## At runtime: modules run in iframes

[![Developing a module: At runtime: modules run in iframes](../../assets/diagrams/module-development-runtime.drawio.svg)](../../assets/diagrams/module-development-runtime.drawio.svg)

!!! note "Adding a new module kind touches"
    - shared: `ModuleKind` (its number is stored in the DB), a Body variant and `body/<kind>.rs`
    - the generated contract (`task contract:generate`, `task frontend:client-meta`), and `BodyByKind` in `frontend/src/contract/adapters.ts`
    - `frontend/src/module/kinds/<kind>/edit` and `/play`: the module itself
    - `frontend/src/entries/module/<kind>/edit/index.tsx` and `/play/index.tsx`: the start of its two bundles
    - `frontend/dev/modules/samples/<kind>.json`: a saved module for the [developer page](../../frontend/layout.md#every-module-by-hand) (`task modules:dev`)
    - the build matrix of the modules in `.github/workflows/frontend.yml`

    [New page or module](../../frontend/new-app.md) goes through it step by step.

## Modules that students make

Students make JIGs in KidZone's studio, not in the `edit` apps. The studio has a small editor for each kind in `STUDENT_MODULES` (`shared/rust/src/domain/class.rs`), which reads and writes the same body as the `edit` app. When you change a module's body, check its editor in `frontend/src/pages/kids/studio/` too. To let students make another kind, add it to `STUDENT_MODULES` (and to its copy in `frontend/src/lib/classmate.ts`), write its editor and add it to `newEditor` and `openEditor` (`studio/editor.ts`), and say when it's finished in `is_finished` (`shared/rust/src/domain/student.rs`). The API uses that to refuse an unfinished JIG that a student tries to show the teacher.

## Where this lives in the code

- [`shared/rust/src/domain/module.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/module.rs)
- [`shared/rust/src/domain/module/body/memory.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/module/body/memory.rs)
- [`frontend/src/module/kinds/memory/edit/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/module/kinds/memory/edit/)
- [`frontend/src/module/kinds/memory/play/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/module/kinds/memory/play/)
- [`frontend/src/entries/module/memory/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/entries/module/memory/)
- [`frontend/src/module/shell/edit/entry/actions.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/module/shell/edit/entry/actions.ts) (saving)
- [`frontend/src/contract/wire/iframe.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/contract/wire/iframe.ts) (the messages between frames)
- [`frontend/src/lib/iframe.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/lib/iframe.ts) (sending and receiving them)
- [`frontend/src/pages/asset/edit/edit/module-iframe/module-iframe.tsx`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/pages/asset/edit/edit/module-iframe/module-iframe.tsx)
- [`frontend/src/pages/asset/play/jig/jig-player.tsx`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/pages/asset/play/jig/jig-player.tsx)
- [`frontend/src/pages/asset/play/jig/actions.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/pages/asset/play/jig/actions.ts)
- [`.github/workflows/frontend.yml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/.github/workflows/frontend.yml)

*Checked against the code on 2026-12-25.*
