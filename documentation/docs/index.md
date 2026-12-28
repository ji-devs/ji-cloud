# Jigzi developer book

How [Jigzi](https://jigzi.org), Jewish Interactive's platform for creating and playing learning activities ("JIGs"), is built, run and deployed. The code is in [ji-devs/ji-cloud](https://github.com/ji-devs/ji-cloud).
{ .lead }

<div class="start-links" markdown="1">

[Connect Claude to Jigzi](claude/index.md)
Make JIGs by asking Claude, through our MCP server.

[Set up the frontend](getting-started/frontend.md)
Tools, `.env` and npm packages.

[Run an app](getting-started/dev-commands.md)
Dev servers, the JIG player and module debug routes.

[Frontend overview](frontend/index.md)
How the site's apps are built from one TypeScript project.

[Backend](backend/index.md)
Run, test and deploy the API and pages servers.

[Architecture](architecture/index.md)
Diagrams of how the subsystems fit together, with links to the code.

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

The book is built with [Zensical](https://zensical.org) from `documentation/` in the repo. `.github/workflows/documentation.yml` publishes it to GitHub Pages at [ji-devs.github.io/ji-cloud/book](https://ji-devs.github.io/ji-cloud/book/) on every push to `sandbox`, together with the [TypeScript reference](https://ji-devs.github.io/ji-cloud/typescript/) and the [`shared` crate's API docs](https://ji-devs.github.io/ji-cloud/crate/shared/).

The TypeScript reference is made by [TypeDoc](https://typedoc.org) from the `/** */` comments in the frontend. `documentation/typescript/typedoc.json` lists the files it covers. Build it with `task docs:typescript`, then open `documentation/typescript/site/index.html`.

To edit it, change the Markdown under `documentation/docs/` and add new pages to `nav` in `documentation/zensical.toml`. Preview with live reload: `task docs:dev` from the repo root (needs [uv](https://docs.astral.sh/uv/) and [Task](https://taskfile.dev/installation/)), then open <http://127.0.0.1:8000/ji-cloud/book/>. `task docs:build` runs the same strict build as CI, which fails on broken links.
