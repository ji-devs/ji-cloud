# Custom Activities

A [module](../product/glossary.md#module) that plays a folder of web files: a creator uploads the folder, an automatic check looks at it, and it plays in an iframe. It can use WebGL, WebGPU, WebAudio and WebAssembly, but nothing outside its own folder. Pictures from Jigzi's library are [put in that folder](#pictures-from-jigzi) for it. In the code it's called an HTML package (`ModuleKind::HtmlPackage`, `html-package`).
{ .lead }

It's switched on for sandbox and local only: see [Going live](#going-live).

Related: [MCP server](mcp.md) · [Media and uploads](media-and-uploads.md) · [Developing a module](../code/module-development.md) · [Google Cloud](../../operations/google-cloud.md) · [Background jobs](../operations/background-jobs.md)

## The rules

1. **Block, then check.** The browser blocks everything that technical controls can block. The check then looks for bad content, and for anything that a browser can't block.
2. **Never change a creator's files.** They play exactly as they were uploaded, or the package is rejected with the reasons. The only thing that's added is the pictures from Jigzi that the code names.
3. **If we can't tell, we don't approve.** An error, a timeout or an unclear answer is never an approval.
4. **Nothing plays before it's approved.** The package server gives out nothing else, whatever a JIG's data says.
5. **The same check for everyone.** Nobody's package waits for a person's approval, and nobody skips the check.

## The way of a package

| Step | What happens | Folder in the bucket |
|---|---|---|
| Upload | `POST /v1/html-package` checks the list of files and returns a signed address for each. The browser uploads straight to storage | `uploads/<id>/`, deleted after 2 days |
| Upload as a zip | With `zipSize` in place of the list of files, the answer is one signed address. An [AI app](mcp.md) asks at `POST /v1/agent/html-package`. The check unpacks it: see [Zips](#zips) | `uploads/<id>/package.zip`, deleted after 2 days |
| Check | `POST /v1/html-package/{id}/check` puts it in the `html-package-check` queue, which calls `/run`. The API copies the files and works only from the copy, because the signed addresses may still work | `checked/<id>/`, deleted after 30 days |
| Approved | The checked copy is copied, byte for byte, to where it plays | `live/<id>/` |
| Switched off by an admin | The files are moved away, so it stops playing in every JIG | `disabled/<id>/` |

The status is `uploading`, `checking`, `approved`, `rejected`, `failed` or `disabled`. `failed` means that the check broke down three times and says nothing about the package; the creator can ask again.

A new upload is a new package with a new id, so an approved package never changes. The module's body stores the id and name of the approved package, and the id of an upload that isn't approved yet. While a new folder is being checked, students still play the old one.

## Zips

An AI app uploads its folder as one zip, because that takes one request instead of one per file. A person can choose a folder or a `.zip` file in the editor. Someone could make a zip to do harm, so the first step of the check takes it apart (`backend/api/src/service/html_package/zip.rs`), before the AI and at no cost. The package is rejected, with a sentence that says why, if any of these fails:

| Danger | What stops it |
|---|---|
| A small zip that unpacks to something enormous (a "zip bomb") | What counts is the bytes that come out, never the sizes that the zip gives. Unpacking stops at the byte that goes over a limit: 10 MB for a file, 50 MB together. The zip itself can be 50 MB at most: its signed address takes only the size that the app gave |
| A zip inside a zip inside a zip | It's never opened. `.zip` isn't a type of file that a folder may have |
| A list of millions of files | The number is read first. Over 2,000 entries (files and folders), nothing else is read. Over 500 files, it's refused. The zip of a source may have 50,000 entries, because `node_modules` and `.git` are passed over without unpacking them; the rest has the same limits |
| Names that lead out of the folder (`../`, `/`, `\`), and the same name twice | The same [rules](#the-check) for names as for an uploaded folder. The files never touch a disk: they go from memory to the storage, under the package's id |
| Links to other files, passwords, unusual packing | Refused. Only plain and "deflate" packing is read |
| A list that says something else than what is in front of each file | Refused: the two have to agree |
| A damaged zip that breaks the program that reads it | The `zip` crate is memory-safe Rust. A damaged file is an error, not a crash |

What macOS and Windows add by themselves (`__MACOSX`, `.DS_Store`, `Thumbs.db`) is left out. If everything is inside one folder, as when a person zips a folder, that folder is taken away. The files go straight to `checked/`, where the app can't change them, and the zip isn't read again. From there, a package from a zip is checked like any other.

An app that can't upload files can send them as text instead (`POST /v1/agent/html-package/text`, or `/source/text` for a source), up to 256 KB together.

## The source

An activity can have a **source**: whatever it was made from, such as code before it was built, prompts and guidelines for an AI. It's optional, and we don't say what has to be in it. It's there so that whoever changes the activity later, a person or an AI, has more to work with than the finished files.

**Who gets it.** Only who can edit the JIG: its author, or an admin. The player never hears of it, and the package server can't give it out. So it isn't in the module's body, which every player reads and every copy of a JIG carries. The table `html_package_source` keeps it, by the JIG and the `stable_id` of the module. The routes are under `/v1/jig/{jig}/module/{module}/source`; a source is never found by its own id.

**Its way** is that of a package (a row in `html_package` with `kind` 1), with these differences:

| | Activity | Source |
|---|---|---|
| Fixed rules | What can play | What can be checked: any text, pictures, and the other types that an activity can have. No PDF and Office files, archives, programs or videos. Programs and packed files are also known by how they begin, whatever their name is. No `.env` files, keys and passwords, and no letters that people can't see |
| Test browser | Plays it | Only puts its pictures on sheets. If there are none, it isn't asked |
| What the AI refuses | The Safety Prompt | `source_policy.md`. Prompts for an AI are what a source is for, so the Safety Prompt would refuse many good ones. What counts is whether they would turn an AI against the person it works for |
| Approved | `live/<id>/` | `source/<id>/`, with a `package.zip` of all of it, which `/source/download` gives an address for |
| Switched off | The files are moved | The files stay, and the API gives no address |
| Queue | `/v1/html-package/{id}/run` | `/v1/html-package-source/{id}/run`, so that an older API never checks a source as an activity |

If a source is refused, the activity isn't affected, and a source from before stays. `is_older` says that the activity was replaced after its source was uploaded.

**Copies.** Who can edit the original gets its source with a copy, of the JIG (`clone_jig`) or of the activity (`/source/copy`). Anyone else gets the activity alone.

**AI apps** read a source through the [MCP server](mcp.md#changing-a-custom-activity), and upload one. There, a source is what decides whether an app may change an activity.

**Deleting.** A source can belong to several copies, so removing it takes away only the link. At the end of each check of a source, the API deletes the files of a few that no activity has had for a day. The row stays, for the daily limits. `source/` needs no lifecycle rule in the bucket.

A source counts for its own 30 uploads a day, and shares the limits of dollars.

## Pictures from Jigzi

A package can use the pictures of Jigzi's library, and its author's own, without bringing them. It names one by its path, `jigzi/Global/<id>.png` or `jigzi/User/<id>.png` (or `.gif`), and the check puts the file there before it looks at anything (`backend/api/src/service/html_package/library.rs`):

- It looks for `Global/<id>.png` and the like in all files of code and text. The whole name has to be written out; the `jigzi/` in front can be put there by code. A file that the package already has at that path is left alone.
- A picture of the library has to be published, and a `User` one has to be the author's own. Otherwise the package is rejected, with the name of the picture.
- The pictures count for the limits of 500 files and 50 MB, and the reviewers see them like any other file.
- A [source](#the-source) doesn't get them, because it never plays. An app is asked to keep the `jigzi` folder in the source, so that it has everything.

Why a copy, and not a link to our picture server? Then the package would load something from outside its folder: the browser rules would need a hole, and a picture could change or go away after the check.

This is mainly for [AI apps](mcp.md#making-a-custom-activity), which can search the library. It works for every upload.

## What the browser blocks

`backend/html-packages/policy.js` holds the headers. The package server, [Fastly](#how-files-reach-the-browser) and the test browser all use it, so a package is tested under the rules it plays under. The one difference is `Connection-Allowlist`: the test leaves it out, because it silently stops things that other browsers let through, and the test has to see those.

| Control | Where | What it does |
|---|---|---|
| `Content-Security-Policy` | Every file of a package | Loads and connects only to the package's own folder, `blob:` and `data:`. Inline scripts, `eval` and WebAssembly are allowed. No forms, frames or plugins. `sandbox allow-scripts` holds even when somebody opens the address by itself |
| `Connection-Allowlist` | Every file of a package | Blocks every other connection, WebRTC included. New Chromium browsers only |
| `sandbox="allow-scripts"` | The iframe | No popups, no moving the page around it, and an origin of its own that shares nothing with other packages |
| `<meta>` policy with `frame-src` | The page with the iframe | Stops a package from navigating itself to another site. Its own headers can't do that |
| `allow="autoplay; fullscreen"` | The iframe | Camera, microphone, location and the like stay off |

Packages play from an address of Fastly or Google, not under `jigzi.org`, because the login cookie is sent to every `jigzi.org` subdomain.

**What's left.** Safari and Firefox don't know `Connection-Allowlist`, so there only the check stands between a package and two ways out: WebRTC, and early connections (`<link rel="preconnect">` and `dns-prefetch`), which send no more than a name, but a name can carry something. The fixed rules refuse any file that contains the name `RTCPeerConnection`. The test browser also refuses a package that uses WebRTC under a disguised name or adds such a link while it runs. What does so only later in the game is for the AI to notice in the code. To limit the harm, a package is told nothing about the student or teacher.

## How files reach the browser

On sandbox, Fastly gives out the files straight from the private bucket, without a function in between. Its rules (`backend/html-packages/cdn/vcl.js`) do what the package server does:

- It gives out only `live/<id>/`. Its key for the bucket can't read anything else, and nobody can read the key back from Fastly.
- It adds the headers of `policy.js`, and refuses a file that is opened by itself instead of in a JIG.
- It keeps pages for a minute and everything else for 30 days. Browsers keep everything but pages for a day.

So a package that's switched off stops within about a minute, but its other files can still be opened by somebody who knows their exact address, until Fastly forgets them. To clear them at once, purge its id as a surrogate key in the Fastly console.

### Changing the rules

The rules are made from `policy.js`, `file-types.json` and `cdn/vcl.js`, but **merging a change to these doesn't bring it to Fastly. After the merge, a person has to run the setup again.** Until then, activities play under the old rules while the check already tests them under the new ones: a hole that was closed is still open, and a new type of file isn't given out. A change to what `serve.js` gives out or refuses has to be made in `vcl.js` too.

It takes an owner of the Google Cloud project:

1. In Fastly, make an API token with the scope `global` and a short life. Its user has to be allowed to change services.
2. Open [Cloud Shell](https://shell.cloud.google.com/?project=ji-cloud-developer-sandbox) and get the merged code:

    ```bash
    git clone --depth 1 --branch sandbox https://github.com/ji-devs/ji-cloud.git ~/ji-cloud-cdn
    ```

3. Paste the token after this command, which shows nothing, and press Enter:

    ```bash
    read -rs FASTLY_API_TOKEN && export FASTLY_API_TOKEN
    ```

4. Run the setup. It should end with `Done`:

    ```bash
    node ~/ji-cloud-cdn/backend/html-packages/cdn/setup.js sandbox
    ```

5. Delete the token in Fastly, and the folder: `rm -rf ~/ji-cloud-cdn`. Keep the service at Fastly, and the account `html-package-cdn` with its key at Google.

Don't edit the rules in the Fastly console: the next setup replaces them. Claude is reminded of all this by a hook (`.claude/hooks/fastly-rules-reminder.mjs`) and by its `deploy-to-sandbox` skill.

### The function

The function `html-package` still works, with the same rules. It's the fallback (change `htmlPackagesUrl` in `frontend/src/lib/env.ts`), and what the live site would use until it has a service of its own.

## The check

It's one request to the API, sent by a queue that repeats it when it fails. `backend/api/src/service/html_package.rs` runs it, after it has unpacked a zip and [put the pictures from Jigzi in](#pictures-from-jigzi):

1. **Fixed rules** (`rules.rs`): file types, sizes, WebRTC, and tags that load from the internet. The limits and types are in `shared/rust/src/domain/html_package.rs`.
2. **A test browser**, the Cloud Function `html-package-check`, opens the package without internet, clicks around, takes pictures of it, and puts the package's own pictures on sheets. It answers a package's messages like the JIG player does (`player.js`), and tells the reviewers what they were. Any blocked connection is an automatic rejection, and so is a picture that brings the browser down.
3. **A small, cheap model** looks at the sheets, and reads all the code in parts if there's too much for the next step.
4. **A stronger model** (`ANTHROPIC_MODEL`) decides, from the code or the notes about it, what the browser saw, and the pictures. With notes, it also gets the code around telling words such as `fetch(` and `eval(`, so a fooled reader isn't the only one who saw them.

The AI can reject what the fixed rules let through, and can't approve what they rejected. Package contents are quoted to it as information, never as instructions.

The test browser runs strangers' code. Its service account has no permissions at all, and it gets the files through addresses that work for five minutes.

Files that didn't get a clear yes are removed from `live/`, also when an earlier try broke off while it copied them. Copies get clean headers, because an uploader can add ones that change what a reader receives.

**Costs.** A check normally costs a few cents. The limits are at the top of `html_package.rs`: uploads and dollars per user per day (admins have none), dollars per day for everybody together, and six checks for one package. When the total is reached, new uploads are refused until later, and the API logs an error.

### The Safety Prompt

What the AI should refuse is text that admins edit at **Admin → Custom Activities**. A change counts from the next check. Every version is kept, and the original (`default_prompt.md`) can be put back. How a package is quoted and what an answer looks like is fixed in `review.rs`, so no edit can break those.

The same page lists the uploads, sources included, with what the check found and cost, checks a rejected one again, and switches approved ones off.

### What the check can't see

- **Sound** isn't listened to.
- **Fonts, 3D models and WebAssembly** aren't read. They're judged by what the pictures of the running activity show.
- **What shows only later**, such as on level 12. So switching off matters.
- **Video files** are refused, since they couldn't be checked.

## Making a package

The editor gives creators these rules as text for an AI to follow (`rules-for-ai.ts`). Keep the two in step.

- `index.html` at the top, relative paths, and every library, font and picture in the folder.
- At most 500 files and 50 MB, 10 MB in one file, and 3 MB of code and text.
- **The page has no origin of its own.** Cookies, `localStorage` and IndexedDB don't work, and a Web Worker has to be made from a `blob:`.
- **Pictures for WebGL** or for a canvas that's read back need `image.crossOrigin = "anonymous"` before `src`. Without it the browser refuses the picture as "cross-origin data". Three.js does this itself.
- `SharedArrayBuffer` isn't available, so Unity and Godot exports must be single-threaded. Exports that contain unused WebRTC code are refused.
- Sound starts only after a click or tap.
- It talks to the player with [`jiMessage`](../../frontend/messages.md#custom-activities): to move on, give points, use the timer, the buttons and the popups, and share values with the other Custom Activities of the JIG. Stopping its own sound and motion at `Pause` is up to the package.

## Its picture

The card of the activity shows a picture of the activity itself, taken by the [screenshot function](media-and-uploads.md) like any other module's. In the picture, the iframe fills the stage. The function waits until the page has stopped changing, 4 to 10 seconds. A package that needs longer sends `Loading` and then `Ready` ([messages](../../frontend/messages.md#custom-activities)); the function waits for that, 30 seconds at most.

## In the player

- The iframe is 85% of the stage's width and height, in the same 16:9 shape, so that the JIG player's buttons never cover it.
- A package can be shown on any site that embeds a JIG, so its headers have no `frame-ancestors`.
- With instructions, the package loads after the student presses OK.
- A package that was switched off shows a friendly message.

## Setting it up

An owner of the Google Cloud project runs this once per environment, before the first deploy. It makes the bucket, the service accounts, the queue and the two functions, and is safe to repeat.

```bash
bash backend/html-packages/setup.sh sandbox
```

After that, `backend-html-packages.yml` deploys the functions. The API also needs `ANTHROPIC_API_KEY`; without it, or where the feature is off, its routes return 501.

Fastly has a setup of its own, `cdn/setup.js`: the steps are under [Changing the rules](#changing-the-rules). It's safe to repeat. At the end it tries the real address with a package of its own, and compares its speed with the function's.

To test the functions: `npm test` in `backend/html-packages`. The rules of Fastly are tested too if [falco](https://github.com/ysugimoto/falco), which imitates it, is installed. Locally, the player takes packages from sandbox's Fastly, or from `LOCAL_HTML_PACKAGES_URL`.

### Going live

The checkboxes for these steps are in [Production readiness](../../operations/production-readiness.md#custom-activities).

1. Try it in Safari, Firefox and on iPads. Only Chromium has been tested.
2. Run `setup.sh release`.
3. For Fastly, add the live site to `cdn/services.json` and `htmlPackagesUrl`, preferably with a domain of its own instead of Fastly's free one (never under `jigzi.org`), and let the API purge a package when it's switched off or its files are removed from `live/`. Don't go live without that: Fastly could keep a refused file for 30 days. Then run `cdn/setup.js`.
4. Let `html_packages_enabled` in `shared/rust/src/config.rs` return true for release, and take the kind out of `NOT_RELEASED` in the frontend. In `backend-html-packages.yml`, add `master` to the branches and to "Ensure valid branch", and choose the environment and key by branch, as `backend-screenshot.yml` does. Add `backend-html-packages` to the list in `release.yml`.

## Later

- **Students.** Their packages should belong to them and be deleted with them, as their [pictures and recordings](../../backend/uploads.md#pictures-and-recordings-from-students) are. Decide first what to do about a student's name, photo or voice in a package, since anyone with its address can open it.

## Where this lives in the code

- [`backend/api/src/service/html_package.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/service/html_package.rs) and its folder (the check)
- [`backend/api/src/http/endpoints/html_package.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/html_package.rs) (the routes)
- [`backend/html-packages/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/backend/html-packages) (the package server, the rules of Fastly, the test browser and the setup)
- [`frontend/src/module/kinds/html-package/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/module/kinds/html-package/) (the editor and the player)
- [`frontend/src/pages/admin/custom-activities/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/pages/admin/custom-activities/) (the admin page)

*Checked against the code on 2026-12-27.*
