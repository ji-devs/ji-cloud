# Internal tooling

The tasks you run from the repo root, and the scripts and tools outside the apps and servers.
{ .lead }

## Tasks

Everything runs through [Task](https://taskfile.dev/installation/) 3. Run `task` from the repo root, or any directory below it, to list every task. The root [`Taskfile.yml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/Taskfile.yml) includes one file per area from [`taskfiles/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/taskfiles). Ports, directories, and the names of Google Cloud projects, services and buckets are in `taskfiles/config.yml`.

| Task | What it does |
|---|---|
| `task setup` | checks that the tools and `.env` are in place; installs nothing |
| `task dev APP=<app>`, `task build ENV=sandbox\|release APP=<app>` | short for `task frontend:dev` and `task frontend:build` |
| `task check` | every static check: the task setup, the frontend, the GitHub workflows (needs `actionlint`) and the generated API contract |
| `task test [-- <part of a path>]` | the frontend's unit tests, all or a part ([more](../frontend/layout.md#tests)) |
| `task verify` | `check`, `test`, `docs:build` and `docs:typescript`; run it before pushing |
| `task clean` | deletes `frontend/dist`, `documentation/site` and `documentation/typescript/site`; keeps `node_modules` and the Cargo targets |

The other tasks are grouped by the start of their name:

| Group | For |
|---|---|
| `frontend:*`, `modules:*` | [Layout and build](../frontend/layout.md#tasks), [Running apps](../getting-started/dev-commands.md) |
| `contract:*` | [API contract](../frontend/contract.md) |
| `api:*`, `pages:*` | [the backend servers](../backend/index.md) |
| `db:*` | [Database](../getting-started/database.md) |
| `docs:*` | [this book and the TypeScript reference](../index.md#about-this-book) |
| `deploy:*` | [deploying by hand](../operations/ci-cd.md#deploying-by-hand) |
| `tasks:*` | checks of the task setup and of `.env` |

Task loads the root [`.env`](../getting-started/env.md) for every task.

A description that starts with `REMOTE:` means that the task talks to Google Cloud. Those are the `deploy:*` tasks, `db:proxy-sandbox`, `db:proxy-release`, and `api:dev-proxy`, which runs your local API on the shared sandbox database.

### Troubleshooting

| What you see | What to do |
|---|---|
| `... missing required variables: APP` | the app is a variable: `task frontend:dev APP=home`, not `task frontend:dev home` |
| `The frontend dependencies are not installed` | run `task frontend:install`, and again when `package-lock.json` changes |
| `Address already in use` on port 8080 | `api:dev` and `pages:dev` use the same port; run one at a time |
| `systemfd: command not found`, or `no such command: watch` | `cargo install systemfd cargo-watch` |
| `check-env: .env has values that Task reads differently ...` | see [Quoting values](../getting-started/env.md#quoting-values) |
| `contract:check: ... differs from its commit after regeneration` | run `task contract:generate` and commit `frontend/src/contract/generated`; the check compares with the last commit |
| `Refusing to deploy ...` | see [Deploying by hand](../operations/ci-cd.md#deploying-by-hand) |

Ctrl-C stops everything that a dev task started.

## Used every day

- `frontend/dev/server`: the dev server of `task frontend:dev`, which also serves the local media.
- `frontend/dev/modules`: the page of `task modules:dev`, with every module on sample data ([more](../frontend/layout.md#every-module-by-hand)).
- `frontend/dev/ipad`: the check of [the player on an iPad](../operations/ci-cd.md#the-player-on-an-ipad).
- `frontend/build-utils`: the build, the source checks and the bucket [CORS](../operations/cors.md) settings.
- `build-utils/task-checks`: the checks of the task setup and of `.env` (`task tasks:check`).

## Ad-hoc tools

None of these run in CI. Read the code before using one.

- `build-utils/db_local`: an older docker-compose Postgres (see [Database](../getting-started/database.md)).
- `build-utils/batch-tag`, `build-utils/batch-user-jigs`: one-off batch jobs against the API (e.g. queue screenshots for all of a user's JIGs).
- `build-utils/legacy-player`: shell scripts from the legacy JIG migration.
- `backend/util`: `media-refresh`, `s3-key-migrate` and `cloud-fn-sticker-resize`, one-off maintenance tools.

!!! warning "Broken"
    `build-utils/image-upload` depends on a `config/rust` crate that no longer exists, so it doesn't build.

*Checked against the code on 2026-12-25.*
