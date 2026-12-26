# MCP server

Lets AI apps such as Claude make JIGs in a person's own account. The app talks to our MCP server, and the MCP server talks to the API.
{ .lead }

Related: [Custom Activities](html-packages.md) · [Authentication](auth.md) · [Draft and live](draft-and-live.md)

## The rules

1. **Only what was made for apps.** An app's access opens the routes under `/v1/agent`, and no others. A new API route is closed to apps until somebody adds it there.
2. **Only the person's own drafts.** An app reaches the JIGs that the person is the author of, not those of a school, a student or, for an admin, everybody. Nothing an app does changes what is live.
3. **People publish.** An app can't publish a JIG or delete one. It gives the person the links to look at the draft and to publish it.
4. **The API decides.** Limits, permissions and checks are in the API. The MCP server holds no data and no secrets, and can do nothing that the app's token doesn't allow.

## Letting an app in

This is OAuth 2.1 with PKCE, as the MCP standard asks. Our API is the authorization server (`backend/api/src/service/connected_app.rs`).

| Step | What happens |
|---|---|
| Find | The MCP server names the API as the place to sign in, and `/.well-known/oauth-authorization-server` lists the addresses |
| Register | `POST /v1/oauth/register`: the app gives its name and the addresses it may be sent back to. Nothing is saved: the `client_id` it gets holds these details, encrypted |
| Ask | The app opens `/user/connect-app` on the site. The person signs in if needed, sees who asks, and says yes or no. The page shows **which site** gets the access, because an app can call itself anything |
| Fetch | `POST /v1/oauth/token`: the app swaps the code from the yes for an access token (1 hour) and a refresh token |
| Use | The MCP server swaps the access token for an **agent token** (15 minutes) at `POST /v1/oauth/exchange`, and calls `/v1/agent` with that. The app's own token isn't passed on, which MCP forbids |

A yes is a row in `connected_app`, and every request looks for it. So access ends at once when the person removes the app in their settings, signs out everywhere by resetting their password, or is blocked. An app that isn't used for 90 days has to ask again.

What protects it:

- **Every rule is checked in the API**, behind `/v1/agent`. The MCP server has no secret of its own and nothing depends on it: an app could make the swap for an agent token itself.
- **Codes** work once, for ten minutes, for the same app, address and PKCE proof. A wrong try uses the code up.
- **Refresh tokens** change with each use. The one before works for two more minutes and gives the same answer, in case that got lost. If it turns up later, somebody has a copy, and the access ends.
- **The database holds hashes** of codes and refresh tokens, not the tokens.
- **Addresses** to go back to must be `https`, on the person's own computer, or one of a few known desktop apps (`APP_SCHEMES`).
- **The app must name our MCP server** as the `resource` (`RemoteTarget::mcp_urls`). Otherwise somebody else's MCP server could have an app fetch a token for it, and use it here.
- **The approval page** can't be shown inside another page.
- **An admin who is signed in as someone else** can't let an app into that account.

## What an app may do

The routes are in `backend/api/src/http/endpoints/agent.rs`, and their types in `shared/rust/src/domain/agent.rs`.

| Routes | Notes |
|---|---|
| `/v1/agent/jig` | List, make and read JIGs, and change their details. A free plan's limit on JIGs holds here too |
| `/v1/agent/jig/{id}/module` | Add, change, move and remove activities. The first is the cover, which can't be moved or removed. At most 50 |
| `/v1/agent/image` | Search the picture library, or have a picture made: not after 40 in a day, those from the editor included |
| `/v1/agent/html-package` | Upload a [Custom Activity](html-packages.md) as a zip or as text, ask for its check and read the answer. The limits for people hold for apps too |

- **A change names the `version` that it started from**, a hash of the saved content. If the person changed the activity in the editor meanwhile, the answer is 409, and the app has to read it again. So an app never overwrites an activity it hasn't seen. The JIG's name, description and settings have no version: the last change counts.
- **An app can only add a Custom Activity that passed its check**, and only the person's own.
- **A JIG that the AI Creator is building** can't be changed until that's finished.
- **Links to the draft** (`previewUrl`) are signed. Anyone who has one can play the draft, without signing in. They have no end date, and keep working after the app is removed.

## Where this lives in the code

- [`backend/api/src/service/connected_app.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/connected_app.rs) (letting apps in) and [`db/connected_app.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/connected_app.rs)
- [`backend/api/src/http/endpoints/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/src/http/endpoints/): `oauth_server.rs` (for apps), `connected_app.rs` (for the person) and `agent.rs`
- [`frontend/src/pages/user/connect-app/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/pages/user/connect-app/) (the page that asks) and `settings/connected-apps.tsx`

*Checked against the code on 2026-12-26.*
