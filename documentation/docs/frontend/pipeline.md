# Frontend pipeline

1. **Elements** (`frontend/elements`): markup and styles are custom elements written with lit-element. Each app has a bundle, `frontend/elements/src/_bundles/<app>/imports.ts`, which imports the elements that app uses. It's built to `frontend/elements/dist/<app>/custom-elements.js`.
2. **App** (`frontend/apps/crates/entry/<app>`): Rust/dominator code creates those elements by tag name (`html!("asset-card", { ... })`), sets their properties and slots, and holds the state, events and API calls. The shared types for API calls come from the `shared` crate.
3. **Local dev**: `cargo make local-main-no-media <app>` watches both and live-reloads. See [Dev mode commands](../getting-started/dev-commands.md).
4. **Pull request**: for PRs that touch frontend or shared code, `.github/workflows/frontend-pr.yml` runs `cargo check` and `cargo fmt --check` on `frontend/apps`.
5. **Deploy**: a push to `sandbox` (sandbox site) or `master` (release site) runs `.github/workflows/frontend.yml`. It builds every app and every module's `edit` and `play` app, plus their element bundles, and copies them to the frontend storage bucket, which is served through the CDN. The `pages` server renders each app's HTML page from `backend/pages/templates/spa.html`, which loads them.
