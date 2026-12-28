# MCP server

Lets AI apps such as Claude make JIGs in a person's own account. The app talks to our MCP server, and the MCP server talks to the API.
{ .lead }

!!! tip "Just want to use it?"
    Go to [Connect Claude to Jigzi](../../claude/index.md).

Related: [Custom Activities](html-packages.md) · [Authentication](auth.md) · [Draft and live](draft-and-live.md)

## The big picture

[![An AI app calls the MCP server, which calls the API. The person looks at the draft on jigzi.org and publishes it](../../assets/diagrams/mcp-overview.drawio.svg)](../../assets/diagrams/mcp-overview.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

1. The person asks the AI app for a JIG. The app reads the instructions (`get_guide`) and picks tools.
2. For each tool, the MCP server swaps the app's token for a short one of our own, turns the simple form that the AI wrote into the content that Jigzi stores, and calls the API.
3. The API checks everything again, and saves it in the draft.
4. The app gets links back, and gives them to the person: to play the draft, to edit it and to publish it.

Files don't go through the MCP server. The app sends a picture or a zip straight to a signed address that a tool gives it.

## The rules

1. **Only what was made for apps.** An app's access opens the routes under `/v1/agent`, and no others. A new API route is closed to apps until somebody adds it there.
2. **Only the person's own drafts.** An app reaches the JIGs that the person is the author of, not those of a school, a student or, for an admin, everybody. Nothing an app does changes what is live.
3. **People publish.** An app can't publish a JIG or delete one. It gives the person the links to look at the draft and to publish it.
4. **The API decides.** Limits, permissions and checks are in the API. The MCP server holds no data and no secrets, and can do nothing that the app's token doesn't allow.

## Letting an app in

This is OAuth 2.1 with PKCE, as the MCP standard asks. Our API is the authorization server (`backend/api/src/service/connected_app.rs`).

[![The steps from finding the place to sign in to the first request, and how removing the app ends the access](../../assets/diagrams/mcp-sign-in.drawio.svg)](../../assets/diagrams/mcp-sign-in.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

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
| `/v1/agent/jig` | List, make and read JIGs, and change their details and settings. A free plan's limit on JIGs holds here too |
| `/v1/agent/jig/{id}/module` | Add, change, move and remove activities. The first is the cover, which can't be moved or removed |
| `/v1/agent/image` | Search the picture library, list the person's own pictures, [upload](#pictures) one, or have one made. The limits for a day count those from the editor too: one for pictures that are made, and one for all new pictures, after which an app can upload no more (files sent at the same moment can go a little over that) |
| `/v1/agent/audio/upload` | [Upload](#recordings) sound files. The limit for a day doesn't count those from the editor |
| `/v1/agent/html-package` | Upload a [Custom Activity](html-packages.md) as a zip or as text, ask for its check and read the answer. The limits for people hold for apps too |
| `/v1/agent/jig/{id}/module/{id}/source` | The [source](html-packages.md#the-source) of a Custom Activity: read whether there is one and what is in it, read a text file, download the zip, upload a new one and have it checked. An app can't remove a source |

- **A change names the `version` that it started from**, a hash of the saved content. If the person changed the activity in the editor meanwhile, the answer is 409, and the app has to read it again. So an app never overwrites an activity it hasn't seen. The JIG's name, description and settings have no version: the last change counts.
- **An app can only add a Custom Activity that passed its check**, and only the person's own.
- **A source is reached only through a JIG that is the person's own**, also for an admin, who gets every source in the editor.
- **A JIG that the AI Creator is building** can't be changed until that's finished.
- **Links to the draft** (`previewUrl`) are signed. Anyone who has one can play the draft, without signing in. They have no end date, and keep working after the app is removed.
- **Admins set the [limits](../../backend/limits.md)** of AI apps: pictures made, new pictures and sound files in a day, and activities, files and links for the teacher in a JIG. Each picture asked for counts, also one that was refused: more than the limit asked for at the same moment can all be refused and still use up the day. The daily limit in dollars for everybody's pictures holds here too.

## Pictures

A picture is named `Global/<id>.png` (Jigzi's library), `User/<id>.png` (the person's own) or `Web/<id>.png` (from the web search in the editor). The AI uses that name in every activity.

**Uploading one** gives the same result as [My pictures](../../backend/uploads.md#my-pictures) or the Upload button in the editor, with the same sizes and limits:

1. `start_image_upload` asks the API for an address (`POST /v1/agent/image/upload`).
2. The address holds a ticket: which connected app it's for, the picture's name, and whether it's a background. It's encrypted and works for an hour. So a program such as `curl` can use it without ever seeing a token, and it can do nothing but add pictures. It ends early if the person removes the app. Until then, it takes more than one file, and since it's part of the address, Google's request logs have it.
3. The app sends the file there with one `PUT` request. The API reads it, makes the sizes and answers with the picture's name.

This goes to the API and not straight to storage, like uploads from the editor, because the API makes the sizes.

**When an app can't send files**, as in most plain chats, the AI sees a picture that somebody drops in the chat but can't pass the file on. The AI then gives the person the link to **My pictures** in Jigzi, where they drop it in, and finds it with `list_my_images`.

## Recordings

A recording is an MP3 file, named `User/<id>.mp3`. An app can put one wherever the editor can, in every type of activity that the tools can make: `get_guide("sound")` lists the places. `get_activity` names those that are there, with the address of each.

**Uploading** works as for [pictures](#pictures): `start_audio_upload` gives an address with a ticket (`POST /v1/agent/audio/upload`), and the app sends the MP3 there with a `PUT` request. A ticket for sound takes no pictures, and the other way round. The API refuses what doesn't start like an MP3 file, and files that are [too large](../../backend/limits.md).

- **A recording goes with its text.** If the AI changes a text, its recording goes away, unless the AI names one beside the new text.
- **Who uploaded it** is saved in `agent_audio`, only for the limit of the day. `user_audio_library.user_id` stays empty, as it is for uploads from the editor: a user with recordings couldn't be deleted otherwise.

## What the tools can change

Everything in a JIG that a person can change in the editor, apart from what is in the list below. So **a new field in a module, or a new setting of a JIG, needs its place in the tools too**.

| What | Where |
|---|---|
| A link from a text or picture on the cover or a poster to another activity, for a menu | `link` in an element. The AI names an activity by its `id`, and the link is saved with its `stableId` (`src/content/links.ts`) |
| Hover effects, and elements that a click hides or shows | `hover`, `hideOnClick` and `showOnClick`, on the cover, posters and Tracing, as in the editor |
| Texts with parts that look different, fonts, a box behind a text | `parts`, `font` and `boxColor`, in every text on the stage |
| Points, feedback sounds, keywords, who can find the JIG, and files and links for the teacher | `update_jig` (`src/details.ts`) |
| The two wheels | `src/content/wheels.ts` |

What an AI can't change:

- **A Dig Site and a Say It**: they have no type in the tools yet. An AI sees that one is in the JIG, and can move or remove it.
- **Where a hand-drawn area runs**, and letters to trace that a person drew. It can move and stretch the areas, or take rectangles and ellipses.
- **Where each word is** in a word search or a crossword. It can choose the size of the grid, and ask for another layout.
- **PDF files for the teacher**: it can keep, rename or remove those that are there, but not upload one. It can give a link to one.
- **The question banks** of Assess & Review.
- **What an admin sets**: the author, extra search words and the lock of a JIG.

## Making a Custom Activity

[![Getting pictures, building on the app's own computer, uploading once, the check that puts the library's pictures in, and adding it to the JIG](../../assets/diagrams/mcp-custom-activity.drawio.svg)](../../assets/diagrams/mcp-custom-activity.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

The app builds and tries the activity on its own computer, and uploads it when it's nearly final. A picture from Jigzi has the path `jigzi/<name>` in the folder, such as `jigzi/Global/<id>.png`. The app downloads it to that path to try the activity, and doesn't have to upload it: [the check puts it in](html-packages.md#pictures-from-jigzi). So the same code works on the app's computer and in the JIG, though a package loads nothing from outside its folder.

An app that can run programs, such as Claude Code, uploads a zip to an address that is signed for that one file. An app that can't, such as a plain chat, sends the files as text. Both end in the same [check](html-packages.md).

## The server

A small TypeScript service on Cloud Run, in `backend/mcp`. It saves nothing, and turns what an AI writes into what the API stores. In memory, it keeps agent tokens until shortly before they end, the sizes of pictures, and the lists of ages, affiliations, types of resources and keywords.

- **It uses the frontend's own code** for the content of activities: the types, themes, sizes of text and pictures, and the rules for when an activity is complete. So a change in `frontend/src` can change this server too, and its workflow runs for those folders. `build.mjs` puts everything in one file.
- **An AI writes a simple form**, and never sees the stored JSON: "this text, there, as a heading". `src/content/` holds one file per group of activity types, with the form (a Zod schema), how to turn it into the stored body, and how to read a body back. The AI names an element that it keeps with `from`.
- **A change touches only what's different** (`src/content/changes.ts`). What the AI sends back as it read it doesn't count. What the form can't say, such as an outline that a person drew, stays. So where one field would push out another, as `link`, `hideOnClick` and `showOnClick` of an element do, the change is refused until the AI takes the old one away with `null` (`checkClick` in `src/content/design.ts`). Otherwise it would be gone without the AI having asked for that.
- **The API can be older than this server**, or newer, since the two are deployed apart. For a setting that an old API would silently drop, the server first looks whether the JIG that it read has it, and otherwise asks the AI to try again in a few minutes.
- **No description of a tool has a limit that admins can change**, because apps keep the descriptions for a long time. The answers and the guide have the number of now (`getLimits` in `src/api.ts`), and so do the API's refusals.
- **What's wrong is said in words.** A `ToolError` is for the AI, which then tries again. Anything else is our fault: it goes to the log, and the AI hears only that something went wrong.

### The tools

| Tools | What they do |
|---|---|
| `get_guide` | The instructions, by topic: how a good JIG is made, design, sound, themes, fonts, ages, keywords and each activity type. The AI reads what it needs, so that its memory isn't full from the start |
| `list_jigs`, `get_jig`, `create_jig`, `update_jig` | The person's JIGs, with their details and settings |
| `get_activity`, `add_activity`, `update_activity`, `move_activity`, `remove_activity` | One activity at a time |
| `view_activity` | A picture of an activity as it is saved, from the [screenshot service](../operations/background-jobs.md) |
| `search_images`, `list_my_images`, `view_images` | Find a picture in the library or among the person's own, and look at it |
| `generate_image`, `start_image_upload` | Have a picture made, or upload one |
| `start_audio_upload` | Upload a recording, or another sound |
| `start_custom_activity_upload`, `submit_custom_activity_files`, `check_custom_activity` | A Custom Activity: an address to upload a zip to, or the files as text, and then its check |
| `get_custom_activity_source`, `start_custom_activity_source_upload`, `submit_custom_activity_source_files`, `check_custom_activity_source` | Its source: the files and an address for the zip, or one text file; and a new source, in the same two ways |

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

The first time, it makes `mcp-server`, a Google account without any rights that the server runs as, and lets GitHub use it. The second time, it opens the server to the internet and connects `mcp.sandbox.jigzi.org` (or `mcp.jigzi.org`). At the end it shows the DNS records to add for jigzi.org. Sandbox has all of this, and `https://mcp.sandbox.jigzi.org/mcp` works. Production gets it with the [release](../../operations/production-readiness.md#mcp-server).

Each server also has a `run.app` address from Google, which works before the domain does and keeps working after. It is fixed: it belongs to the project and the service's name. Both addresses are in `RemoteTarget::mcp_urls` and `backend/mcp/src/config.ts`, and a test compares them.

## Where this lives in the code

- [`backend/mcp/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/mcp): `src/server.ts` (the tools), `src/guide.ts` (the instructions), `src/content/` (the activity types), `src/source.ts` (what is said about a source), `src/auth.ts` and `src/main.ts`
- [`backend/api/src/service/connected_app.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/connected_app.rs) (letting apps in) and [`db/connected_app.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/connected_app.rs)
- [`backend/api/src/http/endpoints/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/api/src/http/endpoints/): `oauth_server.rs` (for apps), `connected_app.rs` (for the person) and `agent.rs`
- [`frontend/src/pages/user/connect-app/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/pages/user/connect-app/) (the page that asks) and `settings/connected-apps.tsx`

*Checked against the code on 2026-12-28.*
