# Production readiness

What the live site (jigzi.org) still needs before, during and after `sandbox` is merged into `master`. Work through it from top to bottom, and tick things off here.
{ .lead }

The first version compared `sandbox` with `master` on 26 December 2026. It was made from the code alone, without a look at Google Cloud or the live site. So:

- **To confirm** means that the repo can't tell whether it's done. The command or place to check is next to it. The commands with `gcloud` need a login with access to the project `ji-cloud`, and only read, unless it says otherwise.
- **To tick something**, change `[ ]` to `[x]` in this file, with a pull request into `sandbox`.

!!! note "Adding to this page"
    Whoever adds something that production needs, such as a secret, a Google Cloud resource, a heavy migration or a switch that is off for release, adds it here in the same pull request. This repo is public: write names, never values.

## Before the merge

### Decide

- [ ] **Should the AI Creator's page be closed on the live site until its launch?** It's [open question 2](https://github.com/ji-devs/ji-cloud/blob/sandbox/bug-tracking/open-questions.md), and has to be answered before the release.
- [ ] **Which switched-off features go live with this release?** See [Switched off on the live site](#switched-off-on-the-live-site). None of them has to.

### Secrets

These are new since the last release. The API reads them from Secret Manager in the project `ji-cloud`, under exactly these names. It reads them only when it starts, so add them before the merge. The API that is live now ignores them. [.env and secrets](../getting-started/env.md) describes each one.

To see which names exist: `gcloud secrets list --project ji-cloud --format='value(name)'`

- [ ] **`CLASS_PASSWORD_KEY`** (to confirm): ClassMate and KidZone. Without it, their routes answer 501. Make a new one for production, not a copy of sandbox's. It must be 32 bytes as hex, or the API doesn't start. Never change it later: that makes every student password and printed card unreadable.
- [ ] **`ANTHROPIC_API_KEY`** (to confirm): "Generate with AI" in the image picker, "Edit a copy with AI" for admins, the AI Creator, suggestions in Word Puzzles, and the check of Custom Activities. Without it, all of these answer 501.
- [ ] **`RECRAFT_API_KEY`** (to confirm): draws the pictures of "Generate with AI", which answers 501 without it. "Edit a copy with AI" also uses it for brand-new pictures, but works without.
- [ ] **`GEMINI_API_KEY`** (to confirm): "Edit a copy with AI", which answers 501 without it. The Google account behind the key may need a prepaid balance.
- [ ] **Spending limits** at Anthropic, Recraft and Google for the keys above (to confirm, in each one's console). Once `ANTHROPIC_API_KEY` and `RECRAFT_API_KEY` are set, every signed-in user can generate pictures.
- [ ] **The API may read every secret in the project** (to confirm). The new API asks for all these names when it starts. A name that doesn't exist is fine, but one that it isn't allowed to read stops it from starting. Its account needs `Secret Manager Secret Accessor` on the whole project, not only on single secrets: look under IAM in the Google Cloud console.

`ANTHROPIC_MODEL` and `GEMINI_IMAGE_MODEL` are new too, but optional: without them, the defaults in the code count. `AI_CREATOR_MOCK` is for local development only.

### Google Cloud

- [ ] **The API's time limit and memory** (to confirm). The new AI features work inside a request, for up to 4 minutes. Compare production with sandbox, where they already run. The time limit should be at least 300 seconds, and the memory no less than sandbox's:

    ```sh
    format='yaml(spec.template.spec.timeoutSeconds, spec.template.spec.containers[0].resources)'
    gcloud run services describe ji-cloud-api --project ji-cloud --region europe-west1 --format="$format"
    gcloud run services describe ji-cloud-api-sandbox --project ji-cloud-developer-sandbox --region europe-west1 --format="$format"
    ```

    The check of a Custom Activity or of its [source](../architecture/how-it-runs/html-packages.md#the-source) takes an estimated 120–180 MB for a big one, and up to 5 run at once. So give the API 1 GB or more before those go live.

- [ ] **The `media-clean` job runs in production** (to confirm). It isn't new, but now it also deletes the pictures and recordings of students that no JIG uses. The jobs are listed under Cloud Scheduler in the Google Cloud console; see [Scheduled jobs](google-cloud.md#scheduled-jobs).

- [ ] **Make the MCP server's account**: steps 1 and 2 [below](#mcp-server). Without it, the server's first deploy fails.

Custom Activities need a setup of their own, but only when they go live: see [below](#custom-activities).

### Database

The API runs its migrations by itself when it starts, before it answers any request. 24 are new. None of them deletes data.

- [ ] **Postgres 13 or newer** (to confirm). The new migrations use `gen_random_uuid()`, which older versions don't have built in; the API then wouldn't start.

    ```sh
    gcloud sql instances describe ji-cloud-003 --project ji-cloud --format='value(databaseVersion)'
    ```

- [ ] **Try the migrations on a copy of the production database**, and time them. These depend on how much data there is, and sandbox may have less:

    | Migration | What takes time |
    |---|---|
    | `20270103090000_jig-name-index` | builds an index on `jig_data`; saving JIGs waits meanwhile |
    | `20270104090000_reindex-assets-without-ages` | updates every published JIG, resource and playlist without an age |
    | `20270105090000_indexed-english-texts` | adds a column and an index to `image_metadata` and `jig_data`; reading and saving images and JIGs waits meanwhile |
    | `20270110090001_own_pictures_in_jigs`, and the three after it | build indexes over every activity (`jig_data_module` and the same for courses, playlists and resources), reading all of its content; saving activities waits meanwhile. Each is a migration of its own, so those that finished stay. Locally, 50,000 activities of 5 KB took 4 seconds |

    `20261228090000_student_jigs` also locks the `jig` table while it checks every row, which should be short.

    If they take minutes, Cloud Run may give up on the new API before it's ready. Those that finished stay, and the next start goes on from there.

- [ ] **Room at Algolia** (to confirm, in its dashboard). After the release, every published image and JIG is sent to the search index again. Compare their number with what the plan includes.
- [ ] **`ALGOLIA_MANAGEMENT_KEY` may read settings** (to confirm, in Algolia's dashboard: the key needs the `settings` permission as well as `editSettings`). New: the API reads the order of the JIG search before it changes it. Without the permission, the API starts and only logs an error, and the new order isn't set.

### Testing

- [ ] **The API's tests**, `task api:test`. CI doesn't run them.
- [ ] **The frontend's unit tests**, `task test`. CI runs them only on the pull request into `master`, so find failures early.
- [ ] **On devices**: the list ["Needs somebody to try it"](https://github.com/ji-devs/ji-cloud/blob/sandbox/bug-tracking/open-questions.md#needs-somebody-to-try-it), mostly iPad, iPhone, Android, Safari and Firefox. The whole frontend is new to the live site, and nothing tests its pages in a real browser automatically.

### The pull request into master

- [ ] **Resolve the conflicts first.** `master` has nine commits of its own: search inside JIGs and the JIG count on the home page. They are copies of changes that `sandbox` has too, so `sandbox`'s version of every file is the right one. But Git sees conflicts in 27 files, and GitHub runs no checks on a pull request with conflicts.

    Merge `master` into a new branch from `sandbox`, and keep `sandbox`'s side everywhere, including the deleted `frontend/apps` and `frontend/elements`. Merge that branch into `sandbox` with a normal merge, not a squash. Look at `git log origin/sandbox..origin/master` before: if it lists more than those nine, the extra ones may be missing from `sandbox`.

- [ ] **The ruleset of `master` requires the check `CI`** (to confirm, on GitHub under Settings → Rules). The checks were reorganized since the last release; see [Pull request checks](ci-cd.md#pull-request-checks).

## During the merge

- [ ] **Choose a quiet hour.** The API, the pages server and the frontend deploy at the same time and finish in any order. If the pages server is first, pages stay blank until the new frontend is there too. See [During a deploy](ci-cd.md#during-a-deploy).
- [ ] **Back up the database** just before. This command makes a backup:

    ```sh
    gcloud sql backups create --instance ji-cloud-003 --project ji-cloud
    ```

- [ ] **Merge**, and watch the workflows on GitHub under Actions. "Release" is new and runs for the first time: a minute after the merge, it starts the parts that GitHub didn't start by itself. Open each one, because "Release" only starts them. Frontend, Api, Pages, MCP, Screenshot and FastlyPurge should all run and succeed. The check at the end of MCP may need a second try: see step 3 [below](#mcp-server).
- [ ] **Look at the API's log** in Cloud Run for `Migrations complete`, and for errors after it.

!!! warning "There is no quick way back"
    Once the first new migration has run, the old API can't start any more, so going back to an earlier revision in Cloud Run doesn't work. This also holds while the new API is still starting: the old one goes on answering, but can't start more copies of itself. Fix forward, or revert as described in [Going back after a bad deploy](ci-cd.md#going-back-after-a-bad-deploy).

## After the merge

- [ ] **Try the live site**: sign in, play a JIG, make and publish one, add a picture under [My pictures](../backend/uploads.md#my-pictures) and delete it again, search, print cards, and open a student link.
- [ ] **Open the MCP server and connect its address**: steps 3 to 7 [below](#mcp-server).
- [ ] **Try what only the live site has**: the HubSpot chat, which should show on the home page only.
- [ ] **Follow the search index.** The `update-algolia` job sends 100 images and 100 JIGs per run. Until all are through, search works as before; then English searches leave out matches from other languages. Both numbers should go down to 0:

    ```sql
    select count(*) from image_metadata join image_upload on image_id = id
    where last_synced_at is not null and not has_english_index and processed_at is not null;

    select count(*) from jig_data join jig on jig.live_id = jig_data.id
    where last_synced_at is not null and not has_english_index;
    ```

- [ ] **Give teachers ClassMate**, if wanted: an admin ticks it for each one on the admin's Users page. Everybody else, except admins, sees that it's coming soon.
- [ ] **Remove the GitHub secrets that nothing uses any more**: `FONTAWESOME_NPM_AUTH_TOKEN` and `FIREBASE_TOKEN`. Only the old workflows on `master` name them.
- [ ] **Tick "Printing cards"** under priority 1 in [BUG-TRACKING.md](https://github.com/ji-devs/ji-cloud/blob/sandbox/BUG-TRACKING.md). It's fixed on the live site once the new frontend is there.

## Switched off on the live site

These features are on sandbox, and stay off on jigzi.org after the merge. To switch one on, change the places below in a pull request into `sandbox`, with the tests that expect it to be off. It then goes live with the next merge into `master`.

- `config.rs` is `shared/rust/src/config.rs`.
- `NOT_RELEASED` is in `frontend/src/pages/asset/edit/edit/jig/module-selection/state.ts`.

| Feature | Where to switch it on | What it needs first |
|---|---|---|
| Tracing | `tracing_enabled` in `config.rs`, and `NOT_RELEASED` | a decision; the repo names nothing else |
| Word Puzzles | `word_puzzles_enabled` in `config.rs`, `NOT_RELEASED`, and `offeredActivities` in `frontend/src/pages/asset/edit/ai-creator/brief.ts` | a decision; `ANTHROPIC_API_KEY` for the suggestions, which are hidden without it |
| Alef-Bet Wheel and Shoresh Wheel | `NOT_RELEASED` | the steps [below](#the-wheels) |
| AI Creator (its buttons) | `ai_creator_enabled` in `config.rs`, and `aiCreatorAvailable` in `frontend/src/ui/ai-creator/ai-creator.ts` | a decision; `ANTHROPIC_API_KEY` |
| Custom Activities | [Going live](../architecture/how-it-runs/html-packages.md#going-live) | the steps [below](#custom-activities) |

- [ ] Tracing
- [ ] Word Puzzles
- [ ] Alef-Bet Wheel and Shoresh Wheel
- [ ] AI Creator
- [ ] Custom Activities

Two other things are off, and can stay so: the [translation of activity text](../backend/search-inside-jigs.md#translating-activity-text-off-by-default), which an admin can switch on, and the workflow of this book, which publishes only from `sandbox`.

### The wheels

- [ ] **Upload the recordings and pictures** to the media bucket, under `audio/module/alef-bet-wheel/` and `module/`. Without the recordings the wheels are silent. The same upload serves sandbox.
- [ ] **A Hebrew expert checks the verbs** of the Shoresh Wheel (`frontend/src/module/kinds/shoresh-wheel/verbs`).
- [ ] **JI staff check the starter words** of the Alef-Bet Wheel (`frontend/src/module/kinds/alef-bet-wheel/common`).
- [ ] **Try them on a real tablet and phone.** Only Chromium on a computer has been tested.

### Custom Activities

- [ ] **Try them in Safari, Firefox and on iPads.** Only Chromium has been tested.
- [ ] **`ANTHROPIC_API_KEY`** is in Secret Manager ([above](#secrets)).
- [ ] **Run the Google Cloud setup** (to confirm: nobody has recorded whether this was done). These fail if it wasn't:

    ```sh
    gcloud storage buckets describe gs://ji-cloud-html-packages-eu-001 --project ji-cloud
    gcloud tasks queues describe html-package-check --location us-central1 --project ji-cloud
    gcloud functions describe html-package --gen2 --region europe-west1 --project ji-cloud
    gcloud functions describe html-package-check --gen2 --region europe-west1 --project ji-cloud
    ```

    An owner of the project `ji-cloud` runs it, from an up-to-date `sandbox`. It changes production, and is safe to repeat:

    ```sh
    bash backend/html-packages/setup.sh release
    ```

    It switches on the Google services it needs, and makes a private bucket, a service account for each of the two functions, the queue, the two functions, and the permissions between them, the API and GitHub. It stops if a person, and not GitHub, was the last to deploy the API. It can run before the merge, because nothing uses these things until the switch is on.

- [ ] **Deploy the functions with the API** (step 4 of [Going live](../architecture/how-it-runs/html-packages.md#going-live) makes the workflow do it): `html-package-check` has to know sources, and the screenshot function has to know Custom Activities, or their pictures show a loading screen. The screenshot function already deploys to production with a merge.
- [ ] **Fastly.** Sandbox plays them from Fastly, and the live site would still use the slower function: step 3 of [Going live](../architecture/how-it-runs/html-packages.md#going-live).
- [ ] **Sources need nothing more.** They use the same bucket (folder `source/`, which must have **no** rule that deletes old files), queue, accounts and key. The API makes their table when it starts. Their check costs about as much as an activity's and shares its daily limits in dollars.
- [ ] **Switch it on** in the code and the workflows: step 4 of [Going live](../architecture/how-it-runs/html-packages.md#going-live).
- [ ] **Try one of each on the live site** after the switch: upload a folder and a `.zip`, add a source and download it, and look at the picture on the JIG's card. Then check that another account can't see the source. Through a connected AI app, ask for a change to an activity that has a source, and to one that has none: it should make the first, and say that it can't do the second. The app's part needs no setup of its own.

### MCP server

The [MCP server](../architecture/how-it-runs/mcp.md), through which AI apps make JIGs, deploys to production with this release. The setup script runs twice, before and after the merge. On sandbox all of this is done, and `https://mcp.sandbox.jigzi.org/mcp` works.

It takes an owner of the Google Cloud project `ji-cloud`, and needs nothing installed: open [Cloud Shell](https://shell.cloud.google.com/?project=ji-cloud) in a browser, and check that the right Google account is signed in.

**Before the merge**

- [ ] **1. Decide whether AI apps may add what the editor hides.** The server offers Tracing, Word Puzzles and Custom Activities whatever the switches above say. The API refuses Custom Activities while those are off, but not the other two. To hide them, leave them out of `ACTIVITY_TYPES` in `backend/mcp/src/content/index.ts`.
- [ ] **2. Make the server's account.** In Cloud Shell:

    ```sh
    git clone --depth 1 --branch sandbox https://github.com/ji-devs/ji-cloud.git ~/ji-cloud-setup
    bash ~/ji-cloud-setup/backend/mcp/setup.sh release
    ```

    This makes `mcp-server`, an account without any rights, and lets GitHub deploy with it. It ends with `Next: run the workflow "MCP - Backend"`: the merge does that. If it says that a person was the last to deploy the API or change its settings (such as its memory, [above](#google-cloud)), run the API's workflow on `master` first, and then the script again.

**After the merge**

- [ ] **3. Look at the workflow "MCP - Backend".** It makes the service. On sandbox, GitHub was allowed to open it to everybody. If it isn't here, the check at the end fails with a 403 until the next step is done.

    The check probably fails the first time with "The API doesn't let apps in", because the new API takes longer to deploy than this server. Wait until "Api - Backend" has succeeded, and run "MCP - Backend" again.

- [ ] **4. Run the same script again**, which is safe to repeat. It makes sure that the server is open to everybody, connects `mcp.jigzi.org`, and shows a DNS record. If Google says that the domain isn't verified, use the account that ran this for sandbox.

    ```sh
    bash ~/ji-cloud-setup/backend/mcp/setup.sh release
    ```

- [ ] **5. Add the DNS record** where the DNS of jigzi.org is managed. For sandbox it was a `CNAME` with the name `mcp.sandbox` and the value `ghs.googlehosted.com`, so expect the same with the name `mcp`. The certificate follows by itself, within a day. Until then, only the `run.app` address works.
- [ ] **6. Try it**, from a developer's checkout (or run the workflow "MCP - Backend" again, which does the same): after `task mcp:install`, `task mcp:smoke TARGET=release` should say that both addresses work. Until the certificate is there, it says that the server's own address doesn't work yet, which is fine. Then [connect Claude](../claude/index.md) and make a JIG, with a Custom Activity if those are on.
- [ ] **7. Tidy up**: `rm -rf ~/ji-cloud-setup` in Cloud Shell.

## Nothing to do

These were compared too, and need nothing new for this release:

- **Fastly:** no new hosts or settings, until Custom Activities go live ([above](#custom-activities)).
- **The buckets' CORS rules:** only an old test address was removed.
- **Media:** sandbox and production share one bucket, so the pictures are already there.
- **GitHub secrets:** the workflows use no new ones.
- **Cloud Scheduler:** no new jobs.
- **Email, Stripe and Google sign-in:** no new variables.

*Checked against the code on 2026-12-26.*
