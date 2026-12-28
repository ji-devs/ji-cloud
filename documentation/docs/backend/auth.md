# Authentication

How users sign in, how requests are authorized, and how play links are protected.
{ .lead }

## Signing in

Users sign in with an email and password, or with Google:

- **Email and password:** `POST /v1/session` with HTTP Basic credentials. Passwords are hashed with argon2.
- **Google:** the `/v1/session/oauth/...` endpoints (`backend/api/src/http/endpoints/session/oauth.rs`).

A successful sign-in creates a session in the database and returns two things:

| | What it is | Where it goes |
|---|---|---|
| **Auth token** | a PASETO v2 local token holding the session ID and a CSRF value | an HttpOnly, SameSite=Lax cookie, `X-AUTH` (`X-AUTH-SANDBOX` on sandbox) |
| **CSRF token** | returned in the response body | stored by the frontend in local storage as `X-CSRF`, and sent back as the `X-CSRF` header |

Requests authenticated by the cookie must carry the matching CSRF header. The token can also be sent as `?access_token=<token>` or `Authorization: Bearer <token>`; those skip the CSRF check.

A login lasts **two weeks**. Registration, email verification and password reset use **one-hour** sessions that can only do that one thing (`SessionMask`).

!!! tip "Staying signed in during local development"
    `LOCAL_API_AUTH_OVERRIDE` in `.env` makes the frontend send a saved token instead of the cookie, so you stay signed in to the sandbox API from `localhost`. Students need no such setting: see [Signing in as a student](../getting-started/dev-commands.md#signing-in-as-a-student).

## Authorization

Each endpoint declares what it needs through the extractor it takes (`backend/api/src/extractor.rs`): any signed-in user, or a user with a particular `UserScope`, such as `Admin`, `AdminAsset` or `ManageImage` (`shared/rust/src/domain/user.rs`). `Admin` implies every other scope, and admins can sign in as another user (`/v1/admin/session/user/{id}`).

### ClassMate

The `/v1/class…` routes need the `ClassMate` scope (early access, granted by an admin from the users page), unless an admin has [shown ClassMate to every teacher](visibility.md), and creating a class or adding students also needs the Pro tier. A class that belongs to another teacher is reported as not found.

Students are not users. Their passwords and card codes are encrypted with `CLASS_PASSWORD_KEY` rather than hashed, because teachers reprint cards.

### Students (KidZone)

Students sign in at `/kids` with their class code, name and four-digit password, or with the QR code on their card (`/kids#card=<token>`). Teachers can also copy that address from the student cards and send it. It works without a password until the student gets a new one. Their session is separate from a user's: it can't be used on teacher routes, and a teacher's session can't be used on student routes (`TokenStudent` in `extractor.rs`).

- `POST /v1/kids/session` creates a row in `student_session` and sets an HttpOnly, SameSite=Lax cookie, `X-STUDENT` (`X-STUDENT-SANDBOX` on sandbox). Only a hash of the token is stored.
- A session ends after a time without a request, and after some hours in any case. A new password, removing the student, and archiving or deleting the class end it right away.
- A few wrong passwords for one student mean a short wait (**423**). Many wrong codes and passwords from one network in 15 minutes mean a wait for that network (**429**). Admins set these numbers, and how long a session lasts, on [Admin → Limits](limits.md).
- The network is the last address in `X-Forwarded-For`, which is the one Google adds. Earlier entries come from the visitor and can be faked. Putting a load balancer or CDN in front of the API changes which entry is right.
- No outside service measures visits to `/kids`, because it shows children's names. The pages server leaves out Google's tags, Hotjar, HubSpot and Stripe, and the apps don't start Mixpanel. The same goes for the player when it plays a student's own JIG. Only fonts and icons come from outside (Google Fonts and Font Awesome).

### JIGs students make

A student's JIG is an ordinary row in `jig`, with the teacher as its author and `jig.gated` set. Ordinary drafts can be opened by anyone who has the id. A gated JIG can't, and its id gives no access to anyone, including its teacher and admins.

- The only routes that work are the student's (`/v1/kids/jigs`), the teacher's (`/v1/class/{}/creations/{}/play`), a family link's (`/v1/family`) and the admin's (`/v1/admin/student-jigs/{}/play`). Each checks who is asking.
- To play one, the route returns a player address that ends in `#pass=<token>`. The player removes the pass from the address and sends it in the `x-jig-pass` header. A pass is encrypted, names one JIG and one viewer, and lasts 8 hours.
- The API looks the viewer up again on **every** request (`db/jig/access.rs`). Editing the JIG or removing the student therefore stops every pass at once, and signing out stops the student's own.
- The teacher and admins can open only what has been submitted. Each admin view is recorded in `student_jig_admin_view`. An admin who is signed in *as* a teacher can't use the class routes at all, because that would get around both.
- When the teacher approves a JIG, it gets a new random `family_token`, which works for a year. `/kids/family#<token>` sends it to `POST /v1/family` in the request body, so it stays out of server logs. The answer has the title, the student's first name and a player address, and must never have more: anyone with the link can read it.
- Approving and giving feedback need the Pro tier (**402** without it); looking, stopping and deleting do not. Approving names the version the teacher played, and is refused (**412**) if the student changed the JIG since. Changing or deleting the JIG, "Stop sharing", and archiving the class clear the token, which also stops passes that were already handed out.
- The JIG has only a draft. It can't be published, copied, given a play code, reported, moved to another author or listed.

A new route or query that reads or changes a JIG by id must refuse gated ones, unless it goes through `access`. Add it to the table in `backend/api/tests/integration/student_jig.rs`, which tries every such route as every kind of visitor.

## Signed play links

The API signs play and share links for JIGs, playlists and courses (`backend/api/src/share_url.rs`):

- The signature is an HMAC-SHA256 of the path and query, with the query parameters sorted, keyed with `TOKEN_SECRET`.
- It's added as the `s=` query parameter (`backend/ji_core/src/url_signature.rs`).
- Only the path and query are signed, not the host.

When `ENABLE_URL_SIGNATURE_VERIFICATION` is on, the pages server rejects unsigned or wrongly signed play links. The exceptions are assets that allow unsigned play, the asset's owner, and `Admin` or `AdminAsset` users. Adding `debug=1` to the query forces the check even when verification is off.

## Embedding

The pages server also limits who can show Jigzi in an iframe (`backend/pages/src/templates/spa.rs`):

- A JIG whose settings don't allow embedding returns **403** when another site frames it.
- A JIG's module pages (`/module/...`) can only be framed by Jigzi itself.
