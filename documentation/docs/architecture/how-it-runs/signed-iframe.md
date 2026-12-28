---
hide:
  - toc
---

# Signed iframe

[JIGs](../product/glossary.md#jig), [playlists](../product/glossary.md#playlist) and [courses](../product/glossary.md#course) play inside an iframe at `/asset/play/…`, and that URL carries player settings (student mode, scoring, quota). The API signs it with HMAC-SHA256 and the pages server refuses an unsigned or altered link, unless the [asset](../product/glossary.md#asset) opts out or the viewer owns it. The check is a deployed setting (`ENABLE_URL_SIGNATURE_VERIFICATION`); local dev has no pages server, so nothing is verified there.

Related: [Auth](auth.md) · [JIG codes and student play](../product/jig-codes.md) · [Local, sandbox and release](../operations/environments.md) · [Risk map](../operations/risk-map.md)

[![Signed iframe](../../assets/diagrams/signed-iframe.drawio.svg)](../../assets/diagrams/signed-iframe.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

!!! note "Draft previews"
    **Draft previews** skip the API: the editor builds the draft URL itself, and the owner passes step 6 through their auth cookie.

!!! note "Embedding guard"
    a JIG framed by another site is refused unless it's marked embeddable; a `/module/…` page of a JIG is refused in any other site's iframe.

!!! note "Inside the iframe"
    **Inside the iframe**, the player talks back to the popup with `postMessage`: `Close` and `CloseButtonShown`.

!!! warning "Not a secret gate"
    the share-url endpoints need no sign-in, so anyone can get a valid signed link to a live asset. The signature only stops hand-edited parameters.

!!! note "Opt-out"
    `requires_signature` sits in `jig / playlist / course_admin_data` and defaults to true; admins can switch it off per asset. [JIG codes](../product/glossary.md#jig-code) use the same signing, with a play token inside the link.

## Where this lives in the code

- [`backend/ji_core/src/url_signature.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/ji_core/src/url_signature.rs) (`sign_url`, `verify_signed_url`)
- [`backend/api/src/share_url.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/share_url.rs)
- [`backend/pages/src/templates/spa.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/templates/spa.rs) (`asset_template`, `can_view_unsigned_play_url`, `is_iframe`, `has_same_host_referrer`)
- [`backend/pages/src/db.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/pages/src/db.rs)
- [`frontend/src/ui/player-popup/player-popup.tsx`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/ui/player-popup/player-popup.tsx)
- [`frontend/src/ui/player-popup/signed-url.ts`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/src/ui/player-popup/signed-url.ts)
- [`backend/api/migrations/20261014090000_add_asset_requires_signature.sql`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/migrations/20261014090000_add_asset_requires_signature.sql)
- [`.github/workflows/backend-pages.yml`](https://github.com/ji-devs/ji-cloud/blob/sandbox/.github/workflows/backend-pages.yml) (watches `backend/ji_core/**`, so URL-signing changes redeploy pages)

*Checked against the code on 2026-12-25.*
