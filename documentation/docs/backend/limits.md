# Limits

Admins set how much people can make, upload and use, on **Admin → Limits** (`/admin/limits`). A change needs no release: the API keeps to it at once, and people see the new number the next time they open or reload a page.
{ .lead }

## The rules

1. **Every limit is a setting.** What only a programmer should change isn't a limit in this sense: how much fits in one activity (such as the words of a puzzle), how large a request can be, and what the browser takes for itself, such as a font for Tracing (10 MB). That stays a constant beside the code it guards.
2. **One list.** `LimitName` has them all, each with its default, and the lowest and highest value an admin can choose. The highest is what the servers can take; the reasons are beside the numbers.
3. **No number twice.** Texts, error messages and docs don't repeat a number that can change. They ask for it, or do without.
4. **A lower limit takes nothing away.** It stops new things. A teacher with ten JIGs keeps them when three are allowed.
5. **The API decides** wherever it can. Playing, resources, courses and the upload boxes of the site are checked only in the browser (see [Billing and plans](../architecture/product/billing-and-plans.md)).

The budget for translating activities is a setting too, in **Admin → Search settings**.

## Good to know

- **The table `site_limit`** has only what admins changed. Everything else has its default.
- **Hourly limits** are counted in the memory of each running copy of the API, so with three copies a person can get up to three times as much. Daily limits are counted in the database.
- **Files that go through the API** can't be larger than 30 MB: Google's front door refuses a request of more than 32 MB before the API sees it. So an animation of 40 MB can't be uploaded today, only copied from a web address.
- **The guards of student sign-in** can't be set very low or very high. Too low locks a school out, too high lets somebody guess a password.

## How the others know

| Who | How |
|---|---|
| The site | `GET /v1/limits`, once per page load, by the first who needs one. Until the answer, or without one, a limit is its default (`LIMIT_DEFAULTS`, made by `task contract:generate`) |
| AI apps | In the answers and the guide of the [MCP server](../architecture/how-it-runs/mcp.md), which asks each time. Apps keep the descriptions of the tools for a long time, so those never have a number |
| Admins | `GET` and `PATCH /v1/admin/limits` |

Everybody can read the limits that the site or an app shows (`is_public`). The others, such as budgets and the guards of sign-in, are for admins only.

## Adding one

1. Add it to `LimitName`, its `ALL` and `rule`, and to `is_public` if the site or an AI app has to know it. Never rename one: its name is also its name in the table.
2. Run `task contract:generate` and `task frontend:client-meta`.
3. Read it in the API with `db::limits::all`.
4. Say what it does in `pages/admin/limits/names.ts`.
5. In the frontend, show it with `limit("…")`, and check it with `await askLimit("…")`.

## Where this lives in the code

- [`shared/rust/src/domain/limits.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/limits.rs) (the list)
- [`backend/api/src/db/limits.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/limits.rs) (what they are now)
- [`frontend/src/lib/limits.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/lib/limits.ts) (what the frontend knows)
- [`frontend/src/pages/admin/limits/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/pages/admin/limits/) (the admin page)

*Checked against the code on 2026-12-28.*
