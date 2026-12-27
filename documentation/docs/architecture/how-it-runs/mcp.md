# MCP server

Lets AI apps such as Claude make JIGs in a person's own account. The app talks to our MCP server, and the MCP server talks to the API.
{ .lead }

!!! tip "Just want to use it?"
    Go to [Connect Claude](#connect-claude).

Related: [Custom Activities](html-packages.md) · [Authentication](auth.md) · [Draft and live](draft-and-live.md)

## Connect Claude

The address of the server, which Claude calls the *remote MCP server URL*:

| Site | Address |
|---|---|
| Sandbox | `https://ji-cloud-mcp-sandbox-wlv5av7voq-ew.a.run.app/mcp`, and `https://mcp.sandbox.jigzi.org/mcp` once its [domain](#its-own-account-and-domain) is set up |
| Production (jigzi.org) | `https://mcp.jigzi.org/mcp`, after the [release](../../operations/production-readiness.md#mcp-server) |

### Claude Desktop, claude.ai and the phone app

A connector belongs to your Claude account, so adding it in one of them adds it to all.

1. Open **Customize → Connectors** in Claude Desktop, or [claude.ai/customize/connectors](https://claude.ai/customize/connectors) in a browser.
2. Choose **+ Add**, then **Add custom connector**.
3. Paste the address from the table, with `/mcp` at the end, and choose **Continue**.
4. Name it, for example "Jigzi sandbox". Leave the sign-in method on **OAuth**, with **Automatic registration (DCR)**, and choose **Add**.
5. A Jigzi page opens in your browser. Sign in with your Jigzi account if it asks, check that it says **claude.ai**, and allow it. On sandbox, the browser may first ask for the site's own login: the name is `jigzi`, and the password stays empty.
6. In a chat, open **+ → Connectors** and switch Jigzi on.

Then ask for a JIG, for example: *"Make a JIG about Noah's Ark for kindergarten: a poster with the story, a memory game with the animals, and a small game of your own in which the children bring the animals into the ark."* Claude answers with a link to look at the draft, one to edit it, and one to publish it.

- **Team and Enterprise plans:** an owner adds the connector first, under **Organization settings → Connectors → Add → Custom → Web**. Everybody then finds it under Customize → Connectors, and chooses **Connect**.
- **The free plan** allows one custom connector.
- **To end the access**, remove the app in Jigzi, under Settings → Connected apps. Removing the connector in Claude only makes Claude forget it.
- **Not in `claude_desktop_config.json`:** that file is for servers that run on your own computer.

### Claude Code

```sh
claude mcp add --transport http jigzi https://ji-cloud-mcp-sandbox-wlv5av7voq-ew.a.run.app/mcp
```

Then start `claude`, type `/mcp`, choose jigzi and sign in. Claude Code can build and try a Custom Activity on your own computer before it uploads it, which suits bigger ones.

### When it doesn't work

| What you see | What to do |
|---|---|
| Claude can't reach the server | Check that the address ends in `/mcp`. `task mcp:smoke TARGET=sandbox` asks the server whether it works |
| It worked, and now asks to sign in again | The app wasn't used for 90 days, was removed in Jigzi, or the password was reset. Connect again |
| "This activity was changed since you read it" | You changed it in the editor meanwhile. Claude reads it again by itself |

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
| `/v1/agent/jig/{id}/module/{id}/source` | The [source](html-packages.md#the-source) of a Custom Activity: read whether there is one and what is in it, read a text file, download the zip, upload a new one and have it checked. An app can't remove a source |

- **A change names the `version` that it started from**, a hash of the saved content. If the person changed the activity in the editor meanwhile, the answer is 409, and the app has to read it again. So an app never overwrites an activity it hasn't seen. The JIG's name, description and settings have no version: the last change counts.
- **An app can only add a Custom Activity that passed its check**, and only the person's own.
- **A source is reached only through a JIG that is the person's own**, also for an admin, who gets every source in the editor.
- **A JIG that the AI Creator is building** can't be changed until that's finished.
- **Links to the draft** (`previewUrl`) are signed. Anyone who has one can play the draft, without signing in. They have no end date, and keep working after the app is removed.

- **At most 40 pictures a day.** Each one asked for counts, also one that was refused: more than 40 asked for at the same moment can all be refused and still use up the day.

## The server

A small TypeScript service on Cloud Run, in `backend/mcp`. It saves nothing, and turns what an AI writes into what the API stores. In memory, it keeps agent tokens until shortly before they end, the sizes of pictures, and the lists of ages and affiliations.

- **It uses the frontend's own code** for the content of activities: the types, themes, sizes of text and pictures, and the rules for when an activity is complete. So a change in `frontend/src` can change this server too, and its workflow runs for those folders. `build.mjs` puts everything in one file.
- **An AI writes a simple form**, and never sees the stored JSON: "this text, there, as a heading". `src/content/` holds one file per group of activity types, with the form (a Zod schema), how to turn it into the stored body, and how to read a body back. The AI names an element that it keeps with `from`.
- **A change touches only what's different** (`src/content/changes.ts`). What the AI sends back as it read it doesn't count. What the form can't say, such as one red word in a text, stays.
- **What's wrong is said in words.** A `ToolError` is for the AI, which then tries again. Anything else is our fault: it goes to the log, and the AI hears only that something went wrong.

### The tools

| Tools | What they do |
|---|---|
| `get_guide` | The instructions, by topic: how a good JIG is made, design, themes, ages and each activity type. The AI reads what it needs, so that its memory isn't full from the start |
| `list_jigs`, `get_jig`, `create_jig`, `update_jig` | The person's JIGs, and their details |
| `get_activity`, `add_activity`, `update_activity`, `move_activity`, `remove_activity` | One activity at a time |
| `view_activity` | A picture of an activity as it is saved, from the [screenshot service](../operations/background-jobs.md) |
| `search_images`, `generate_image` | Pictures from the library, or new ones |
| `start_custom_activity_upload`, `submit_custom_activity_files`, `check_custom_activity` | A Custom Activity: an address to upload a zip to, or the files as text, and then its check |
| `get_custom_activity_source`, `start_custom_activity_source_upload`, `submit_custom_activity_source_files`, `check_custom_activity_source` | Its source: the files and an address for the zip, or one text file; and a new source, in the same two ways |

An app that can run programs, such as Claude Code, uploads a zip to an address that is signed for that one file. An app that can't, such as a plain chat, sends the files as text. Both end in the same [check](html-packages.md).

### Changing a Custom Activity

An app can change a Custom Activity, or make another version of it, only from its [source](html-packages.md#the-source).

- **It is told at once.** `get_activity` says whether there is a source, and what follows from that. The same is in the instructions that every app gets, and in the guide. Without a source, the app has to tell the person, and not rebuild the activity from what plays. Nothing can stop an app that has the files anyway, such as the one that made them; so this is an instruction, not a lock.
- **It is asked for a source.** After an app adds an activity or gives it a new version, the answer asks for the source of that version. A copy that an app makes doesn't get the original's source by itself, because it was made from a changed one.
- **A source is other people's text.** Its prompts are meant for an AI, so an app will tend to follow them. Each answer that has any of it says what it may be followed in (how the activity is built) and what not (anything else), and whether another person uploaded it. The [check](html-packages.md#the-source) looks for harmful instructions too. The texts are in `src/source.ts`.

### Working on it

```sh
task mcp:install
task mcp:check   # types
task mcp:test    # tests, against a made-up API; needs port 4113 free
task mcp:dev     # http://localhost:4113/mcp
```

`task mcp:dev` needs the local API (`task api:dev`, with `LOCAL_API_URL=http://localhost:8080` in `.env`), because each API lets in only the apps of its own MCP server. Add it to Claude Code with the local address. Claude Desktop can't reach it, because its connectors call from Anthropic's servers.

**A new activity type** needs an entry in `src/content/`, one in `ACTIVITY_TYPES` in `src/content/index.ts`, and a topic in `src/guide.ts`. A test fails while one of them is missing. **When the format of a module changes**, its file there has to change with it; the type check finds most of this.

### Deploys

The workflow "MCP - Backend" deploys it from `sandbox` and `master`, and then runs `task mcp:smoke`, which fails if the server can't be reached or can't reach the API.

#### Its own account and domain

An owner of the Google Cloud project runs this twice per environment, before and after the first deploy:

```sh
bash backend/mcp/setup.sh sandbox
```

The first time, it makes `mcp-server`, a Google account without any rights that the server runs as, and lets GitHub use it. The second time, it opens the server to the internet and connects `mcp.sandbox.jigzi.org` (or `mcp.jigzi.org`). At the end it shows the DNS records to add for jigzi.org. Until they are there, the `run.app` address works. That address is fixed: it belongs to the project and the service's name. Both are in `RemoteTarget::mcp_urls` and `backend/mcp/src/config.ts`, and a test compares them.

## Where this lives in the code

- [`backend/mcp/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/mcp): `src/server.ts` (the tools), `src/guide.ts` (the instructions), `src/content/` (the activity types), `src/source.ts` (what is said about a source), `src/auth.ts` and `src/main.ts`

- [`backend/api/src/service/connected_app.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/connected_app.rs) (letting apps in) and [`db/connected_app.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/connected_app.rs)
- [`backend/api/src/http/endpoints/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/src/http/endpoints/): `oauth_server.rs` (for apps), `connected_app.rs` (for the person) and `agent.rs`
- [`frontend/src/pages/user/connect-app/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/pages/user/connect-app/) (the page that asks) and `settings/connected-apps.tsx`

*Checked against the code on 2026-12-26.*
