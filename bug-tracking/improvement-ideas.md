# Improvement ideas

[Back to the overview](../BUG-TRACKING.md)

Not bugs: things noticed along the way that would make the code or the API better.

- [x] **Query filters:** send `privacy_level`, `badge`, `languages_spoken` and `persona` in the form the server reads (comma-separated). It drops them without a word today. Needs the matching serializer in `shared/rust` (PB-T030-004).
- [x] **Stripe errors:** give the Stripe variants of `AccountError` and `BillingError` one JSON form on both sides, so that people see the real reason (PB-T030-001).
- [x] **Course unit links** are written as `/course/{id}/{unit}` but read as `/course/{id}/unit/{unit}`. Make the two agree.
- [ ] **Messages between the page and the activity frame:** send plain JSON values and read them with one set of rules. Both sides must change together.
- [x] **Form labels:** tie the label of `InputWrapper` to its field, for screen readers and for clicks on the label.
- [ ] **API types:** move the generator out of the test target of `shared/rust` into its own crate with a lockfile.
- [ ] **API client metadata:** write it from the Rust exporter instead of reading the Rust and TypeScript sources as text (`frontend/build-utils/gen-client-meta.mjs`).
- [x] **Local settings:** put the `LOCAL_*` values only into local builds (`INJECTED_ENV_KEYS` in `frontend/vite.config.ts`).
- [x] **Media API:** the handlers of `DELETE /v1/media/url` and `DELETE /v1/media/id` are swapped, and one is unfinished. The frontend uses neither.
- [ ] **Smaller API leftovers:** `resource::Unlike` is registered twice; `DeleteAll` and `Cover` of JIGs and resources have no route; many endpoints turn input they can't read into defaults instead of answering 400. **Note:** The double route and the four definitions without a route are gone. Left: the 400 answers, which need a look at each endpoint, since pages may count on the defaults.
- [x] **Deploy guard:** a manual run of the Frontend workflow deploys to sandbox from any branch.
- [x] **Workflows:** drop the nightly Rust step from the backend deploys, which no longer need it, and fix the old `actionlint` findings that `task check` skips.
- [x] **Database proxy:** move its commands from `build-utils/package.json` into `taskfiles/db.yml`, with a confirmation before the live database.
- [x] **Tests of `shared/rust`:** about 111 unit tests run in no GitHub check. The failing API tests are in #4381.
