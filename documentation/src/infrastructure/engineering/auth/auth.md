# Authentication and authorization

## Signing in

Users sign in with email and password, or with Google OAuth:

- **Email/password**: `POST /v1/session` with HTTP Basic credentials. Passwords are hashed with argon2.
- **Google OAuth**: the `/v1/session/oauth/...` endpoints (`backend/api/src/http/endpoints/session/oauth.rs`).

A successful sign-in creates a session row in the database and returns:

- an **auth token**: a PASETO v2 local token (`backend/api/src/token.rs`) holding the session ID and a CSRF value, set as an HttpOnly, SameSite=Lax cookie named `X-AUTH` (`X-AUTH-SANDBOX` on sandbox) for `jigzi.org` / `sandbox.jigzi.org`
- the **CSRF token** in the response body. The frontend keeps it in local storage as `X-CSRF` and sends it as the `X-CSRF` header.

Requests authenticated by the cookie must carry the matching CSRF header. The token can also be sent as `?access_token=<token>` or `Authorization: Bearer <token>`, which skip the CSRF check (`shared/rust/src/domain/session.rs`).

A login session lasts two weeks. Registration, email verification and password reset use one-hour sessions limited by a `SessionMask`.

In local development, `LOCAL_API_AUTH_OVERRIDE` in `.env` makes the frontend send a saved token instead of the cookie, so you stay signed in to the sandbox API from `localhost`.

## Authorization

Endpoints declare what they need through the extractor they take (`backend/api/src/extractor.rs`): any signed-in user, or a user with a given `UserScope` (`Admin`, `AdminAsset`, `ManageImage`, ...; `shared/rust/src/domain/user.rs`). `Admin` implies all other scopes. Admins can also impersonate a user (`/v1/admin/session/user/{id}`).

## Signed asset URLs

Play and share links for JIGs, playlists and courses are signed by the API (`backend/api/src/share_url.rs`). The signature is an HMAC-SHA256 over the path and query (with query parameters sorted), keyed with `TOKEN_SECRET`, and added as the `s=` query parameter (`backend/ji_core/src/url_signature.rs`). Only the path and query are signed, not the host.

When `ENABLE_URL_SIGNATURE_VERIFICATION` is on, the pages server rejects unsigned or wrongly signed play URLs (`backend/pages/src/templates/spa.rs`), except for assets that allow unsigned play, for the asset's owner, and for `Admin`/`AdminAsset` users. Adding `debug=1` to the query forces the check even when verification is off.

## Embedding

The pages server also limits iframes from other sites (`backend/pages/src/templates/spa.rs`): a JIG whose settings don't allow embedding returns 403 when framed by another host, and module pages (`/module/...`) for JIGs can only be framed by the same host.
