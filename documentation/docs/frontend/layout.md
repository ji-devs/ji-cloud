# Layout and build

The frontend is one TypeScript project in `frontend/`: SolidJS 2 for the screens, Vite for the build, Vitest for the unit tests.
{ .lead }

## Project

| File | What it is |
|---|---|
| `frontend/package.json`, `frontend/package-lock.json` | The one npm project. Versions are exact. `task frontend:install` runs `npm ci` here. |
| `frontend/tsconfig.json` | Strict settings for the product code under `frontend/src` (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, no unused code), without Node's types, so `process` or `node:` modules in a bundle fail to compile. |
| `frontend/tsconfig.node.json` | The same settings plus Node's types, for the tests, `frontend/dev` and the build scripts. The contract's own check has its own. |
| `frontend/vite.config.ts` | The build and the unit tests. |
| `frontend/build-utils/build-bundles.mjs` | Builds the bundles, then writes the static files. |
| `frontend/build-utils/check-source.mjs` | The source rules that the compiler cannot check ([conventions](conventions.md)). |
| `frontend/build-utils/check-unused.mjs` | Finds files and exports of `frontend/src` that nothing uses. |
| `frontend/build-utils/gen-client-meta.mjs` | Derives `frontend/src/contract/client-meta.ts` from the generated contract. |

## Directories

```text
frontend/
  src/
    entries/<bundle>/index.tsx   the start of each bundle, a few lines
    pages/<app>/                 home, user, community, kids, classroom, admin, asset/edit, asset/play
    module/
      kinds/<kind>/{edit,play}   one module kind
      groups/{cards,design,wheel}  what the kinds of one family share
      systems/                   stickers, text, traces, backgrounds, theme picker, audio recorder, ...
      shell/{edit,play}          the frame of every editor and every player: loading, steps, history, saving, scoring
      legacy/                    the player of legacy JIGs
    ui/                          components any page or module can use; styles/tokens.css
    lib/                         services without a view: env, api, routes, storage, audio, stage, ...; no JSX
    contract/                    generated/ (never edited), wire/ (shapes the frontend owns), client.ts, index.ts
  static/                        files served as they are: icons, manifest.json, service-worker.js
  config/                        themes.json, fonts.json
  dev/                           tools for developers: server/ (the dev server), modules/ (the module page)
  build-utils/                   the build and check scripts, the CORS settings of the buckets
  dist/                          what a build writes (git-ignored)
```

**Imports go one way:** `entries` → `pages` or `module/kinds` → `module/groups` → `module/systems` and `module/shell` → `ui` → `lib` → `contract`.

- Two pages, two kinds or two groups never import each other, and neither do `systems` and `shell` (a test of a system may mount it inside the shell).
- An entry imports one page or one kind.
- Everything outside `contract/` imports the contract only through `frontend/src/contract/index.ts`.

`task frontend:check` fails on any other import, in every form: import and export declarations, `import()` and import types with a literal path, and `new URL("<path>", import.meta.url)`. An `import()` or such a URL with a computed path is refused, because no rule could check where it points.

## Bundles and the build

A bundle is what the pages server loads for one page. Its entry is `frontend/src/entries/<bundle>/index.tsx`, and the build finds the entries on disk.

`task frontend:bundles TARGET=local|sandbox|release [ONLY=home,user]` runs one Vite build per bundle into `frontend/dist`:

| Output | Rule |
|---|---|
| `<bundle>/js/index.js` | the entry, never hashed: the page template loads `{frontend}/<bundle>/js/index.js` |
| `<bundle>/js/<name>-<hash>.js` | lazy chunks, imported relative to the entry |
| `<bundle>/js/<name>-<hash>.css` | the bundle's CSS |
| `static/head.css` | `frontend/src/ui/styles/tokens.css`, unchanged |
| `static/vmsg.wasm` | the MP3 encoder of the microphone recorder, from the `vmsg` package |
| `static/*` | the files of `frontend/static`, unchanged |

One build per bundle keeps every chunk of a bundle inside its own `js/` directory, so a bundle can be uploaded on its own.

**The entry links its CSS.** The build adds one line at the top of each `index.js`. It links the bundle's CSS files, relative to the entry's own address, and waits for them before the rest runs. So the first render is styled, and the page template needs no hashed names. Vite loads the CSS of a lazy chunk with the chunk.

- If a stylesheet fails to load, the page renders without styles and without a message.
- The modules an entry imports are evaluated before that wait. They must do nothing on import: no listeners, no `postMessage`, no audio. Do such work when the page or the module renders.

**Targets.** `TARGET` selects the API, uploads and media hosts (`frontend/src/lib/env.ts`, which a test compares with `shared/rust/src/config.rs`) and what a crash shows (`JI_PANIC`, see [Crashes](crashes.md)). The `LOCAL_*` values of the root `.env` are written into the bundle when it is built. They come from the environment, else from the root `.env` only: `.env.local`, `.env.<mode>` and `VITE_*` variables are not read.

**Packages.** Product code imports `solid-js` and `@solidjs/web`. A few other packages are allowed in one place each; the list is in `frontend/build-utils/check-source.mjs`. The text editor of the modules is Slate, which needs React. Both stay inside `frontend/src/module/systems/text/`.

## Tasks

Run them from the repo root.

| Task | Does |
|---|---|
| `task frontend:install` | installs the npm packages (`npm ci`) |
| `task frontend:dev APP=<bundle>` | builds a bundle, rebuilds it on every change and serves it on port 4104 ([Running apps](../getting-started/dev-commands.md)) |
| `task frontend:dev:iframe APP=<bundle>` | the same on port 4105, for a page shown in an iframe |
| `task modules:dev` | the [developer page](#every-module-by-hand) of the module kinds |
| `task frontend:check` (in `task check`) | the types, the source rules, and the client metadata against the contract |
| `task frontend:test` (also `task test`) | the [unit tests](#tests), all of them or a selection |
| `task frontend:test:watch` | the unit tests that a change affects, again on every save |
| `task frontend:build ENV=sandbox\|release APP=<bundle>` | one bundle, as CI builds it |
| `task frontend:bundles TARGET=... [ONLY=...]` | many bundles, or all of them |
| `task modules:build [KIND=memory] [MODE=edit\|play] [TARGET=...] [JOBS=3] [OUT=...]` | the editors and players of the module kinds, several at a time |
| `task frontend:static` | only `frontend/dist/static` |
| `task frontend:bundles:watch BUNDLE=<bundle>`, `task frontend:bundles:serve [PORT=...]` | the two halves of `frontend:dev`: one watcher per bundle and one server, to work on several bundles at once |
| `task frontend:client-meta` | rewrites `client-meta.ts` after `task contract:generate` |

## Every module by hand

`task modules:dev` serves a page at `http://localhost:4107/` that lists every module kind and mode, with a link to its editor and one to its player. Nothing else has to run: no API, no database, no sign-in and no JIG. Use it to look at a change in any module, or to see what a kind does.

- The code comes straight from `frontend/src` through Vite's dev server, so a change shows at once and nothing is built first. The styles load in another way than in a build, so check a doubtful layout in a built bundle too.
- The modules are in `frontend/dev/modules/samples/<kind>.json`. To see a module with other data, change that file. A mode without a sample of its own gets the kind's first one, saved under that mode; the page says so. "New module" opens the editor as a teacher first sees it.
- A save is kept until the server stops, and the player of the same line shows it.
- The page's server answers the API calls a module makes on its own. Any other call gets a 501 and a line in the terminal: add its answer to `frontend/dev/modules/api.ts`. Uploads, the AI features and the screenshot service are not there.
- The pictures and sounds of the interface come from `LOCAL_MEDIA_URL`, or `media.jigzi.org` when it is not set. To try files that are not on the media host yet, put them in a directory laid out like it (`audio/module/...`, `ui/...`) and start the page with `JI_MEDIA_OVERLAY=<that directory>`.

The page is in `frontend/dev/modules/` with a Vite configuration of its own. A production build cannot hold it: `frontend/vite.config.ts` fails any build that meets code of `frontend/dev`, and `frontend/build-utils/build-bundles.test.ts` checks that it does.

## Tests

Unit and DOM tests sit next to the code as `<name>.test.ts` or `<name>.test.tsx` and run in Vitest. There are two groups: `dom` (jsdom and Solid's browser build) for everything under `frontend/src` except the contract, and `node` for `frontend/src/contract`, the build scripts and `frontend/dev`.

| You want | Run |
|---|---|
| all of them | `task test` |
| one file, directory or feature | `task test -- kinds/memory` (part of a path) |
| only what your branch affects | `task test -- --changed origin/sandbox` |
| them to run while you work | `task frontend:test:watch`, or with `-- kinds/memory` |

CI does not run them for a pull request into `sandbox`, so that trying something there stays quick. A pull request into `master` cannot be merged until they pass ([CI/CD](../operations/ci-cd.md#pull-request-checks)).

When you write one:

- Render a component with `render` from `@solidjs/web` into a container.
- Call `flush()` before you assert on anything that a signal write changed.
- Give a module a fake API with `vi.stubGlobal("fetch", ...)`; tests read no `.env`.
- `window` itself cannot be replaced, only what is in it. `frontend/src/lib/iframe-windows.test.ts` shows what to do when a test needs another one.

The only test in a real browser is that of [the player on an iPad](../operations/ci-cd.md#the-player-on-an-ipad), which runs only when somebody starts it. Look at a visible change yourself, with `task modules:dev` or `task frontend:dev`.

*Checked against the code on 2026-12-25.*
