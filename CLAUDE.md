# ji-cloud

The code behind [jigzi.org](https://jigzi.org), where teachers create, share and
play interactive lessons called **JIGs**. A JIG is an ordered list of
**modules** (activities such as a memory game, poster or video).

## Branches

- Start all work on a new branch from the latest `sandbox`, named like
  `feature/...`, `fix/...` or `chore/...`. Any change is fine on a branch.
- Changes reach `sandbox` only through a GitHub pull request with `sandbox` as
  its base. Never push to `sandbox` directly.
- Never push to `master`, branch from it, or open a feature pull request
  against it. `master` is the live site, and is updated only by merging
  `sandbox` into it on GitHub.
- People may merge their own pull requests, once every CI check has passed.
  Never bypass a failing check; fix the cause.
- Merging deploys: `sandbox` to https://sandbox.jigzi.org, `master` to
  https://jigzi.org.
- A branch can hold several features or fixes. Once it's merged, start the next
  work on a new branch from the latest `sandbox`.
- Don't create git worktrees. Work in the main checkout.
- When starting new work, delete local branches that are already merged into
  `origin/sandbox`, with `git branch -d`. Never force-delete (`-D`) a branch
  without asking, and never delete `sandbox` or `master`.

## Working with people

- Anyone may work on any part of the repo. Don't turn work away, or tell
  someone to find a programmer, because of the area it touches.
- Explain things in plain language, and match the technical level of the person
  you're talking to.
- Ask about what the feature should do when that's unclear. Make routine
  technical choices yourself, and say what you chose.
- When a change carries a real risk (losing data, breaking saved JIGs, exposing
  private information), say so plainly, then handle it safely.

## Where things are

| Path | What it is |
|---|---|
| `frontend/apps` | The web apps, in Rust compiled to WASM. One app per site area, plus an `edit` and a `play` app per module |
| `frontend/elements` | The TypeScript web components (Lit) that the apps draw their screens with |
| `backend/api` | The API server (Rust, Postgres). Migrations are in `migrations/` |
| `backend/pages` | The server for the HTML pages that load the apps |
| `shared/rust` | Types and API routes used by both frontend and backend |
| `documentation/docs` | The dev book. Read the relevant page before working in an unfamiliar area |

Good starting points in `documentation/docs/architecture`:
`product/glossary.md` (what the terms mean), `code/module-development.md`, and
`operations/risk-map.md` (what breaks easily).

## Easy to get wrong

- **Saved module content** is stored as JSON. Renaming or removing a field or
  variant in a module's body breaks existing JIGs unless the data is migrated.
- **Migrations** run automatically when the API starts, on whichever database
  it's connected to. `cargo make dev-proxy` connects to the shared sandbox
  database, so don't use it with an unmerged migration. Never edit a migration
  that has been merged; add a new one.
- **SQL queries**: after changing a query or the schema, run
  `cargo sqlx prepare` in the affected backend crate and commit `.sqlx/`.
- **Changes to `shared/rust`** affect the frontend and the backend, so check
  both. They deploy separately, so each must cope with the other's old version
  for a while.
- **Secrets** live in `.env`. Never commit it or print its values.

## Who does what

- **You, in the main session, are the Senior Engineer.** You do the
  implementation and make the routine decisions.
- **`tech-lead`** reviews finished work before a pull request goes up. Ask it for
  advice earlier only when you're genuinely unsure about something that would be
  costly to get wrong.
- **`user-tester`** tries a change the way a user would. Use it before a pull
  request goes up, when asked, or when a change is risky enough to need it. Do
  small checks while building yourself.
- **`design-ui`** is the skill for anything people see.

The `deploy-to-sandbox` skill runs the reviews at the right time.

## Keeping the code tidy

- Look for an existing component, element or helper before writing a new one.
  Extend it rather than making a near-copy.
- Follow the patterns of the code around the change. Don't add a new library or
  a second way of doing something without a good reason, and say so if you do.
- Remove what the change replaces: unused code, old files, commented-out code
  and debugging leftovers.
- Give each feature or fix its own commits, and list them all in the pull
  request. Mention other problems you notice, and ask before fixing them.
- Fix the cause of a problem rather than hiding the symptom. If a shortcut is
  unavoidable, say so in the pull request.

## Before calling something done

CI runs only format and compile checks, not tests, so check the work yourself:

1. Run `cargo fmt --all` and `cargo check` for each Rust workspace you affected
   (add `--manifest-path`, e.g. `frontend/apps/Cargo.toml`). Warnings fail CI
   for the frontend.
2. For visible changes, how to check is the person's choice: trying it in their
   own browser from a local link, Claude running automated tests in Chrome (the
   `frontend-dev` skill covers both), or pushing without checking. Offer, but
   don't insist, and don't open a browser unasked. The `user-tester` run before
   a pull request doesn't need asking, but they can skip it.
3. For backend changes, run the relevant tests in `backend/api/tests`.
4. Update the dev book if the change makes it wrong.
5. Say what you tested and what you didn't.
