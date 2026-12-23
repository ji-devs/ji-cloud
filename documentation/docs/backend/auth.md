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
    `LOCAL_API_AUTH_OVERRIDE` in `.env` makes the frontend send a saved token instead of the cookie, so you stay signed in to the sandbox API from `localhost`.

## Authorization

Each endpoint declares what it needs through the extractor it takes (`backend/api/src/extractor.rs`): any signed-in user, or a user with a particular `UserScope`, such as `Admin`, `AdminAsset` or `ManageImage` (`shared/rust/src/domain/user.rs`). `Admin` implies every other scope, and admins can sign in as another user (`/v1/admin/session/user/{id}`).

### ClassMate

The `/v1/class…` routes need the `ClassMate` scope (early access, granted by an admin from the users page), and creating a class or adding students also needs the Pro tier. A class that belongs to another teacher is reported as not found.

Students are not users. Their passwords and card codes are encrypted with `CLASS_PASSWORD_KEY` rather than hashed, because teachers reprint cards.

### Students (KidZone)

Students sign in at `/kids` with their class code, name and four-digit password, or with the QR code on their card (`/kids#card=<token>`). Their session is separate from a user's: it can't be used on teacher routes, and a teacher's session can't be used on student routes (`TokenStudent` in `extractor.rs`).

- `POST /v1/kids/session` creates a row in `student_session` and sets an HttpOnly, SameSite=Lax cookie, `X-STUDENT` (`X-STUDENT-SANDBOX` on sandbox). Only a hash of the token is stored.
- A session ends after **1 hour** without a request, and after **8 hours** at most. A new password, removing the student, and archiving or deleting the class end it right away.
- Five wrong passwords for one student mean a one-minute wait (**423**). 100 wrong codes and passwords from one network in 15 minutes mean a wait for that network (**429**).
- The network is the last address in `X-Forwarded-For`, which is the one Google adds. Earlier entries come from the visitor and can be faked. Putting a load balancer or CDN in front of the API changes which entry is right.
- The pages server leaves Google's tags, Hotjar and HubSpot out of `/kids`, because it shows children's names.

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
