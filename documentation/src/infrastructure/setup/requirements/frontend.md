# Frontend one-time setup

## Requirements

- [Rust](https://www.rust-lang.org/tools/install). The nightly toolchain is picked up from `rust-toolchain.toml` in the repo root. Add the Wasm target to it (it isn't installed automatically): `rustup target add wasm32-unknown-unknown`, run inside the repo.
- [cargo-make](https://github.com/sagiegurari/cargo-make): `cargo install cargo-make`
- [Node.js](https://nodejs.org/) with npm. CI uses Node 20.

## Setup

1. Clone [ji-devs/ji-cloud](https://github.com/ji-devs/ji-cloud). The `sandbox` branch is the default to branch from.
2. Get the team `.env` from a teammate and put it in the repo root. Don't build one from `.env.sample` unless you have to: it has no secrets, such as `FONTAWESOME_NPM_AUTH_TOKEN`. Then change the personal values:
   - `LOCAL_API_AUTH_OVERRIDE`: a saved sandbox login. If it's someone else's, every API call runs as them. Comment it out or use your own.
   - `LOCAL_CDN_MEDIA_DIR`: your local copy of the media folder (see [Media](../media/media.md)), or `""` if you don't have one (then use the `-no-media` tasks).
3. Check that these are set as in `.env.sample`: `LOCAL_API_URL`, `LOCAL_UPLOADS_URL`, `LOCAL_MEDIA_URL`, `LOCAL_LEGACY_URL`, and `LOCAL_PAGES_URL_IFRAME="http://localhost:4105"`. Leave `LOCAL_PAGES_URL` and `LOCAL_FRONTEND_URL` unset, so links between apps stay on localhost.
4. Install the npm dependencies in `frontend/apps`, `frontend/build-utils` and `frontend/elements`. `elements` needs `FONTAWESOME_NPM_AUTH_TOKEN` exported in your shell for the Font Awesome Pro packages.

`bash .claude/skills/frontend-dev/scripts/setup.sh` checks step 3 and does step 4: it checks the tools and `.env`, warns about values that look like someone else's, and installs missing npm dependencies (exporting the token from `.env`).

Then start an app: see [Dev mode commands](../../engineering/commands/commands.md).
