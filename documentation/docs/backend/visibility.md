# Visibility

Admins choose what everybody else sees, on **Admin → Visibility** (`/admin/visibility`). A change needs no release: people have it the next time they open or reload a page.
{ .lead }

## What can be hidden

- **Every activity**, except the cover.
- **AI Creator:** making a whole JIG with AI, and its page. What's being made is finished.
- **AI pictures:** "Generate with AI" in the image picker.
- **AI word suggestions** in Word Puzzles.
- **Connected AI apps:** new connections, and the work of the apps that are connected. They go on when it's shown again.
- **ClassMate for every teacher:** hidden, only teachers with [early access](auth.md#classmate) have it.
- **Students making JIGs** in KidZone.

## The rules

1. **Hiding stops new uses only.** JIGs that have a hidden activity still play, and the activity can still be edited. A copy of a whole JIG keeps its hidden activities too.
2. **Admins see everything** that the server can offer. An admin who is signed in *as* a teacher sees what the teacher sees.
3. **Students have what their teacher has**, so an admin's own class can be used to try something out.
4. **The API decides.** The frontend only keeps hidden things off the screen.

| What is asked for | The API's answer when it's hidden |
|---|---|
| Adding an activity | 409 |
| AI Creator, AI pictures, word suggestions | 501, as without an AI key |
| Connected AI apps, or adding an activity through one | 400, with a message that the app shows |
| ClassMate | 403 |

## Defaults

The table `site_visibility` only has what an admin has changed. Everything else has its default for the environment. On the live site, Tracing, Word Puzzles, the two wheels, Custom Activities, the AI Creator and ClassMate start hidden; elsewhere only ClassMate does.

Custom Activities can't be shown on a site where they [aren't set up](../architecture/how-it-runs/html-packages.md#going-live), and there admins don't see them either.

## Adding something

1. Add an activity to `HIDEABLE_MODULES`, or a feature to `SiteFeature` and its `ALL`. Run `task contract:generate` and `task frontend:client-meta`.
2. For a feature, refuse new uses in the API with `has_feature`, and keep it off the screen with `isFeatureVisible`. Activities need neither.
3. Name a feature in `pages/admin/visibility/names.ts`.

## Where this lives in the code

- [`shared/rust/src/domain/visibility.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/visibility.rs) (what can be hidden, and the defaults)
- [`backend/api/src/db/visibility.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/visibility.rs) (who has what)
- [`frontend/src/lib/visibility.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/lib/visibility.ts) (what the frontend knows)
- [`frontend/src/pages/admin/visibility/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/pages/admin/visibility/) (the admin page)

*Checked against the code on 2026-12-28.*
