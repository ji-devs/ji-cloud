# Frontend overview

The site is a set of single-page apps written in Rust and compiled to WebAssembly, with their markup and styles in custom elements.
{ .lead }

## One app per area

There's an app for each part of the site: `home`, `user`, `community`, `classroom`, `kids` and `admin`; the asset editor and player (`asset/edit`, `asset/play`); and an editor and a player for each module kind (`module/<kind>/edit`, `module/<kind>/play`). The full list is in `frontend/available-app.mjs`.

## Two halves of each app

| | Rust | Elements |
|---|---|---|
| **Where** | `frontend/apps/crates/entry/<app>`, plus the shared `components` and `utils` crates | `frontend/elements` |
| **Built with** | [dominator](https://github.com/Pauan/rust-dominator), compiled to Wasm | lit-element (web components) |
| **Owns** | state, routing, events, API calls | markup and styles |

Rust creates elements by tag name, sets their properties and slots, and listens to their events. API requests and responses use types from the `shared` crate, so the frontend and backend can't disagree about them.

## In the browser

1. The `pages` server sends the app's HTML page.
2. The page loads the app's `custom-elements.js` and Wasm from the frontend CDN.
3. The app talks to the API (`api.jigzi.org`, or `api.sandbox.jigzi.org`).

Editors and the player show other apps in iframes: a module's player inside its editor, and module players inside `asset/play`. The apps talk to each other with `postMessage` (`frontend/apps/crates/utils/src/iframe.rs`).

## Read next

- [From code to deploy](pipeline.md)
- [Running apps](../getting-started/dev-commands.md)
- [Why custom elements](elements/index.md)
