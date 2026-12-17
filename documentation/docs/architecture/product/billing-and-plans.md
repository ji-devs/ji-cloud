---
hide:
  - toc
---

# Billing and plans

Three tiers, Free, Basic and Pro, come from an account's Stripe subscription or an admin override. School plans are Pro with a number of teacher seats. Only the [JIG](glossary.md#jig) limit is enforced by the API; every other limit is a frontend check.

Related: [JIG codes and student play](jig-codes.md) · [Draft and live](../how-it-runs/draft-and-live.md) · [Risk map](../operations/risk-map.md) · [Database model](../code/database-model.md)

[![Billing and plans](../../assets/diagrams/billing-subscribe-flow.drawio.svg)](../../assets/diagrams/billing-subscribe-flow.drawio.svg)

*Editable: open the .drawio.svg file in draw.io.*

## What each tier can do

|  | Free | Basic | Pro (and every school plan) |
|---|---|---|---|
| Create JIGs | up to 3 | up to 3 | unlimited |
| Create playlists | no | yes | yes |
| Create resources | no | up to 3 | unlimited |
| Create courses | no | no | yes |
| Create circles and JIG codes | no | yes | yes |
| Play premium content | no | yes | yes |
| Share and print | no | yes | yes |
| Premium images and themes | no | no | yes |
| JIG plays | 5 a day (2 with no account) | unlimited | unlimited |

!!! warning "Where limits are enforced"
    only the JIG limit is checked by the API (create, publish, clone). Everything else in the table is a frontend check in `utils/paywall`; play counts live in `localStorage`.

!!! note "Plans"
    Individual Basic and Pro, monthly or annual; five school sizes (5, 10, 15, 20 or 30 teachers), all Pro tier. Trials: 7 days for individuals, 14 for schools. Prices are constants in `shared/domain/billing.rs`.

!!! note "Data model"
    `user_account` links a user to an account (individual or school); subscription belongs to the account and points at `subscription_plan`. With no plan the tier is Free.

!!! note "Other routes"
    cancel, pause and upgrade a subscription, a Stripe customer-portal link, and an admin `tier_override` that wins over the subscription.

## Where this lives in the code

- [`shared/rust/src/domain/billing.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/billing.rs) (plan types, prices, trial lengths, tiers)
- [`backend/api/src/http/endpoints/billing.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/billing.rs)
- [`backend/api/src/http/endpoints/account.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/http/endpoints/account.rs)
- [`backend/api/src/db/account.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/account.rs) (`get_user_account_summary`, the tier override)
- [`backend/api/src/db/jig.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/backend/api/src/db/jig.rs) (`within_jig_limit`)
- [`shared/rust/src/domain/jig.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/shared/rust/src/domain/jig.rs) (`FREE_BASIC_JIG_LIMIT`)
- [`frontend/apps/crates/utils/src/paywall/checks.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/utils/src/paywall/checks.rs)
- [`frontend/apps/crates/entry/asset/play/src/jig/restrictions.rs`](https://github.com/ji-devs/ji-cloud/blob/sandbox/frontend/apps/crates/entry/asset/play/src/jig/restrictions.rs)

*Checked against the code at commit 3f232e6 (2026-12-17).*
