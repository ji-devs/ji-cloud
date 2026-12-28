# Bug tracking

**Progress: 1,295/1,604 completed**

**[Open questions](bug-tracking/open-questions.md)**: what waits for a decision, a test or information from the team.

Everything we know that needs fixing in Jigzi, with a checkbox for each item:

- **1,247 known bugs**, with numbers such as `PB-Q-memory-08`. The new SolidJS frontend copied the old one exactly, bugs included, so that nothing changed for users by surprise. 1,168 are confirmed; the 79 marked *(not checked)* were only read in the code.
- **335 GitHub issues** that were open after the triage of December 2026, and 1 reported since.

This page has the priorities. The checkboxes are in [`bug-tracking/`](bug-tracking), with one file per area. (GitHub can't display it all as one page.)

## How to use it

- **Where to start:** work from the top down: priority 1, then 2, then 3.
- **Fixing something:** tick its box (`[x]`) in the same commit as the fix. A security item with a `PB-` number has a second box under "Fix first" in its area's file: tick both.
- **Never delete, shorten or move an entry.** When something is fixed, only change `[ ]` to `[x]`. A short note at the end of an entry is fine.
- **Progress line:** keep the line under the title up to date. It counts the lines of this page and `bug-tracking/*.md` that start with `- [x]`, out of all that start with `- [x]` or `- [ ]`. Count them, don't add up. The total must never go down.
- **Questions for the team:** add them to [Open questions](bug-tracking/open-questions.md), and leave the entry itself where it is.
- **Looking up a number:** search `bug-tracking/` for it.
- **Known bugs:** comments and tests in the code carry the number. Fix the bug, remove those comments, and change the tests that expect the old behavior.
- **GitHub issues:** the issue itself says what is done, what is left and where to look. Claude uses the `check-issue` skill before reading one. Close the issue once the fix is on sandbox.
- **Value** is an estimate of how much teachers and students notice an issue: 5 is a lot, 1 is little. In each list of issues the highest value comes first.
- **Bugs and tasks** can be started right away. **Feature requests** first need a decision whether we want them, unless they say "wanted".
- **Related** names the known bugs with the same or a similar cause. Fix them together and tick both boxes.
- **Finding the code:** search the code for the number. The line numbers in the links are from December 2026 and move as the code changes. "Comments" are lines that carry the number; "Code" is the place to look at when no line does.
- **Crashes:** the crash screen only shows in local builds. On the released site the page stays up and the action silently fails.
- **"Old build"** is the Rust and Lit frontend, release [v1.1.0](https://github.com/ji-devs/ji-cloud/releases/tag/v1.1.0).

## Priority 1: security

Fix these first. Unless noted, they were found by reading the code and have not been tried. They were there before the new frontend, so jigzi.org has them too.

- [x] **Sign-in link can lead to another site** (PB-Q-user-auth-01). After signing in, the text in `?redirect=` is put right behind the site's address without a check, so `?redirect=.example.com` leads to `jigzi.org.example.com`. Accept only a value that starts with a single `/`. [auth.ts:163](frontend/src/lib/auth.ts#L163)
- [ ] **Drafts can be read without signing in** by anyone who knows the ID. This holds for JIGs, playlists, resources, courses and their activities; only the JIGs that students make are protected. Decide whether previews need this, and otherwise check who is asking. [jig.rs:117](backend/api/src/http/endpoints/jig.rs#L117), [playlist.rs:102](backend/api/src/http/endpoints/playlist.rs#L102), [resource.rs:102](backend/api/src/http/endpoints/resource.rs#L102), [course.rs:92](backend/api/src/http/endpoints/course.rs#L92), [module.rs:86](backend/api/src/http/endpoints/module.rs#L86) **Note:** left open, because it needs a decision: the previews of the editors and the players load drafts without signing in, so anyone who shares a draft's link with a colleague relies on it. To close it, the previews must send the sign-in first (`noAuth` in [edit](frontend/src/module/shell/edit/entry/state.ts#L84) and [play](frontend/src/module/shell/play/entry/state.ts#L205)); once that is live, the API can check.
- [x] **A subscription can start without an accepted card** (PB-Q-user-account-49). Coming back from Stripe, the page subscribes whatever status Stripe reports (seen in tests with made-up answers), and the API doesn't look at the status of the setup intent either. Check it in the API. [actions.ts:14](frontend/src/pages/user/subscribe2/actions.ts#L14), [billing.rs:118](backend/api/src/http/endpoints/billing.rs#L118)
- [x] **Printing cards puts their text into the page as markup** (PB-T105-print-apostrophe). This is only on jigzi.org, in the old frontend: text in a card could add its own elements to the print page. The new frontend drops them. Fixed on jigzi.org once it gets the new frontend. **Note:** Fixed in the new frontend, which prints the whole text; open until jigzi.org has it. It does since the release of 28 December 2026.
- [x] **Messages are accepted from any window** (PB-Q-asset-edit-22, PB-Q-asset-play-32). The JIG editor, the player and the popup around a player don't check where a message comes from. Low risk: someone could open the publish page or send points. [jig-player.tsx:225](frontend/src/pages/asset/play/jig/jig-player.tsx#L225), [player-popup.tsx:6](frontend/src/ui/player-popup/player-popup.tsx#L6)
- [ ] **Replace two Algolia keys.** They ended up in log files on a developer's computer. They are not in this repository.
- [ ] **Close the old test account**, or change its password. The old browser tests signed in with it on jigzi.org, so the password is in the Git history. Nothing uses the account any more.

## Priority 2: what hurts teachers and students most

Start with lost work and wrong payments, then things that can't be used, then the rest. Each area's file has these under "Fix first"; tick them there.

### Known bugs

Picked by judgment.

- **PB-T108-publish-before-draft** ([JIG editor](bug-tracking/jig-editor.md)): On a slow connection, opening or reloading the publish page can empty the JIG's name, description, ages and keywords.
- **PB-Q-user-account-38** ([Account, plans and payment](bug-tracking/account-plans-and-payment.md)): Opening the last page of a school's registration a second time erases its website, description, type and picture.
- **PB-API-draft-save-deadlock** ([JIG editor](bug-tracking/jig-editor.md)): Rarely, and more often when the server is busy, a change just made in the editor isn't saved.
- **PB-Q-drag-drop-13** ([Drag and Drop](bug-tracking/drag-and-drop.md)): Drag & Drop: after an area is deleted, items belong to the wrong area or to none, and the activity can't be finished.
- **PB-Q-embed-23** ([Embed](bug-tracking/embed.md)): Embed and Video: pressing Delete to correct the link loses the whole video or page.
- **PB-Q-poster-07** ([Poster](bug-tracking/poster.md)): Poster and Cover: pressing Delete to correct a word in the search field loses the selected picture.
- **PB-Q-asset-edit-02** ([JIG editor](bug-tracking/jig-editor.md)): The age ranges chosen before are lost as soon as the publish page opens.
- **PB-Q-asset-edit-06** ([JIG editor](bug-tracking/jig-editor.md)): The duration a teacher types on the publish page is lost.
- **PB-Q-asset-edit-35** ([JIG editor](bug-tracking/jig-editor.md)): Turning off the public switch makes a JIG unlisted, not private: anyone with the link can still open it.
- **PB-T160-end-after-publish** ([JIG editor](bug-tracking/jig-editor.md)): After publishing, a click on End in the sidebar does nothing until the page is reloaded.
- **PB-Q-classroom-kidzones-01** ([Classroom](bug-tracking/classroom.md)): Manage, Print cards, Archive and Delete in the three-dot menu of a KidZone do nothing.
- **PB-Q-kids-kidzone-05** ([Kids](bug-tracking/kids.md)): On a shared computer, a student who signs out while the internet is down is still signed in for the next child.
- **PB-Q-kids-kidzone-08** ([Kids](bug-tracking/kids.md)): Playing one's own JIG for over an hour ends with the JIG closing and the code screen.
- **PB-Q-user-account-21** ([Account, plans and payment](bug-tracking/account-plans-and-payment.md)): When pausing a subscription fails, the page still says it is paused, and the person goes on paying.
- **PB-TP03-002** ([Account, plans and payment](bug-tracking/account-plans-and-payment.md)): Somebody with a plan but without a Stripe account can't open their settings at all.
- **PB-Q-user-account-57** ([Account, plans and payment](bug-tracking/account-plans-and-payment.md)): A paused yearly plan or trial can't be resumed in the settings.
- **PB-Q-user-account-43** ([Account, plans and payment](bug-tracking/account-plans-and-payment.md)): A promotion code with an & or # in it doesn't work, and the person pays the full price.
- **PB-Q-user-auth-06** ([Login and registration](bug-tracking/login-and-registration.md)): The Enter key doesn't send the login form.
- **PB-Q-user-auth-08** ([Login and registration](bug-tracking/login-and-registration.md)): When the email for a new password can't be sent, nothing says so.
- **PB-Q-user-auth-28** ([Login and registration](bug-tracking/login-and-registration.md)): An old or used link in the confirmation email leads to an empty page.
- **PB-Q-community-01** ([Community](bug-tracking/community.md)): Community: when a request fails, nothing says so, and a profile just typed is lost.
- **PB-Q-asset-play-08** ([JIG player](bug-tracking/jig-player.md)): Some course units with a Hebrew description don't open.
- **PB-Q-ai-creator-01** ([AI Creator](bug-tracking/ai-creator.md)): AI Creator: "Try again" does nothing.
- **PB-Q-_shared-chrome-83** ([API and data](bug-tracking/api-and-data.md)): The mail about a reported JIG or resource has a link that doesn't open it.
- **PB-C3-text-webkit-caret-at-start** ([Text editor](bug-tracking/text-editor.md)): Safari: letters typed on the Hebrew keyboard come out in reverse order.

### GitHub issues

All bugs and tasks with a value of 4 or 5.

- **[#2913](https://github.com/ji-devs/ji-cloud/issues/2913)** ([Text editor](bug-tracking/text-editor.md), value 5): iPad: can't select or type text in a text box on the canvas *(needs an iPad or iPhone to check)*
- **[#3297](https://github.com/ji-devs/ji-cloud/issues/3297)** ([Home and search](bug-tracking/home-and-search.md), value 5): Search: a JIG whose name matches exactly should come first
- **[#4100](https://github.com/ji-devs/ji-cloud/issues/4100)** ([Shared board tools](bug-tracking/shared-board-tools.md), value 5): iPad: the background image is shown larger, so items and areas are in the wrong place *(needs an iPad or iPhone to check)*
- **[#1756](https://github.com/ji-devs/ji-cloud/issues/1756)** ([Shared board tools](bug-tracking/shared-board-tools.md), value 4): Uploaded backgrounds lose quality
- **[#2015](https://github.com/ji-devs/ji-cloud/issues/2015)** ([Shared module shell](bug-tracking/shared-module-shell.md), value 4): Activities download every font before they show, which makes the first open slow
- **[#2262](https://github.com/ji-devs/ji-cloud/issues/2262)** ([JIG player](bug-tracking/jig-player.md), value 4): Jig Player - when playing a video, pause button should pause the video
- **[#2510](https://github.com/ji-devs/ji-cloud/issues/2510)** ([Home and search](bug-tracking/home-and-search.md), value 4): Search returns unrelated results because all translations are searched together (images and JIGs)
- **[#2549](https://github.com/ji-devs/ji-cloud/issues/2549)** ([Shared board tools](bug-tracking/shared-board-tools.md), value 4): Audio tab: choosing "Upload a file" deletes the recording without asking
- **[#2731](https://github.com/ji-devs/ji-cloud/issues/2731)** ([Shared page parts](bug-tracking/shared-page-parts.md), value 4): Shared JIG links keep the old text direction and scoring after the JIG is republished
- **[#2750](https://github.com/ji-devs/ji-cloud/issues/2750)** ([Text editor](bug-tracking/text-editor.md), value 4): Sefaria and Dicta windows are cut off on smaller screens
- **[#2792](https://github.com/ji-devs/ji-cloud/issues/2792)** ([JIG editor](bug-tracking/jig-editor.md), value 4): Ipad: The menu on JIG panel when creating does not open - cannot delete an activity *(needs an iPad or iPhone to check)*
- **[#2848](https://github.com/ji-devs/ji-cloud/issues/2848)** ([Text editor](bug-tracking/text-editor.md), value 4): Hebrew keyboard: keys do nothing until the text is clicked again
- **[#2865](https://github.com/ji-devs/ji-cloud/issues/2865)** ([Card games in general](bug-tracking/card-games-in-general.md), value 4): Card games: deselect a card after its audio is recorded
- **[#2918](https://github.com/ji-devs/ji-cloud/issues/2918)** ([Shared board tools](bug-tracking/shared-board-tools.md), value 4): Three-dots menu of a text or picture opens outside the screen
- **[#3046](https://github.com/ji-devs/ji-cloud/issues/3046)** ([JIG player](bug-tracking/jig-player.md), value 4): iPad and iPhone: some audio does not play *(needs an iPad or iPhone to check)*
- **[#3112](https://github.com/ji-devs/ji-cloud/issues/3112)** ([Card games in general](bug-tracking/card-games-in-general.md), value 4): Card games: long text doesn't fit on the cards while editing
- **[#3237](https://github.com/ji-devs/ji-cloud/issues/3237)** ([Text editor](bug-tracking/text-editor.md), value 4): Firefox: the text box frame doesn't fit the text, and English text is reversed *(needs Firefox to check)*
- **[#3267](https://github.com/ji-devs/ji-cloud/issues/3267)** ([Drag and Drop](bug-tracking/drag-and-drop.md), value 4): Drag & Drop editor: deleted items stay in the Place tab, and other items can get the wrong place
- **[#3330](https://github.com/ji-devs/ji-cloud/issues/3330)** ([Card games in general](bug-tracking/card-games-in-general.md), value 4): Card games: words are cut off on the cards while editing
- **[#3422](https://github.com/ji-devs/ji-cloud/issues/3422)** ([Shared board tools](bug-tracking/shared-board-tools.md), value 4): Web images: no message when an image cannot be added, the panel stays stuck
- **[#3491](https://github.com/ji-devs/ji-cloud/issues/3491)** ([Text editor](bug-tracking/text-editor.md), value 4): Text color picker is squeezed to a strip at the bottom of smaller screens
- **[#3507](https://github.com/ji-devs/ji-cloud/issues/3507)** ([Text editor](bug-tracking/text-editor.md), value 4): Long texts wrap at the edge of the canvas and don't match their frame
- **[#3692](https://github.com/ji-devs/ji-cloud/issues/3692)** ([JIG editor](bug-tracking/jig-editor.md), value 4): JIG panel: a dragged activity does not always stay in the panel
- **[#3721](https://github.com/ji-devs/ji-cloud/issues/3721)** ([JIG player](bug-tracking/jig-player.md), value 4): iPhone landscape: browser at top covers close button and Jigzi panel - can't close *(needs an iPad or iPhone to check)*
- **[#3755](https://github.com/ji-devs/ji-cloud/issues/3755)** ([JIG editor](bug-tracking/jig-editor.md), value 4): My JIGs: the "Draft" label is still there right after publishing
- **[#3771](https://github.com/ji-devs/ji-cloud/issues/3771)** ([JIG player](bug-tracking/jig-player.md), value 4): iPad player: a long tap opens the browser's menu during a game *(needs an iPad or iPhone to check)*
- **[#3772](https://github.com/ji-devs/ji-cloud/issues/3772)** ([Home and search](bug-tracking/home-and-search.md), value 4): Search: assets shown as "All Ages" are not found when an age is chosen
- **[#3775](https://github.com/ji-devs/ji-cloud/issues/3775)** ([Login and registration](bug-tracking/login-and-registration.md), value 4): After logging in or signing up, return to the page you were on
- **[#3811](https://github.com/ji-devs/ji-cloud/issues/3811)** ([Card games in general](bug-tracking/card-games-in-general.md), value 4): Card activities: with the same word twice in a list, a correct answer can be marked wrong
- **[#4045](https://github.com/ji-devs/ji-cloud/issues/4045)** ([Shared board tools](bug-tracking/shared-board-tools.md), value 4): Listen & Learn and Drag & Drop editors: a traced area shifts after drawing it
- **[#4073](https://github.com/ji-devs/ji-cloud/issues/4073)** ([JIG player](bug-tracking/jig-player.md), value 4): iPad player: the bottom of the screen is cut off and tap areas are in the wrong place *(needs an iPad or iPhone to check)*
- **[#4085](https://github.com/ji-devs/ji-cloud/issues/4085)** ([JIG player](bug-tracking/jig-player.md), value 4): iPad player: the arrow bar at the bottom is sometimes missing until you open the side panel *(needs an iPad or iPhone to check)*
- **[#4119](https://github.com/ji-devs/ji-cloud/issues/4119)** ([JIG player](bug-tracking/jig-player.md), value 4): iPad: the beginning of short sounds is cut off *(needs an iPad or iPhone to check)*

## Priority 3: everything else, by area

The areas that matter most to teachers and students come first. This is a rough guide: a less important area can still have an urgent bug. The numbers are how many entries each file started with, including the ideas and the numbers that are not bugs.

Each file is in this order: fix first, other GitHub issues, other known bugs, feature requests. The known bugs under "Other known bugs" have not been rated one by one.

### 3.1 Playing and making JIGs

| Area | Known bugs | GitHub issues |
|---|---|---|
| [JIG player](bug-tracking/jig-player.md) | 52 | 20 |
| [JIG editor](bug-tracking/jig-editor.md) | 73 | 28 |
| [Shared board tools](bug-tracking/shared-board-tools.md) | 71 | 26 |
| [Text editor](bug-tracking/text-editor.md) | 34 | 21 |
| [Shared module shell](bug-tracking/shared-module-shell.md) | 32 | 20 |

### 3.2 Finding JIGs and signing in

| Area | Known bugs | GitHub issues |
|---|---|---|
| [Home and search](bug-tracking/home-and-search.md) | 46 | 32 |
| [Login and registration](bug-tracking/login-and-registration.md) | 53 | 11 |
| [Shared page parts](bug-tracking/shared-page-parts.md) | 58 | 19 |

### 3.3 Activities

| Area | Known bugs | GitHub issues |
|---|---|---|
| [Card games in general](bug-tracking/card-games-in-general.md) |  | 22 |
| [Drag and Drop](bug-tracking/drag-and-drop.md) | 28 | 9 |
| [Matching](bug-tracking/matching.md) | 34 | 5 |
| [Memory](bug-tracking/memory.md) | 31 | 6 |
| [Flashcards](bug-tracking/flashcards.md) | 32 | 2 |
| [Card Quiz](bug-tracking/card-quiz.md) | 33 |  |
| [Tapping Board](bug-tracking/tapping-board.md) | 13 | 4 |
| [Find the Answer](bug-tracking/find-the-answer.md) | 22 | 3 |
| [Video](bug-tracking/video.md) | 23 | 6 |
| [Embed](bug-tracking/embed.md) | 28 | 2 |
| [Cover](bug-tracking/cover.md) | 7 | 4 |
| [Poster](bug-tracking/poster.md) | 7 |  |
| [Tracing](bug-tracking/tracing.md) | 33 |  |
| [Word Puzzles](bug-tracking/word-puzzles.md) | 44 |  |
| [Legacy module](bug-tracking/legacy-module.md) | 34 | 3 |

### 3.4 Classes and accounts

| Area | Known bugs | GitHub issues |
|---|---|---|
| [Classroom](bug-tracking/classroom.md) | 60 | 2 |
| [Kids](bug-tracking/kids.md) | 46 | 1 |
| [Account, plans and payment](bug-tracking/account-plans-and-payment.md) | 51 | 11 |

### 3.5 Sharing and community

| Area | Known bugs | GitHub issues |
|---|---|---|
| [Playlists, courses and resources](bug-tracking/playlists-courses-and-resources.md) |  | 24 |
| [Resource Cover](bug-tracking/resource-cover.md) | 7 |  |
| [Community](bug-tracking/community.md) | 56 | 15 |

### 3.6 Newer tools

| Area | Known bugs | GitHub issues |
|---|---|---|
| [AI Creator](bug-tracking/ai-creator.md) | 41 |  |
| [Assess & Review](bug-tracking/assess-and-review.md) | 28 |  |

### 3.7 Behind the scenes

| Area | Known bugs | GitHub issues |
|---|---|---|
| [API and data](bug-tracking/api-and-data.md) | 11 | 4 |
| [Servers, releases and tests](bug-tracking/servers-releases-and-tests.md) |  | 9 |
| [Admin](bug-tracking/admin.md) | 1 | 4 |
| [Admin: images and categories](bug-tracking/admin-images-and-categories.md) | 50 | 11 |
| [Admin: curation](bug-tracking/admin-curation.md) | 58 | 4 |
| [Admin: users and schools](bug-tracking/admin-users-and-schools.md) | 47 | 2 |
| [Developer pages](bug-tracking/developer-pages.md) | 3 |  |

### 3.8 Ideas and reference

| Area | Known bugs | GitHub issues |
|---|---|---|
| [New activities](bug-tracking/new-activities.md) |  | 6 |
| [Improvement ideas](bug-tracking/improvement-ideas.md) | 14 |  |
| [Numbers that turned out not to be bugs](bug-tracking/numbers-that-turned-out-not-to-be-bugs.md) | 150 |  |
