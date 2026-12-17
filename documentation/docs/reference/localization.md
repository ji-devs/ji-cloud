# Localization

The site's interface is **English only**; there's no translation system. The content, on the other hand, can be in many languages.
{ .lead }

## The interface

- The original plan was Mozilla's [Project Fluent](https://projectfluent.org/). It never went beyond a stub: the `localization` git submodule ([ji-devs/ji-cloud-localization](https://github.com/ji-devs/ji-cloud-localization)) holds only a `fluent` folder, hasn't changed since January 2021, and nothing in the code reads it (`@fluent/bundle` is still a devDependency of `frontend/elements` and `frontend/storybook`, but nothing imports it). A fresh clone doesn't need it (`git submodule update` is optional).
- To keep a later migration easy, displayable strings live in constants prefixed `STR_`, outside render code. This holds both in the elements (see [Code style - Elements](../frontend/elements/code-style.md)) and in the Rust apps.
- A few texts are loaded as JSON from the media CDN's config folder instead of being compiled in, e.g. the module editors' header tips (`module/_header/tips/<kind>.json`, via `config_cdn_url`).

## The content

- JIGs and other assets have a content language, chosen from the list in `frontend/apps/crates/utils/src/languages.rs`.
- The `translate-descriptions` scheduled job uses Google Translate to store translations of image, JIG, resource and playlist descriptions (`backend/api/src/translate.rs`, needs `GOOGLE_API_KEY`).
- JIGs can be played right-to-left: the player takes a `direction` option (`ltr`/`rtl`), set in the JIG's settings, and the modules support Hebrew text and fonts.
