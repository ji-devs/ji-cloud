# From code to deploy

How a frontend change travels from your editor to the live site.
{ .lead }

1. **Write** in `frontend/src`. `task frontend:dev APP=<app>` (from the repo root) builds the bundle, rebuilds it on every change and reloads the browser. See [Running apps](../getting-started/dev-commands.md).
2. **Check** with `task frontend:check` (types and source rules) and `task test` (unit tests; add `-- kinds/memory` for a part of them). `task check` runs all static checks of the repo.
3. **Pull request**: `pr.yml` runs the static checks for the parts the change touches, and the unit tests only when the pull request goes to `master`. See [CI/CD](../operations/ci-cd.md#pull-request-checks).
4. **Deploy**: a push to `sandbox` (sandbox site) or `master` (release site) runs `frontend.yml`. It builds every bundle with `task frontend:build` and copies it to the frontend bucket behind the CDN, together with the static files.
5. **Serving**: the `pages` server renders each app's HTML page from `backend/pages/templates/spa.html`, which loads the bundle.

## What lies in the bucket

| Path | What it is | Uploaded with |
|---|---|---|
| `<app>/js/index.js` | the entry of a bundle; the name never changes | |
| `<app>/js/<name>-<hash>.js`, `.css` | its lazy parts and its styles; a change gives a new name | |
| `home`, `user`, `community`, `classroom`, `kids`, `admin`, `asset/edit`, `asset/play` | the page bundles | `gsutil cp`: files of earlier builds stay |
| `module/<kind>/edit`, `module/<kind>/play` | the module bundles | `gsutil rsync -d`: files that are not in the new build are deleted |
| `static/` | `head.css`, `vmsg.wasm`, the icons, `manifest.json`, `service-worker.js` | `gsutil rsync -d` |

A module page that loaded its entry just before a deploy, and asks for a hashed file just after, does not find it. Reloading the page repairs that. A page bundle does not have this gap, because its old files stay. Both kinds have a smaller one: `gsutil -m` uploads files side by side, so for a moment the new entry can be there before its stylesheet or lazy file. Reloading repairs that too.

## Build targets

A bundle is built for one target, `local`, `sandbox` or `release`, which decides the hosts it talks to. See [Local, sandbox and release](../architecture/operations/environments.md).

*Checked against the code on 2026-12-25.*
