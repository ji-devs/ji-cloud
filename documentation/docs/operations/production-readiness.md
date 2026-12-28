# Production readiness

What the live site (jigzi.org) still needs before, during and after `sandbox` is merged into `master`. Work through it from top to bottom, and tick things off here.
{ .lead }

The release of 28 December 2026 went live with [#4463](https://github.com/ji-devs/ji-cloud/pull/4463). What isn't ticked below is still open.

The first version compared `sandbox` with `master` on 26 December 2026. It was made from the code alone, without a look at Google Cloud or the live site. So:

- **To confirm** means that the repo can't tell whether it's done. The command or place to check is next to it. The commands with `gcloud` need a login with access to the project `ji-cloud`, and only read, unless it says otherwise.
- **To tick something**, change `[ ]` to `[x]` in this file, with a pull request into `sandbox`.

!!! note "Adding to this page"
    Whoever adds something that production needs, such as a secret, a Google Cloud resource, a heavy migration or a switch that is off for release, adds it here in the same pull request. This repo is public: write names, never values.

## Before the merge

### One script for most of it

Most of the steps marked **script** below are done by one script. It takes an owner of the Google Cloud project `ji-cloud`, and needs nothing installed: open [Cloud Shell](https://shell.cloud.google.com/?project=ji-cloud) in a browser, and check that the right Google account is signed in.

```sh
rm -rf ~/ji-cloud-setup
git clone --depth 1 --branch sandbox https://github.com/ji-devs/ji-cloud.git ~/ji-cloud-setup
bash ~/ji-cloud-setup/build-utils/release/prepare.sh
```

It asks for the secrets that are missing, makes the MCP server's account, checks the settings, and tries the new migrations on a copy of the database, which it deletes again. It takes up to about 40 minutes, most of them for the copy. It never changes a secret or a setting that is already there, never shows the value of a secret, and is safe to repeat. The summary at the end can be pasted to Claude. `prepare.sh check` only looks. If the script was cut off, such as by a closed tab, run that: it says so if a copy of the database is still there.

### Decide

- [x] **Should the AI Creator's page be closed on the live site until its launch?** Yes. While the AI Creator is hidden, its page says "not found" to everybody except admins, as the API already refused them.
- [x] **Which switched-off features go live with this release?** None. See [Switched off on the live site](#switched-off-on-the-live-site).

### Secrets

These are new since the last release. The API reads them from Secret Manager in the project `ji-cloud`, under exactly these names. It reads them only when it starts, so add them before the merge. The API that is live now ignores them. It reads the **latest version** of each. If that version is disabled or destroyed, the API doesn't start, even if the feature isn't used. [.env and secrets](../getting-started/env.md) describes each one.

To see which names exist: `gcloud secrets list --project ji-cloud --format='value(name)'`

- [x] **`CLASS_PASSWORD_KEY`** (script): ClassMate and KidZone. Without it, their routes answer 501. Make a new one for production, not a copy of sandbox's. It must be 32 bytes as hex, or the API doesn't start. Never change it later: that makes every student password and printed card unreadable.
- [x] **`ANTHROPIC_API_KEY`** (script): "Generate with AI" in the image picker, "Edit a copy with AI" for admins, the AI Creator, suggestions in Word Puzzles, and the check of Custom Activities. Without it, all of these answer 501.
- [x] **`RECRAFT_API_KEY`** (script): draws the pictures of "Generate with AI", which answers 501 without it. Teachers see "Generate with AI" even if one of the two keys is missing, so hide "AI pictures" on [Admin → Visibility](../backend/visibility.md) until both are there. "Edit a copy with AI" also uses it for brand-new pictures, but works without.
- [x] **`GEMINI_API_KEY`** (script): "Edit a copy with AI", which answers 501 without it. The Google account behind the key may need a prepaid balance.
- [x] **Spending limits.** Every signed-in user can generate pictures once `ANTHROPIC_API_KEY` and `RECRAFT_API_KEY` are set. [**Admin → Limits**](../backend/limits.md) sets how often a person can do that in a day, and what Recraft may charge for everybody together. Claude's checks of the pictures, and the AI features that only admins have, come on top. The accounts at Anthropic, Recraft and Google keep the limits that they had for sandbox. When one of those is reached, all the AI features that use it stop for everybody.
- [x] **The API and the pages server may read every secret in the project** (script). The new versions of both ask for all these names when they start. A name that doesn't exist is fine, but one that they aren't allowed to read stops them from starting. Their account needs `Secret Manager Secret Accessor` on the whole project, not only on single secrets: look under IAM in the Google Cloud console.

`ANTHROPIC_MODEL` and `GEMINI_IMAGE_MODEL` are new too, but optional: without them, the defaults in the code count. `AI_CREATOR_MOCK` is for local development only.

### Google Cloud

- [x] **The API's time limit and memory** (script). The new AI features work inside a request, for up to 4 minutes. Compare production with sandbox, where they already run. The time limit should be at least 300 seconds, and the memory no less than sandbox's:

    ```sh
    format='yaml(spec.template.spec.timeoutSeconds, spec.template.spec.containers[0].resources)'
    gcloud run services describe ji-cloud-api --project ji-cloud --region europe-west1 --format="$format"
    gcloud run services describe ji-cloud-api-sandbox --project ji-cloud-developer-sandbox --region europe-west1 --format="$format"
    ```

    The check of a Custom Activity or of its [source](../architecture/how-it-runs/html-packages.md#the-source) takes an estimated 120–180 MB for a big one, and up to 5 run at once. So give the API 1 GB or more before those go live.

- [x] **The `media-clean` job runs in production** (script). It isn't new, but now it also deletes the pictures and recordings of students that no JIG uses. The jobs are listed under Cloud Scheduler in the Google Cloud console; see [Scheduled jobs](google-cloud.md#scheduled-jobs).

- [x] **Make the MCP server's account** (script): steps 1 and 2 [below](#mcp-server). Without it, the server's first deploy fails.

Custom Activities need a setup of their own: see [below](#custom-activities).

### Database

The API runs its migrations by itself when it starts, before it answers any request. 27 are new. None of them deletes data.

- [x] **Postgres 13 or newer** (script). The new migrations use `gen_random_uuid()`, which older versions don't have built in; the API then wouldn't start.

    ```sh
    gcloud sql instances describe ji-cloud-003 --project ji-cloud --format='value(databaseVersion)'
    ```

- [x] **Try the migrations on a copy of the production database** (script), and time them. It also checks that every migration that ran on the live site is still in the code, unchanged, because the API doesn't start otherwise, and counts old activities that the new code reads in another way. These depend on how much data there is, and sandbox may have less:

    | Migration | What takes time |
    |---|---|
    | `20270103090000_jig-name-index` | builds an index on `jig_data`; saving JIGs waits meanwhile |
    | `20270104090000_reindex-assets-without-ages` | updates every published JIG, resource and playlist without an age |
    | `20270105090000_indexed-english-texts` | adds a column and an index to `image_metadata` and `jig_data`; reading and saving images and JIGs waits meanwhile |
    | `20270110090001_own_pictures_in_jigs`, and the three after it | build indexes over every activity (`jig_data_module` and the same for courses, playlists and resources), reading all of its content; saving activities waits meanwhile. Each is a migration of its own, so those that finished stay. Locally, 50,000 activities of 5 KB took 4 seconds |

    `20261228090000_student_jigs` also locks the `jig` table while it checks every row, which should be short.

    On 28 December 2026, the 26 migrations until `20270112090000_site_visibility` took 18 seconds together on a copy of the live database, and the slowest 11 seconds. The one after them only adds two columns to a table with one row.

    If they take minutes, Cloud Run may give up on the new API before it's ready. Those that finished stay, and the next start goes on from there. But a single one that takes longer than Cloud Run waits (4 minutes, unless the service has a start probe of its own) begins again from nothing each time, and never finishes. If the script measures more than a minute for one, run the migrations from Cloud Shell right after the merge, while the API's workflow is still building.

- [x] **Room at Algolia.** After the release, every published image and JIG is sent to the search index again: 11,641 images and 20,935 JIGs on 28 December 2026. They replace the entries that are there. Nobody has compared that with what the plan includes. If it's too much, the job's log shows errors, and we expect search to go on with the old entries meanwhile.
- [x] **`ALGOLIA_MANAGEMENT_KEY` may read settings** (script; or in Algolia's dashboard: the key needs the `settings` permission as well as `editSettings`). New: the API reads the order of the JIG search before it changes it. Without the permission, the API starts and only logs an error, and the new order isn't set.

### Testing

- [x] **The API's tests**, `task api:test`. CI doesn't run them.
- [x] **The frontend's unit tests**, `task test`. CI runs them only on the pull request into `master`, so find failures early.
- [ ] **On devices**: the list ["Needs somebody to try it"](https://github.com/ji-devs/ji-cloud/blob/sandbox/bug-tracking/open-questions.md#needs-somebody-to-try-it), mostly iPad, iPhone, Android, Safari and Firefox. The whole frontend is new to the live site, and nothing tests its pages in a real browser automatically.

### The pull request into master

- [x] **Resolve the conflicts first.** `master` had nine commits of its own: search inside JIGs and the JIG count on the home page. They were copies of changes that `sandbox` has too, so `sandbox` took `master` in with [#4462](https://github.com/ji-devs/ji-cloud/pull/4462) and kept its own version of every file. If `git log origin/sandbox..origin/master` lists anything, look at it before the release.

- [x] **The ruleset of `master` requires the check `CI`** (on GitHub under Settings → Rules). The checks were reorganized since the last release; see [Pull request checks](ci-cd.md#pull-request-checks).

## During the merge

- [x] **Choose a quiet hour.** The API, the pages server and the frontend deploy at the same time and finish in any order. If the pages server is first, pages stay blank until the new frontend is there too. See [During a deploy](ci-cd.md#during-a-deploy).
- [x] **Back up the database** just before. This command makes a backup:

    ```sh
    gcloud sql backups create --instance ji-cloud-003 --project ji-cloud
    ```

- [x] **Merge**, and watch the workflows on GitHub under Actions. "Release" is new and runs for the first time: a minute after the merge, it starts the parts that GitHub didn't start by itself. Open each one, because "Release" only starts them. Frontend, Api, Pages, MCP, Screenshot and FastlyPurge should all run and succeed. The check at the end of MCP may need a second try: see step 3 [below](#mcp-server).
- [x] **Look at the API's log** in Cloud Run for `Migrations complete`, and for errors after it.

!!! warning "There is no quick way back"
    Once the first new migration has run, the old API can't start any more, so going back to an earlier revision in Cloud Run doesn't work. This also holds while the new API is still starting: the old one goes on answering, but can't start more copies of itself. Fix forward, or revert as described in [Going back after a bad deploy](ci-cd.md#going-back-after-a-bad-deploy).

## After the merge

- [x] **Look whether visitors get the new frontend**, once the workflows "Frontend" and "FastlyPurge - Backend" are both through. The functions that empty Fastly's cache are deployed again at the same moment that they're needed, and an old file under a new page is a blank page. With the time of the merge:

    ```sh
    bash ~/ji-cloud-setup/build-utils/release/check-frontend.sh release 2026-12-28T10:30Z
    ```

    If a file is old, run the frontend's workflow on `master` again, which uploads and purges everything once more.

    On 28 December 2026 all files were new. The workflow ran a second time after "FastlyPurge - Backend", so that the new functions set how long browsers keep the files.

- [x] **Try the live site**: sign in, play a JIG, make and publish one, add a picture under [My pictures](../backend/uploads.md#my-pictures) and delete it again, search, and print cards.
- [x] **Open a student link** on the live site: share a JIG with a code, and play it with that code.
- [ ] **Open the MCP server and connect its address**: steps 3 to 7 [below](#mcp-server). It works since 28 December 2026. Making a JIG with Claude is left.
- [x] **Try what only the live site has**: the HubSpot chat, which should show on the home page only.
- [ ] **Follow the search index.** The `update-algolia` job sends 100 images and 100 JIGs per run. Until all are through, search works as before; then English searches leave out matches from other languages. Both numbers should go down to 0:

    ```sql
    select count(*) from image_metadata join image_upload on image_id = id
    where last_synced_at is not null and not has_english_index and processed_at is not null;

    select count(*) from jig_data join jig on jig.live_id = jig_data.id
    where last_synced_at is not null and not has_english_index;
    ```

- [ ] **Give teachers ClassMate**, if wanted: an admin ticks it for each one on the admin's Users page, or shows it to every teacher on [Admin → Visibility](../backend/visibility.md). Everybody else, except admins, sees that it's coming soon.
- [ ] **Look through the numbers on [Admin → Limits](../backend/limits.md)** of the live site. They start as they were in the code. Nobody at Jigzi has chosen two of them yet: 200 sound files a day through a connected AI app, and 30 MB for a sound file. Also look at the memory of the API (the first command under [Google Cloud](#google-cloud)) before raising the sizes: the highest values were chosen without knowing it.
- [x] **Remove the GitHub secrets that nothing uses any more**: `FONTAWESOME_NPM_AUTH_TOKEN` and `FIREBASE_TOKEN`. Only the old workflows on `master` name them.
- [x] **Tick "Printing cards"** under priority 1 in [BUG-TRACKING.md](https://github.com/ji-devs/ji-cloud/blob/sandbox/BUG-TRACKING.md). It's fixed on the live site once the new frontend is there.

## Switched off on the live site

These features are on sandbox, and stay hidden on jigzi.org after the merge from everybody but admins. That includes students in KidZone, who can't add Tracing or Word Puzzles there until they're shown. An admin shows one to everybody on **Admin → Visibility** (`/admin/visibility`) of the live site, without a release: see [Visibility](../backend/visibility.md).

| Feature | Where to switch it on | What it needs first |
|---|---|---|
| Tracing | Admin → Visibility | a decision; the repo names nothing else |
| Word Puzzles | Admin → Visibility | a decision; `ANTHROPIC_API_KEY` for the suggestions, which are hidden without it |
| Alef-Bet Wheel and Shoresh Wheel | Admin → Visibility | the steps [below](#the-wheels) |
| Dig Site | Admin → Visibility | the steps [below](#dig-site) |
| Say It | Admin → Visibility | the steps [below](#say-it), and legal advice first |
| AI Creator | Admin → Visibility | a decision; `ANTHROPIC_API_KEY` |
| Custom Activities | Admin → Visibility | the steps [below](#custom-activities) |

- [ ] Tracing
- [ ] Word Puzzles
- [ ] Alef-Bet Wheel and Shoresh Wheel
- [ ] Dig Site
- [ ] Say It
- [ ] AI Creator
- [ ] Custom Activities

Two other things are off, and can stay so: the [translation of activity text](../backend/search-inside-jigs.md#translating-activity-text-off-by-default), which an admin can switch on, and the workflow of this book, which publishes only from `sandbox`.

### The wheels

- [ ] **Upload the pictures** of the wheels to the media bucket, under `module/`. The same upload serves sandbox. The recordings, under `audio/module/alef-bet-wheel/`, are there since 28 December 2026.
- [ ] **A Hebrew expert checks the verbs** of the Shoresh Wheel (`frontend/src/module/kinds/shoresh-wheel/verbs`).
- [ ] **JI staff check the starter words** of the Alef-Bet Wheel (`frontend/src/module/kinds/alef-bet-wheel/common`).
- [ ] **Try them on a real tablet and phone.** Only Chromium on a computer has been tested.

### Dig Site

- [ ] **Upload its files** to the media bucket, under `ui/module/dig-site/`: `art/` (a 3D file and a picture for each artifact and tool) and `scene/` (the landscapes). They are 16 MB in all; a round loads about 5 MB. The same upload serves sandbox, where the activity has no pictures without it.
- [ ] **JI staff check the three ready-made sets** (`frontend/src/module/kinds/dig-site/common/starter-sets.ts`): Second Temple, First Temple and Ancient Egypt. Look at the objects too: the writing on the pottery letter, the scrolls and the seal is only decoration.
- [ ] **Try it on real tablets and phones**, old ones too: it draws in 3D. Where a browser can't, the site is a flat board. Only Chrome on a computer has been tested, with a phone's screen size and touch. On an iPad, play a recording that is longer than 15 seconds too: if "Can't hear the recording?" shows while it plays, Safari doesn't tell its length (`play/game/voice.ts`).

### Say It

It sends what a child says to Google's Speech-to-Text, which writes down the words. Jigzi compares them with the teacher's, and gives a score. Neither the recording nor the words are stored or logged. **While Say It is hidden, the API sends nobody's voice to Google**, except an admin's.

- [ ] **JI gets legal advice on children's voices** before it's shown, for the United States (COPPA) and wherever else JI's schools are. Things to ask: is it enough that nothing is kept, do schools or parents have to agree first, and what has to be in the privacy policy?
- [ ] **Switch on Speech-to-Text** in the project `ji-cloud`. It's on in sandbox's since 28 December 2026.

    ```sh
    gcloud services enable speech.googleapis.com --project ji-cloud
    ```

- [ ] **Let the API use it.** Its service account needs the role `Cloud Speech Client` (`roles/speech.client`), unless a role that it already has includes `speech.recognizers.recognize`.
- [ ] **Never switch on data logging** in the settings of Speech-to-Text. It's off unless somebody does, and lets Google keep recordings.
- [ ] **Limit the bill.** Google takes about 1.6 cents for a minute of speech. The API allows a limited number of recordings an hour ([Admin → Limits](../backend/limits.md)), but counts them in each of its instances. Set a quota for Speech-to-Text in Google Cloud, and a budget with an alert.
- [ ] **Try the scores with children, and with Ashkenazi speakers.** Only one adult has been tested, with Israeli pronunciation: every right word passed, and every clearly wrong one didn't.
- [ ] **Try it on real tablets and phones**, iPads above all: the browser has to ask about the microphone inside a JIG, also in one that a school shows on its own site. A school that copied its embed code before Say It existed has to copy it again, as the old code doesn't let the JIG use the microphone.

### Custom Activities

Admins of the live site have them once this is done. The first two steps come **before** the merge into `master` that switches them on, because its workflow deploys the functions, and the player asks Fastly.

- [x] **Run the Google Cloud setup.** An owner of the project `ji-cloud` runs it, from an up-to-date `sandbox`. It changes production, and is safe to repeat:

    ```sh
    bash backend/html-packages/setup.sh release
    ```

    It switches on the Google services it needs, and makes a private bucket, a service account for each of the two functions, the queue, the two functions, and the permissions between them, the API and GitHub. It stops if a person, and not GitHub, was the last to deploy the API.

- [x] **Run the setup of Fastly**, in Cloud Shell too, with a token of Fastly that may make services. It makes the service `jigzi-activities`, and tries it at the end:

    ```sh
    read -rs FASTLY_API_TOKEN && export FASTLY_API_TOKEN
    node backend/html-packages/cdn/setup.js release
    ```

- [x] **Merge**, and look at the workflow "Custom Activities - Backend" on `master`. Done on 28 December 2026: the service and both functions answer.
- [ ] **Run the setup of Fastly for `sandbox` again.** Its rules changed too: they keep files for an hour, no longer for 30 days, and nothing brings them to Fastly by itself.
- [ ] **Try one of each on the live site**, as an admin: upload a folder and a `.zip`, add a source and download it, and look at the picture on the JIG's card. Then check that another account can't see the source. Through a connected AI app, ask for a change to an activity that has a source, and to one that has none: it should make the first, and say that it can't do the second. The app's part needs no setup of its own. An admin uploaded and played one on 28 December 2026. The source, the second account and the AI app are left.
- [ ] **Try them in Safari, Firefox and on iPads**, before teachers get them. Only Chromium has been tested.

Sources need nothing more. They use the same bucket (folder `source/`, which must have **no** rule that deletes old files), queue, accounts and key. Their check costs about as much as an activity's and shares its daily limits in dollars.

### MCP server

The [MCP server](../architecture/how-it-runs/mcp.md), through which AI apps make JIGs, deploys to production with this release. The setup script runs twice, before and after the merge. On sandbox all of this is done, and `https://mcp.sandbox.jigzi.org/mcp` works.

It takes an owner of the Google Cloud project `ji-cloud`, in [Cloud Shell](#one-script-for-most-of-it).

**Before the merge**

- [x] **1. Decide whether AI apps may name what is hidden.** The server tells apps about Tracing, Word Puzzles and Custom Activities whatever is hidden. The API refuses to add a hidden activity, and the app passes that on. It stays so for this release. To not name them at all, leave them out of `ACTIVITY_TYPES` in `backend/mcp/src/content/index.ts`.
- [x] **2. Make the server's account.** The [script](#one-script-for-most-of-it) does it, by running `backend/mcp/setup.sh release`. This makes `mcp-server`, an account without any rights, and lets GitHub deploy with it. It ends with `Next: run the workflow "MCP - Backend"`: the merge does that. If it says that a person was the last to deploy or change both the API and the pages server, run the workflow of one of them on `master` first, and then the script again.

**After the merge**

- [x] **3. Look at the workflow "MCP - Backend".** It makes the service. On sandbox, GitHub was allowed to open it to everybody. If it isn't here, the check at the end fails with a 403 until the next step is done.

    The check probably fails the first time with "The API doesn't let apps in", because the new API takes longer to deploy than this server. Wait until "Api - Backend" has succeeded, and run "MCP - Backend" again.

- [x] **4. Run the same script again**, which is safe to repeat. It makes sure that the server is open to everybody, connects `mcp.jigzi.org`, and shows a DNS record. If Google says that the domain isn't verified, use the account that ran this for sandbox.

    ```sh
    bash ~/ji-cloud-setup/backend/mcp/setup.sh release
    ```

- [x] **5. Add the DNS record** where the DNS of jigzi.org is managed. For sandbox it was a `CNAME` with the name `mcp.sandbox` and the value `ghs.googlehosted.com`, so expect the same with the name `mcp`. The certificate follows by itself, within a day. Until then, only the `run.app` address works.
- [ ] **6. Try it**, from a developer's checkout (or run the workflow "MCP - Backend" again, which does the same): after `task mcp:install`, `task mcp:smoke TARGET=release` should say that both addresses work. Until the certificate is there, it says that the server's own address doesn't work yet, which is fine. Then [connect Claude](../claude/index.md) and make a JIG, with a Custom Activity if those are on. Both addresses work since 28 December 2026; making a JIG with Claude is left.
- [ ] **7. Tidy up**, when the other steps after the merge are done too: `rm -rf ~/ji-cloud-setup` in Cloud Shell.

## Nothing to do

These were compared too, and need nothing new for this release:

- **Fastly:** no new hosts or settings, except the service of [Custom Activities](#custom-activities).
- **The buckets' CORS rules:** only an old test address was removed.
- **Media:** sandbox and production share one bucket, so the pictures are already there, except those of [the wheels](#the-wheels) and [Dig Site](#dig-site).
- **GitHub secrets:** the workflows use no new ones.
- **Cloud Scheduler:** no new jobs.
- **Email, Stripe and Google sign-in:** no new variables.

*Checked against the code on 2026-12-28.*
