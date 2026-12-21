---
hide:
  - toc
---

# Module framework

Every [module](../product/glossary.md#module) editor is the same generic state machine, `GenericState`, filled in with the module's own types. Modules then build on one of two group bases: cards (pairs of words or pictures) or design (stickers on a canvas). Changing the generic layer touches all 14 editors; changing a group base touches 4 or 10. Legacy has a player but no editor.

Related: [Developing a module](module-development.md) · [Database model](database-model.md) · [Risk map](../operations/risk-map.md)

[![Module framework](../../assets/diagrams/module-framework-generics.drawio.svg)](../../assets/diagrams/module-framework-generics.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## Editor phases

[![Module framework: Editor phases](../../assets/diagrams/module-framework-editor-phases.drawio.svg)](../../assets/diagrams/module-framework-editor-phases.drawio.svg)

## Group bases

### _groups::cards · 4 modules

**memory, flashcards, matching, card-quiz**  
`CardsBase`: card pairs, lookup, shared edit and play screens

### _groups::design · 10 modules + the legacy player

**cover, poster, tapping-board, drag-drop, find-answer, tracing, word-puzzles, video, embed, resource-cover** (+ legacy, play only)  
stickers, backgrounds, traces

## Player side

**`components/module/_common/play`**  
`GenericState<RawData, Mode, Step, Base>`; scoring and timers; talks to the JIG player by `postMessage`

!!! warning "Saved data is JSON of Body"
    **Saved data is JSON of Body** in `jig_data_module.contents`: renaming a field or variant breaks saved [JIGs](../product/glossary.md#jig) unless you migrate the stored data.

## Media a new module needs on the CDN

A module's UI images, fonts and editor header tips are served from the media bucket (`gs://ji-cloud-media-origin-eu-001`, served as `https://media.jigzi.org` for both sandbox and release), not from this repo. Upload them to the bucket directly; don't commit them. Use `Cache-Control: public, max-age=86400` and the right content type, like the existing files.

| Path on `media.jigzi.org` | Used by |
|---|---|
| `ui/module/<kind>/edit/choose/<mode>{,-hover}.png` (340 × 340) | the editor's choose-mode screen |
| `ui/entry/jig/modules/large/<kind>{,-hover}.svg` | the module picker and the JIG editor's module window |
| `ui/entry/jig/modules/small/<kind>.svg` | the JIG editor sidebar |
| `config/module/_header/tips/<kind>.json` | the editor header's title and help tips |

## Where this lives in the code

- [`frontend/apps/crates/components/src/module/_common/edit/entry/state.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/components/src/module/_common/edit/entry/state.rs) (`GenericState`, `Phase`)
- [`frontend/apps/crates/components/src/module/_common/edit/entry/README.md`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/components/src/module/_common/edit/entry/README.md)
- [`frontend/apps/crates/components/src/module/_common/play/entry/state.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/components/src/module/_common/play/entry/state.rs)
- [`frontend/apps/crates/components/src/module/_groups/cards/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/apps/crates/components/src/module/_groups/cards)
- [`frontend/apps/crates/components/src/module/_groups/design/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/apps/crates/components/src/module/_groups/design)
- [`shared/rust/src/domain/module/body.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/module/body.rs) (`Body`, `BodyExt`)
- [`frontend/apps/crates/entry/module/memory/edit/src/state.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/entry/module/memory/edit/src/state.rs) (how one module fills in the generics)

*Checked against the code at commit 3f232e6 (2026-12-17).*
