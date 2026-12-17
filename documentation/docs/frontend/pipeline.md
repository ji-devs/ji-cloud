# From code to deploy

How a frontend change travels from your editor to the live site.
{ .lead }

1. **Elements** (`frontend/elements`): markup and styles are custom elements. Each app has a bundle, `frontend/elements/src/_bundles/<app>/imports.ts`, listing the elements it uses, which builds to `frontend/elements/dist/<app>/custom-elements.js`.
2. **App** (`frontend/apps/crates/entry/<app>`): Rust code creates those elements by tag name, for example `html!("asset-card", { ... })`, sets their properties and slots, and holds the state, events and API calls.
3. **Local development**: `cargo make local-main-no-media <app>` watches both halves and reloads the browser. See [Running apps](../getting-started/dev-commands.md).
4. **Pull request**: if it touches frontend or shared code, `frontend-pr.yml` runs `cargo check` and `cargo fmt --check` on `frontend/apps`.
5. **Deploy**: a push to `sandbox` (sandbox site) or `master` (release site) runs `frontend.yml`. It builds every app, every module's `edit` and `play` app, and their element bundles, and copies them to the frontend bucket behind the CDN.
6. **Serving**: the `pages` server renders each app's HTML page from `backend/pages/templates/spa.html`, which loads those files.
