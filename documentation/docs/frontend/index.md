# Frontend overview

The site is a set of single-page apps written in TypeScript with [SolidJS](https://www.solidjs.com) 2. They are one npm project, `frontend/`, and one source tree, `frontend/src`.
{ .lead }

## One bundle per area

A bundle is what the browser loads for one page. There is one for each part of the site (`home`, `user`, `community`, `classroom`, `kids`, `admin`), one for the asset editor and one for the asset player (`asset/edit`, `asset/play`), and an editor and a player for each module kind (`module/<kind>/edit`, `module/<kind>/play`).

The bundles are the directories of [`frontend/src/entries`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/entries) that hold an `index.tsx`. There is no other list of them, except the build matrix in `.github/workflows/frontend.yml`.

## What the source tree holds

| Directory of `frontend/src` | What is in it |
|---|---|
| `entries` | the start of each bundle, a few lines each |
| `pages` | the pages of the site |
| `module` | the module editors and players, and what they share |
| `ui` | components that any page or module can use, and the styles |
| `lib` | services without a view: API calls, routes, audio, storage, uploads |
| `contract` | the types and the client of the API, and the messages between iframes |

Code imports downwards only: `pages` may use `ui`, and `ui` never uses `pages`. [Layout and build](layout.md) has the rule.

## In the browser

1. The `pages` server sends the HTML page of the bundle ([`spa.html`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/templates/spa.html)).
2. The page loads `static/head.css` and the bundle's `js/index.js` from the frontend CDN. The script adds the bundle's own stylesheet.
3. The app reads the address, shows the matching page, and talks to the API (`api.jigzi.org`, or `api.sandbox.jigzi.org`).

Editors and the player show other bundles in iframes: a module's player inside its editor, and module players inside `asset/play`. The windows talk to each other with `postMessage` (`frontend/src/lib/iframe.ts`; the message types are in `frontend/src/contract/wire/iframe.ts`).

## I want to ...

| ... | Read |
|---|---|
| set up my computer | [Frontend setup](../getting-started/frontend.md) |
| run a page and change it | [Running apps](../getting-started/dev-commands.md) |
| add a page or a module kind | [New page or module](new-app.md) |
| build a screen from components | [Components and styles](components.md) |
| know what a review looks for | [Conventions](conventions.md) |
| write Solid 2 | [Solid 2 idioms](idioms.md) |
| call the API, or change a type of it | [API contract](contract.md) |
| send or receive a `postMessage` | [Messages between windows](messages.md) |
| find why a page shows an error, or nothing | [Crashes](crashes.md) |
| test | [Layout and build](layout.md#tests) |
| see how a change reaches the site | [From code to deploy](pipeline.md) |
| find something from the old frontend | [For developers of the old frontend](../migration/index.md) |

*Checked against the code on 2026-12-25.*
