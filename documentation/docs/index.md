# Ji Cloud developer book

How [Jigzi](https://jigzi.org), Jewish Interactive's platform for creating and playing learning activities ("JIGs"), is built, run and deployed. The code is in [ji-devs/ji-cloud](https://github.com/ji-devs/ji-cloud).
{ .lead }

<div class="start-links" markdown="1">

[Set up the frontend](getting-started/frontend.md)
Tools, `.env` and npm dependencies.

[Run an app](getting-started/dev-commands.md)
Dev servers, the JIG player and module debug routes.

[Frontend overview](frontend/index.md)
How the Rust apps and custom elements fit together.

[Backend](backend/index.md)
Run, test and deploy the API and pages servers.

</div>

## Where things are

| | Release | Sandbox |
|---|---|---|
| Site | [jigzi.org](https://jigzi.org) | [sandbox.jigzi.org](https://sandbox.jigzi.org) (password-protected) |
| API | `api.jigzi.org` | `api.sandbox.jigzi.org` |
| Git branch that deploys it | `master` | `sandbox` |

API endpoints are defined in `shared/rust/src/api/endpoints`. Pull requests target `sandbox`. Releasing means bringing `master` up to date with `sandbox`.

For the big picture, read [Hosting and deployment](operations/index.md) and the [Directory structure](reference/directory-structure.md).

## About this book

The book is built with [Zensical](https://zensical.org) from `documentation/` in the repo, and published by `.github/workflows/documentation.yml` on every push to `sandbox` (to [ji-cloud-sandbox-docs.firebaseapp.com/book](https://ji-cloud-sandbox-docs.firebaseapp.com/book/)) or `master`. The same deploy publishes the [`shared` crate's API docs](https://ji-cloud-sandbox-docs.firebaseapp.com/crate/shared/).

To edit it, change the Markdown under `documentation/docs/` and add new pages to `nav` in `documentation/zensical.toml`. Preview with live reload: `cargo make dev` in `documentation/` (needs [uv](https://docs.astral.sh/uv/)), then open <http://127.0.0.1:8000/book/>. `cargo make build` runs the same strict build as CI, which fails on broken links.
