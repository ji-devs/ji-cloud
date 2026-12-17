# Hosting and deployment

Release and sandbox are separate, except for the shared media and legacy hosts: the sandbox site talks to the sandbox API, which uses the sandbox database and buckets. The `master` branch deploys release and `sandbox` deploys sandbox (see [CI/CD](../../setup/ci-cd/ci_cd.md)).

| Host (release / sandbox) | What | Runs on |
|---|---|---|
| `jigzi.org` / `sandbox.jigzi.org` | the pages server: an HTML page per app, which loads the app from `frontend.*` | Cloud Run `ji-cloud-pages(-sandbox)` |
| `api.jigzi.org` / `api.sandbox.jigzi.org` | the API (`/v1/...`) | Cloud Run `ji-cloud-api(-sandbox)` |
| `frontend.jigzi.org` / `frontend.sandbox.jigzi.org` | built apps (`<app>/js/...`, `<app>/elements/...`) and `static/` | bucket + Fastly |
| `uploads.jigzi.org` / `uploads.sandbox.jigzi.org` | user uploads | bucket + Fastly |
| `media.jigzi.org` | UI media, shared | bucket + Fastly |
| `legacy.jigzi.org` | legacy JIG content, shared | bucket (CDN not recorded in the repo) |

The hosts are defined in `shared/rust/src/config.rs` (`RemoteTarget`) and `frontend/config/constants.js`.

Notes:

- There is no load balancer. The pages server does its own `www.` redirect (`backend/pages/src/server.rs`).
- The sandbox pages site is behind HTTP basic auth, which is why a local frontend shouldn't embed it (see [Dev mode commands](../commands/commands.md)).
- Play links for JIGs, playlists and courses are signed by the API; the pages server checks the signature when `ENABLE_URL_SIGNATURE_VERIFICATION` is on (see [Authentication](../auth/auth.md#signed-asset-urls)).
