# Frontend overview

The site is a set of single-page apps, one per area: `home`, `user`, `community`, `classroom`, `kids`, `admin`, the asset editor and player (`asset/edit`, `asset/play`), and an editor and player for each module kind (`module/<kind>/edit`, `module/<kind>/play`). The full list is in `frontend/available-app.mjs`.

Each app has two halves:

- **Rust** (`frontend/apps/crates/entry/<app>`, plus the shared `components` and `utils` crates): written with [dominator](https://github.com/Pauan/rust-dominator) and compiled to Wasm. It owns state, routing, events and API calls, using the request/response types from the `shared` crate.
- **Elements** (`frontend/elements`): custom elements written with lit-element. They own markup and styles. Rust creates them by tag name, sets their properties and slots, and listens to their events.

In the browser, the `pages` server sends the app's HTML page. It loads the app's `custom-elements.js` and Wasm from the frontend CDN, and the app then talks to the API (`api.jigzi.org` / `api.sandbox.jigzi.org`). Editors and the player show other apps in iframes, such as a module's player inside its editor, or module players inside `asset/play`. The apps talk to each other with `postMessage` (`frontend/apps/crates/utils/src/iframe.rs`).

See also:

- [Elements and Stories](./elements-and-stories/overview.md): how to write elements
- [Frontend pipeline](../infrastructure/engineering/pipelines/frontend.md): from code to deploy
- [Dev mode commands](../infrastructure/engineering/commands/commands.md): running apps locally
