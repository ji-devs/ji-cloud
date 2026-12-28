# Frontend setup

Everything you need once, before you run a page. You don't need a backend: a local frontend uses the deployed sandbox API.
{ .lead }

## Install the tools

- **[Node.js](https://nodejs.org/)** with npm: version 24 is what CI uses. 22.22.2 or later in the 22 line, 24.15 or later, and 26 also work.
- **[Task](https://taskfile.dev/installation/)**, which runs the project's tasks. Pick any install method from that page, for example `brew install go-task` on macOS.

You don't need Rust, Docker or a database. `task setup` checks the tools of the whole repo, so it reports a missing `rustup`, `cargo` or `uv` as an error. For frontend work you can ignore those three (`uv` builds this book); the setup check below looks only at what the frontend needs.

## Set up the repo

1. Clone [ji-devs/ji-cloud](https://github.com/ji-devs/ji-cloud). Branch from `sandbox`.
2. Get the team's `.env` from a teammate and put it in the repo root. For frontend work a copy of `.env.sample` is enough too: it has the right addresses, but no secrets.
3. Change the values that are personal to whoever gave you the file:
    - `LOCAL_API_AUTH_OVERRIDE` is a saved sandbox login. If it's someone else's, every API call you make runs as them. Comment it out, or replace it with your own.
    - `LOCAL_CDN_MEDIA_DIR` is a local copy of the media folder (see [Media](../operations/media.md)). Set it to `""` if you don't have one, and run the dev server without `MEDIA=true`.
4. Run the setup check from the repo root:

    ```sh
    bash .claude/skills/frontend-dev/scripts/setup.sh
    ```

    It checks your tools and `.env`, warns about values that look like someone else's, and installs the npm packages if they are missing. Fix any `FAIL` lines it prints.

!!! info "What the setup check expects in `.env`"
    - `LOCAL_API_URL`, `LOCAL_UPLOADS_URL`, `LOCAL_MEDIA_URL` and `LOCAL_LEGACY_URL` set as in `.env.sample`, pointing at the deployed servers.
    - `LOCAL_PAGES_URL_IFRAME="http://localhost:4105"`, so the JIG player and module previews load from your machine.
    - `LOCAL_PAGES_URL` and `LOCAL_FRONTEND_URL` left unset, so links between pages stay on localhost.

After you pull changes to `frontend/package-lock.json`, run `task frontend:install`.

Next: [run a page](dev-commands.md).

*Checked against the code on 2026-12-25.*
