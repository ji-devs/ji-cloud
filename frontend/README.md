# Jigzi frontend

The pages, the module editors and the module players of [jigzi.org](https://jigzi.org): one TypeScript project with SolidJS 2, built with Vite.

From the repo root:

```sh
task frontend:install        # once, and after package-lock.json changes
task frontend:dev APP=home   # http://localhost:4104/
task modules:dev             # every module on sample data: http://localhost:4107/
task frontend:check          # types and source rules
task test                    # unit tests; add "-- home" for a part of them
```

The code is in `src`. Start with [Frontend overview](https://ji-devs.github.io/ji-cloud/book/frontend/) and [Layout and build](https://ji-devs.github.io/ji-cloud/book/frontend/layout/) in the developer book (`documentation/docs/frontend` in this repo).
