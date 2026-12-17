# Frontend setup

Everything you need once, before running any frontend app. For frontend-only work you don't need a backend: the apps use the deployed sandbox API.
{ .lead }

## Install the tools

- **Rust**, from [rustup](https://www.rust-lang.org/tools/install). The repo's `rust-toolchain.toml` selects nightly automatically, but you need to add the Wasm target yourself. Run this inside the repo:

    ```sh
    rustup target add wasm32-unknown-unknown
    ```

- **cargo-make**:

    ```sh
    cargo install cargo-make
    ```

- **[Node.js](https://nodejs.org/)** with npm. CI uses Node 20.

## Set up the repo

1. Clone [ji-devs/ji-cloud](https://github.com/ji-devs/ji-cloud). Branch from `sandbox`.
2. Get the team's `.env` from a teammate and put it in the repo root. Don't start from `.env.sample` if you can avoid it: it has no secrets, such as `FONTAWESOME_NPM_AUTH_TOKEN`.
3. Change the values that are personal to whoever gave you the file:
    - `LOCAL_API_AUTH_OVERRIDE` is a saved sandbox login. If it's someone else's, every API call you make runs as them. Comment it out, or replace it with your own.
    - `LOCAL_CDN_MEDIA_DIR` is a local copy of the media folder (see [Media](../operations/media.md)). Set it to `""` if you don't have one, and use the `-no-media` tasks.
4. Run the setup check from the repo root:

    ```sh
    bash .claude/skills/frontend-dev/scripts/setup.sh
    ```

    It checks your tools and `.env`, warns about values that look like someone else's, and installs the npm dependencies in `frontend/apps`, `frontend/build-utils` and `frontend/elements`. Fix any `FAIL` lines it prints.

!!! info "What the setup check expects in `.env`"
    - `LOCAL_API_URL`, `LOCAL_UPLOADS_URL`, `LOCAL_MEDIA_URL` and `LOCAL_LEGACY_URL` set as in `.env.sample`, pointing at sandbox.
    - `LOCAL_PAGES_URL_IFRAME="http://localhost:4105"`, so the JIG player and module previews load from your machine.
    - `LOCAL_PAGES_URL` and `LOCAL_FRONTEND_URL` left unset, so links between apps stay on localhost.

    Installing `frontend/elements` by hand needs `FONTAWESOME_NPM_AUTH_TOKEN` exported in your shell; the script does that for you.

Next: [run an app](dev-commands.md).
