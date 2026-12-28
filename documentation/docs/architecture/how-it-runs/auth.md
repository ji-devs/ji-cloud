---
hide:
  - toc
---

# Auth

Signing in creates a session row and returns an encrypted PASETO token in an HttpOnly cookie, plus a CSRF value the app keeps in `localStorage`. Every API call must present both; the API then checks the session, the user's [scopes](../product/glossary.md#scope) and, for [assets](../product/glossary.md#asset), ownership. Sandbox and release use different cookie names and domains, so their sessions never mix.

Related: [Signed iframe](signed-iframe.md) · [API contract map](../product/api-contract-map.md) · [Local, sandbox and release](../operations/environments.md)

## Signing in

[![Auth: Signing in](../../assets/diagrams/auth-signing-in.drawio.svg)](../../assets/diagrams/auth-signing-in.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## Every authenticated API call

[![Auth: Every authenticated API call](../../assets/diagrams/auth-request-checks.drawio.svg)](../../assets/diagrams/auth-request-checks.drawio.svg)

Any check fails → 401 Unauthorized. A missing scope → 403.

## Other ways in

!!! note "Pages server"
    **Pages server** reads the same cookie so owners and admins can open unsigned play links

!!! note "Students"
    **Students** in KidZone have sessions and a cookie of their own (`TokenStudent`); neither kind of session works on the other's routes. See [Students (KidZone)](../../backend/auth.md#students-kidzone).

!!! note "Scheduler routes"
    **Scheduler routes** accept only Google Cloud Scheduler: a user-agent check plus a Google-signed token verified against Google's JWKs

!!! warning "Bearer path"
    a token sent as `Authorization: Bearer` or `?access_token=` skips the CSRF check. `LOCAL_API_AUTH_OVERRIDE` uses this.

!!! note "Sign out"
    DELETE `/v1/session` removes the session row

!!! note "Sign-up stages"
    email + password (Argon2) → verify email with a one-time token → 1-hour session that can only create the profile → full session

!!! note "Admin impersonation"
    a session can carry `impersonator_id`; it stays valid only while that user holds the Admin scope

!!! note "Blocked users"
    **Blocked users** (`user.blocked`) fail every check. Signing in before the email is verified returns 403.

!!! note "Sandbox extra gate"
    the sandbox pages server also sits behind HTTP Basic auth (user jigzi)

## Where this lives in the code

- [`backend/api/src/token.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/token.rs) (token and cookie creation, `check_login_token`, `SessionMask`)
- [`backend/api/src/extractor.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/extractor.rs) (`TokenUser`, `TokenUserWithScope`, `TokenStudent`, `EmailBasicUser`, the bearer path)
- [`backend/api/src/http/endpoints/session.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/session.rs)
- [`backend/api/src/http/endpoints/session/oauth.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/session/oauth.rs)
- [`backend/api/src/jwk.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/jwk.rs)
- [`backend/api/src/db/jig.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/jig.rs) (`authz`)
- [`shared/rust/src/domain/user.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/user.rs) (`UserScope`)
- [`frontend/src/lib/api.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/lib/api.ts)
- [`frontend/src/contract/client.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/contract/client.ts) (credentials, the CSRF header, `LOCAL_API_AUTH_OVERRIDE`, the redirect to `/user/no-auth`)
- [`frontend/src/lib/storage.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/lib/storage.ts)
- [`backend/api/src/http/endpoints/admin.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/admin.rs) (`impersonate`)
- [`backend/api/src/http/endpoints/scheduler.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/scheduler.rs)
- [`backend/pages/src/server.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/server.rs) (`sandbox_auth`)

*Checked against the code on 2026-12-25.*
