# Hosting and deployment

What runs where, for the release and sandbox environments.
{ .lead }

Release and sandbox are separate copies of the system: the sandbox site talks to the sandbox API, which uses the sandbox database and buckets. Only the media and legacy hosts are shared. Pushing to `master` deploys release, and pushing to `sandbox` deploys sandbox (see [CI/CD](ci-cd.md)).

| Host (release / sandbox) | Serves | Runs on |
|---|---|---|
| `jigzi.org` / `sandbox.jigzi.org` | the HTML page for each app, which loads the app from `frontend.*` | Cloud Run `ji-cloud-pages(-sandbox)` |
| `api.jigzi.org` / `api.sandbox.jigzi.org` | the API (`/v1/...`) | Cloud Run `ji-cloud-api(-sandbox)` |
| `frontend.jigzi.org` / `frontend.sandbox.jigzi.org` | the built apps and `static/` | bucket and Fastly |
| `uploads.jigzi.org` / `uploads.sandbox.jigzi.org` | user uploads | bucket and Fastly |
| `media.jigzi.org` | UI media (shared) | bucket and Fastly |
| `legacy.jigzi.org` | legacy JIG content (shared) | bucket; whether a CDN fronts it isn't recorded in the repo |

The hosts are defined in `shared/rust/src/config.rs` (`RemoteTarget`) and `frontend/src/lib/env.ts`.

## Good to know

- There's no load balancer. The pages server does its own `www.` redirect.
- The sandbox pages site is behind HTTP basic auth. That's why a local frontend loads the JIG player from your machine, not from sandbox (see [Running apps](../getting-started/dev-commands.md#playing-jigs-locally)).
- A pages service can load the apps from another address than its own `frontend.*` host, set with `PAGES_FRONTEND_URL` (`backend/pages/src/templates/spa.rs`). It is meant for trying another frontend build beside the normal one, such as from a prefix in the frontend bucket.
- Play links for JIGs, playlists and courses are signed by the API, and the pages server checks them when `ENABLE_URL_SIGNATURE_VERIFICATION` is on (see [Signed play links](../backend/auth.md#signed-play-links)).
