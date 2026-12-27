# Glossary

The domain terms that show up in type names, table names and URLs, with where each one lives. Where the product's wording differs from the code's, the row says so.

Related: [Database model](../code/database-model.md) · [Billing and plans](billing-and-plans.md)

| Term | What it is | Where it lives |
|---|---|---|
| <a id="jig"></a>JIG | An interactive lesson: an ordered list of modules plus a theme, background audio and player settings | `jig` → `jig_data` → `jig_data_module` |
| <a id="module"></a>Module | One activity in a JIG (memory game, poster, video…). Its content is a single JSON body | `ModuleKind` + Body in shared; `frontend/src/module/kinds/<kind>` |
| <a id="asset"></a>Asset | Umbrella for the four things users make: JIG, playlist, course, resource | `AssetType`, `AssetId` |
| <a id="playlist"></a>Playlist | An ordered list of JIGs with its own cover | `playlist_data_jig` |
| <a id="course"></a>Course | Units of content (video, link, PDF, image, audio) with a cover; called `pro_dev` until 2023 | `course_data_unit` |
| <a id="resource"></a>Resource | A file or link (PDF, image, audio, URL) with a resource-cover module | `resource_data_resource` |
| <a id="additional-resource"></a>Additional resource | Files or links attached to a JIG | `jig_data_additional_resource` |
| <a id="draft-live"></a>Draft / live | Every asset has two copies; editors change the draft, publishing replaces the live copy | `draft_id`, `live_id` |
| <a id="stable-id"></a>Stable id | A module's identity that survives publishing. A duplicated JIG gets new ones, and its [links](#link) follow them | `jig_data_module.stable_id` |
| <a id="privacy-level"></a>Privacy level | Public (indexed for search) or Unlisted (reachable by id; the UI calls it Private). A true Private level is not implemented | `*_data.privacy_level` |
| <a id="curation"></a>Curation | Admin review of an asset: per-field checks, a status and comments | `*_curation_data`, admin app |
| <a id="premium"></a>Premium | Content, images or themes that only paid plans can use | `*_admin_data.is_premium`, `image_metadata.is_premium` |
| <a id="jig-code"></a>JIG code | A 6-digit code a teacher creates so students can play without accounts | `jig_code`, `jig_code_session` |
| Family link | Lets anyone who has it play one approved student JIG, for a year; see [authentication](../../backend/auth.md#jigs-students-make) | `student_jig.family_token` |
| <a id="gated-jig"></a>Gated JIG | A JIG made by a student. Its id opens it for nobody; see [authentication](../../backend/auth.md#jigs-students-make) | `jig.gated`, `student_jig` |
| <a id="kidzone"></a>KidZone | Where students sign in, play and make JIGs. A teacher's KidZone is a class; some code and settings call it ClassMate | `class`, `class_student`; `pages/kids`, `pages/classroom/kidzones` |
| <a id="assess-review"></a>Assess & Review | A JIG whose activities all come from one bank of questions. The AI Creator makes it | `jig_data.assess_review`, `jig_question_bank` |
| <a id="circle"></a>Circle | A community group that users create and join | `circle`, `circle_member` |
| <a id="public-user"></a>Public user | The community-facing profile of a user, with followers | `public_user`, `user_follow` |
| <a id="account"></a>Account | The billing owner: one individual, or a school with teacher seats | `account`, `user_account`, `school` |
| <a id="plan-tier"></a>Plan tier | Free, Basic or Pro; decides creation and play limits | `subscription_plan`, `account.tier_override` |
| <a id="scope"></a>Scope | A permission on a user: Admin, `AdminAsset`, `ManageSelfAsset`, `ManageImage`… | `user_scope`, `UserScope` |
| <a id="session-mask"></a>Session mask | What one session token may do: general API, create profile, verify email, change password… | `session.scope_mask` |
| <a id="remote-target"></a>Remote target | Which environment a build talks to: Local, Sandbox or Release | `shared/rust/src/config.rs` |
| <a id="components"></a>Components | The Solid components that pages and modules are built from | `frontend/src/ui` |
| <a id="sticker-trace"></a>Sticker / trace | Things on a design module's canvas: stickers are images, text and embeds; traces are drawn shapes that mark hot spots | `frontend/src/module/systems/stickers`, `…/systems/traces` |
| <a id="link"></a>Link, menu | An image or text on a Cover or Poster that opens another activity of the JIG, or ends it. A page with links works as a menu: its setting says whether the student returns to it afterwards. An image or text can also have a sound, heard on a click before its link opens | `StickerLink`, `AfterLink`; `…/systems/stickers/link`, `menus` in `pages/asset/play/jig/state.ts` |
| <a id="theme"></a>Theme | A look (fonts, colours, backgrounds) set on the JIG and inherited by its modules | `frontend/config/themes.json` |
| <a id="legacy-jig"></a>Legacy JIG | A game imported from the older player; play-only | `frontend/src/module/legacy`, `legacy.jigzi.org` |

## Where this lives in the code

- [`shared/rust/src/domain/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/shared/rust/src/domain) (one file per subject: asset, jig, module, playlist, course, resource, circle, user, billing, session)

*Checked against the code on 2026-12-25.*
