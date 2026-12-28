---
hide:
  - toc
---

# JIG codes and student play

A teacher turns a [JIG](glossary.md#jig) into a 6-digit code. A student types it in at `/kids`, plays through a signed link, and the results come back to the teacher's classroom page. The student doesn't need to sign in; a short-lived play token ties the results to the session.

Related: [Signed iframe](../how-it-runs/signed-iframe.md) · [Billing and plans](billing-and-plans.md) · [Auth](../how-it-runs/auth.md)

[![JIG codes and student play](../../assets/diagrams/jig-codes-flow.drawio.svg)](../../assets/diagrams/jig-codes-flow.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## Play counting and limits

!!! note "Counting plays"
    POST `/v1/jig/{id}/play` bumps `jig_play_count` for everyone; signed-in users also call `…/user-play`, which records `jig_play` and adds to `user_daily_plays`.

!!! note "Free-plan nudges"
    a number of plays with no account, and a number a day on Free ([Admin → Limits](../../backend/limits.md)), counted in `localStorage` by the player (for a signed-in user, starting from the server's count of today). Student links from a code are exempt (`quota=false` inside the signed URL).

!!! note "Tokens"
    the play token is a 2-week PASETO whose subject is the session id; completing a session needs it, not a login. Creating codes needs a Basic or Pro plan (a frontend check).

## JIGs given to a class

A teacher with a Pro or school plan can also give a JIG to a [KidZone class](../../backend/auth.md). Giving makes a JIG code for it, and the JIG appears on every student's page.

- A signed-in student plays through `POST /v1/kids/given/{id}/play`, which opens the same kind of play session as a code but tied to the student. `class_given_jig_play` records who finished; the teacher sees "3 of 12 played".
- A teacher can give their own published JIGs and anyone's public ones. One that is later unpublished, blocked or deleted disappears from the students' pages, and the played record stays.
- Taking a JIG back deletes its code, the code's results and the played record.

## Where this lives in the code

- [`shared/rust/src/domain/jig/codes.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/jig/codes.rs)
- [`backend/api/src/http/endpoints/jig/codes.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/jig/codes.rs)
- [`backend/api/src/db/jig/codes.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/jig/codes.rs)
- [`backend/api/src/db/class_given.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/class_given.rs) (JIGs given to a class)
- [`backend/api/src/token.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/token.rs) (`create_player_session_instance_token`)
- [`shared/rust/src/config.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/config.rs) (`JIG_PLAYER_SESSION_VALID_DURATION_SECS`)
- [`frontend/src/pages/kids/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/pages/kids/)
- [`frontend/src/pages/classroom/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/pages/classroom/)
- [`frontend/src/ui/share-asset/`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src/ui/share-asset/)
- [`backend/api/src/db/jig.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/jig.rs) (`jig_play`, `jig_user_play`)

*Checked against the code on 2026-12-25.*
