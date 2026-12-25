# API contract

The Rust crate `shared/rust` is the single source of truth for what goes over the wire between the frontend and the API. A test of that crate writes the TypeScript side of it: the types, a registry of every endpoint, and golden JSON fixtures taken from real serde output. Nothing in the generated directory is written by hand.
{ .lead }

## What is generated

Everything lands in `frontend/src/contract/generated/`, which is committed so that a review shows every contract change:

| File | Contents |
|---|---|
| `frontend/src/contract/generated/types.ts` | One `export type` per wire type of `shared/rust`: requests, responses, errors, queries, domain types and the saved module payloads (`ModuleData`, `Content`, `Mode`, `Step`, `EditorState`, play and player settings of every module kind, legacy slides). Sorted by name. |
| `frontend/src/contract/generated/endpoints.ts` | `Endpoints`, a type-level map of every `impl ApiEndpoint`, keyed by the module path of the endpoint type (`"jig.codes.instance.Complete"`); `endpoints`, the same facts as an `as const` value; `endpointKeys`, the sorted key list. |
| `frontend/src/contract/generated/fixtures/*.json` | Golden wire fixtures, built from Rust values or from hand-written JSON literals, each checked against real serde output. |
| `frontend/src/contract/generated/fixtures/module-body.json`, `assess-review-per-play.json`, `tracing-path.json`, `tracing-validation.json`, `word-puzzles-domain.json` | Not wire forms: inputs and outputs of the Rust logic that `frontend/src/lib` copies (module bodies, cards, questions per play, the deal, the Tracing stroke paths and item rules, the word rules and stored word layouts), written by `shared/rust/tests/contract/module_body.rs`. The unit tests of the copies reproduce every output. To cover a new kind, add its row in `kinds`. |
| `frontend/src/contract/generated/fixtures/query/*.json` | Query-string goldens: one per GET endpoint whose request is not `()`. |
| `frontend/src/contract/generated/fixtures.ts` | Every fixture inlined as a literal and checked with `satisfies <Type>`. |
| `frontend/src/contract/generated/query-fixtures.ts` | Every query golden's value checked against `Endpoints[key]["req"]`. |

Every generated file starts with a "Generated, do not edit" header (a `"//"` key in the JSON files). The hand-written parts next to it are `frontend/src/contract/tsconfig.json` and the type tests in `frontend/src/contract/type-tests/`.

The generator is the test target `contract` of the shared crate, in `shared/rust/tests/contract/`. The derives sit on the Rust definitions behind the `ts` feature (`#[cfg_attr(feature = "ts", derive(ts_rs::TS))]`), so a normal build of the crate, the backend's included, compiles exactly as before: `ts` is not a default feature and nothing else enables it.

## Commands

```sh
task contract:generate   # rewrite frontend/src/contract/generated from the Rust types
task contract:check      # regenerate, compare with the last commit, compare the backend-only fixtures, typecheck
```

`task contract:generate` is the only way to write the committed directory. It runs the generator into a temporary directory (`CONTRACT_OUT_DIR`) and replaces `frontend/src/contract/generated/` only when the run succeeded. Running the cargo test yourself,

```sh
cargo test --manifest-path shared/rust/Cargo.toml --features backend,ts --test contract
```

runs every check but writes only into a directory under Cargo's target tmp dir (or into `CONTRACT_OUT_DIR` if you set it: that directory is cleared and rewritten); it never touches the committed directory.

`task contract:check` regenerates and compares the result with **the last commit**: it passes only once the regenerated directory is committed (staged is not enough). It also builds the fixtures without ts-rs (`--features backend --test contract_fixtures`) and fails if any fixture differs, which shows the `ts` feature changes no wire form. Then it typechecks, from `frontend/`:

```sh
npx tsc -p src/contract/tsconfig.json
```

The typecheck is strict (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) and covers `generated/`, `type-tests/` and `wire/` in `frontend/src/contract/`. The type tests hold `// @ts-expect-error` lines, so a generator change that loosens a type fails the typecheck.

The generator always uses `backend`, the feature set the API itself is built with. Two runs give byte-identical output: everything is sorted, object keys in the JSON are sorted, and no time or absolute path is written.

## How Rust types map to TypeScript

The TypeScript type of a Rust type describes the JSON serde writes under `backend`, which is also what the backend reads, with the limits listed at the end of this section.

- **No global case rule.** Each type keeps its own serde attributes. Most module-body, billing, code and error types are snake_case (no `rename_all`); most request and response types are camelCase. `JigPlayerSettings` has `dragAssist`, `MemoryPlayerSettings` has `time_limit`.
- **64-bit integers are numbers.** `u64`, `i64`, `usize` and the `Page`, `PageLimit`, `ItemCount` newtypes are `number` (ts-rs is configured with `number` for large integers). Every count the API sends is far below 2^53; the fixtures use values above 2^32. The generator fails if `bigint` appears.
- **Enums with `#[repr]` are names, not numbers.** `ModuleKind` is `"TappingBoard"`, never `5`. The kebab-case `ModuleKind::as_str` form is only used in URLs.
- **`Body` is externally tagged with camelCase keys**: `{ "memoryGame": .. }`, `{ "cardQuiz": .. }`, `{ "tappingBoard": .. }`, `{ "dragDrop": .. }`, `{ "resourceCover": .. }`, `{ "findAnswer": .. }`, `{ "tracing": .. }`, `{ "wordPuzzles": .. }`. The database column stores only the inner `ModuleData`; both forms have fixtures (`body-*`, `stored-*`).
- **Leaf types:** chrono `DateTime` is an RFC 3339 string; `std::time::Duration` is `{ secs, nanos }`; `Uuid`, `Url` and chrono-tz `Tz` are strings; `serde_json::Value` is `unknown`; `rgb::RGBA8` is `{ r, g, b, a }`; `HashSet` is an array; tuples are TypeScript tuples. `HashMap<usize, _>` is an object whose keys are the integers written as strings; its type has a numeric index signature, which accepts exactly those keys.
- **Optional fields** (checked for every exported struct by `optional_fields_match_serde`):
    - a key serde may leave out is `field?: T`. That is a field with `skip_serializing_if` or `skip_serializing`, and every `Option` field of a type marked `#[skip_serializing_none]` (serde_with adds `skip_serializing_if = "Option::is_none"` to each; the legacy slide, activity and sticker types use it). For an `Option<T>` field the `None` case is the absent key, so `null` does not appear; the partial-update types below are the exception, where `null` is a value. The reader accepts the key absent or present; for an `Option` field serde also reads `null` as `None`;
    - an `Option<T>` that is always written is `T | null`;
    - a field with only `#[serde(default)]` stays required: the API always writes it. A client may leave it out on input, but the type does not say so.
- **Partial updates** have three states:

    | Rust | Absent | `null` | Value |
    |---|---|---|---|
    | `UpdateNullable<T>` (`field?: T \| null`) | keep | unset | set |
    | `UpdateNonNullable<T>` (`field?: T`) | keep | rejected | set |
    | `Option<Option<T>>` with `deserialize_optional_field` (`field?: T \| null`) | keep | unset | set |
    | `Option<Option<T>>` without it (`JigCodeUpdateRequest.name`: `T \| null`) | none | none | set |

    These types write their "keep" value as `null`, so every field of them must skip it (`skip_serializing_if = "...::is_keep"`) or spell its TypeScript type itself (`update_fields_are_skipped_on_keep_or_typed`). The one field that does not skip is `UpdateSubscriptionRecord.subscription_plan_id` (a backend-only record, not part of any endpoint): it is typed `PlanId | null` (fixture `update-subscription-record-keep`).
- **Flatten:** a flattened `AssetId` puts `{ "jigId": .. }` (or `playlistId`, `resourceId`, `courseId`) at the parent level; `CreateSessionResponse::Register` flattens `NewSessionResponse` (`csrf`); `UpdateSubscriptionPlansRequest` flattens a map keyed by plan type. A flattened `Option<T>` (in `AdditionalResourceUpdateRequest`, `AssetIdResource`, `CourseUnitUpdateRequest`) is "the keys of `T`, or none of them": ts-rs cannot express that, so those three types get their TypeScript shape from a mirror struct (`ts_via_mirror!` and `FlattenOption` in `shared/rust/src/domain.rs`). `mirrors_match_their_structs` fails when a mirror and its struct differ in field names, order, wire names, types or optionality.
- **Untagged enums** list their variants as a union, in serde's order: `VerifyResetEmailRequest` (the first variant that parses wins, so `{ pasetoToken, forceLogout }` is a Verify), `AccountIfAuthorized` (an `Account` or `null`), `GoogleAddressType` (`"other_value"` strings fall into `Other`), `ApiError<T>` (`T | ConfigError`).
- **Internally tagged:** `MediaGroupKind` is `{ "media_kind": "image" }`.
- **Hand-written serde impls** (each is in `REVIEWED_HAND_IMPLS`; a new one fails `hand_written_serde_impls_are_reviewed`):

    | Type | TypeScript | Notes |
    |---|---|---|
    | `UserOrMe` | `"me" \| string` | `"me"` or a uuid |
    | `Base64<T>` | `string` | writes base64, but **reads the plain string**: its Deserialize does not decode (fixtures `base64`, `base64-reads-plain-string`) |
    | `Card` (cards group) | `{ audio, card_content }` | also reads the legacy bare `CardContent` form `{ "Text": "..." }` (fixture `card-legacy-input`) |
    | `cover::Step` (`CoverStep`) | `"One" \| "Two" \| "Three" \| "Four"` | reads `"Four"` as `Three` (fixture `cover-step-four-input`) |
    | `UpdateNullable<T>`, `UpdateNonNullable<T>` | `null \| T`, `T` | see partial updates |

- **`EmptyError`** is `{ [key in string]?: unknown }`: it reads any object, because serde ignores unknown fields.
- **Error bodies.** Handlers that return a shared enum answer it externally tagged: unit variants are strings (`"Forbidden"`), others objects (`{ "DisabledService": "Algolia" }`). A variant whose only field is `#[serde(skip)]` is written as a plain string: `"InternalServerError"`, and `"Stripe"` for `AccountError`/`BillingError`. `ConfigError` variants are `{ "JsonPayloadError": {} }`. The legacy `error::*` handlers answer `{ "message": ".." }`; with `Err = EmptyError` that body (and a `ConfigError` body too) is read as the endpoint error, never as `ConfigError` (fixtures `api-error-legacy-message`, `api-error-empty-swallows-config`).
- **Known limits** (what the checks above do not cover):
    - the shared crate's lockfile is not tracked (see "Versions");
    - the backend route scan reads only `.route(` calls, on the app or on a `web::resource(..)` (see "What the tests enforce");
    - attributes are read through `cfg_attr` at any depth, with several attributes per list, as rustc expands them; the predicates are joined and any serde attribute under a `cfg_attr` is a finding;
    - a type whose whole definition is produced by a `macro_rules!` macro is seen only as far as the scan reads the macro. For `wrap_uuid!` (`shared/rust/src/domain.rs`) that means: the definition must carry the gated `ts_rs::TS` derive, or every invocation's type fails `every_serde_type_is_exported_or_excluded`; each `wrap_uuid! { .. pub struct X }` invocation is recorded as a serde type `X` that must be exported or excluded; its TypeScript is `string` because the struct is a newtype over `Uuid`. Not checked: the derive list inside the macro definition against `KNOWN_DERIVES`, and the attributes passed into an invocation (doc comments, and the `ts(rename)` of the five duplicated id types), of which only the resulting exported name is checked, against CV-1. A type produced by any other `macro_rules!` macro is not seen at all;
    - the scans read source text: a derive or attribute imported under another name (`use serde_with::SerializeDisplay as Serialize`), or serde code emitted by a procedural macro the scan does not know, is not recognised;
    - an externally tagged union accepts an object with two tags at once (`{ memoryGame: .., matching: .. }`), which serde rejects: TypeScript's excess-property check does not apply across union members;
    - fields with only a comma-separated-string deserializer are typed as the array serde writes (see query strings);
    - `#[serde(default)]`-only fields are required even on input.

### Fields whose form depends on the `backend` feature

The exported types are the backend form. Each field below has a fixture of what the backend writes and a hand-written literal (`*-wasm*`) of what the old Rust frontend wrote (compiled to wasm, without that feature), with a test of how the backend form reads it:

| Field | Backend form | wasm form | Backend reads the wasm form |
|---|---|---|---|
| `ModuleAssist.always_show` (`shared/rust/src/domain/module/body.rs`) | not written, ignored on input | `"always_show": bool` | yes, the field is dropped (`module-assist-backend`, `module-assist-wasm-client`) |
| `AccountError::Stripe` (`shared/rust/src/error/account.rs`) | `"Stripe"` | `{ "Stripe": [] }` | **no**, and the wasm form cannot read `"Stripe"` either (`account-error-stripe`, `account-error-stripe-wasm`) |
| `BillingError::Stripe` (`shared/rust/src/error/billing.rs`) | `"Stripe"` | `{ "Stripe": [] }` | **no**, same as above (`billing-error-stripe`, `billing-error-stripe-wasm`) |
| `ConfigError::{JsonPayloadError, QueryPayloadError, PathError}.source` (`shared/rust/src/error/config.rs`) | `{ "JsonPayloadError": {} }` | the same | yes (`config-error-*`) |

`ModuleAssist.always_show` is never sent to the API: `moduleAssistToModuleAssistUi` (in `frontend/src/contract/adapters.ts`) reads an API value with `always_show: false` and `moduleAssistUiToModuleAssist` strips it from API request bodies. Frame messages keep it (see the typed client section). The generated `ModuleAssist` type never carries it.

### Names

A type keeps its Rust name when that name is unique among the exported types. Endpoint marker structs (`Create`, `Get`, ...) are not exported: they are entries of the registry. A duplicated name gets the shortest PascalCased suffix of its module path that makes it unique, a segment equal to the type name not repeated (convention CV-1). Each rename is one `#[ts(rename = "...")]` on the Rust type and one row of `RENAMES` in `shared/rust/tests/contract/names.rs`; a test recomputes the rule and fails on any duplicate exported name.

For example, `domain::module::body::cover::Content` is `CoverContent`, `domain::module::body::_groups::cards::Card` is `CardsCard`, and `domain::billing::Card` is `BillingCard`. All of them are in `RENAMES`.

## The endpoint registry

Each entry of `Endpoints` has:

| Key | Meaning |
|---|---|
| `method` | `GET`, `POST`, `PUT`, `PATCH` or `DELETE` |
| `path` | the template exactly as actix registers it: `/v1/{asset_type}/module/draft/{module_id}` |
| `pathParts` | the placeholders in order, each with a `format`: `uuid` (hyphenated, as-is), `decimal`, `serde-string` (the value's JSON string, for `AssetType` and the OAuth kinds) or `unimplemented` (`url::Url`, whose Rust `PathPart` panics) |
| `pathParams` | the placeholder names with their TypeScript types; `{ [key: string]: never }` (no key accepted) when there are none |
| `req`, `res`, `err` | the request, response and error types (`null` for `()`) |
| `reqIn` | `query` for GET, `json` (body) otherwise, `none` when the request is `()` |
| `flags` | documented irregularities, each `null` or an object with a `source: "file:line"` |

The registry cannot say that `ai_creator.SourceFile` also needs a query string: its `Req` is `()`, but the handler reads `SourceFileQuery` (`kind`, `name`) from the query next to the raw body (`backend/api/src/http/endpoints/ai_creator.rs`). `RAW_BODY_QUERIES` in `frontend/build-utils/gen-client-meta.mjs` names that type, and the client's upload helper asks for it.

The flags:

| Flag | Endpoints | Meaning |
|---|---|---|
| `rawBody` | `image.Upload`, `image.user.Create`, `image.user.Upload`, `audio.user.Create`, `audio.user.Upload`, `pdf.user.Create`, `pdf.user.Upload`, `animation.Upload`, `ai_creator.SourceFile`, `student.UploadPicture`, `student.UploadRecording` | `Req` is `()` (or a query), the handler reads the body as raw bytes |
| `reqInQuery` | `image.user.Create` | a POST whose `Req` the handler reads from the query string (so `reqIn` is `query`), next to the raw body |
| `noBackendRoute` | `jig.DeleteAll`, `jig.Cover`, `resource.DeleteAll`, `resource.Cover` | no handler registers the route; a call gets the default 404 `{"message":"Route not found"}` |
| `emptySuccessBody` | `user.VerifyEmail` | some success branches answer 204 with no body although `Res` is `Option<NewSessionResponse>` |
| `successBodyDiffers` | `user.VerifyResetEmail` (200 `ResetEmailResponse`, `Res` is `()`), `jig.codes.Create` (201 `JigCodeResponse`, a superset of the declared `JigPlayerSessionCreateResponse`) | a success branch answers a JSON body of another type, named in `bodyType` |
| `textCsv` | `admin.AdminUserExport`, `admin.AdminJigExport`, `admin.AdminPlaylistExport` | the success body has the text/csv content type but is **tab-delimited** (`delimiter: "\t"`), not JSON |

`successBodyDiffers` was checked against every handler that builds its own `HttpResponse` with `.json(..)` (all others return `Json<<X as ApiEndpoint>::Res>`, which the compiler ties to `Res`).

`endpoints` holds the same facts at runtime (everything but the payload types), checked against `Endpoints` with `satisfies`.

A path part of type `JigCode` is written as the plain integer: the derived `PathPart` formats the inner `i32`, not `JigCode`'s zero-padded `ToString`.

## Query strings

A GET request goes in the query string in the form that the Rust crate serde_qs 0.8.5 writes; the backend reads it with actix `web::Query` (serde_urlencoded), which has no bracket syntax and cannot read sequences. Each file in `frontend/src/contract/generated/fixtures/query/` holds the request `value` (as JSON), the `query` serde_qs wrote for it, and `backend`: `decodes` (the backend reads the same value back), `decodes-differently` (with `backendDecoded`, what it actually sees) or `rejects`. The encoder, `frontend/src/contract/query.ts`, reproduces `query` from `value`.

Fields with a CSV serializer are typed `string` (the comma-separated list) and decode fine. Fields that only have a CSV deserializer (`privacy_level` in the browse and search queries of jigs, playlists, resources and courses, and `badge` in `user::UserBrowseQuery`) are typed as the array serde writes; serde_qs writes them as `privacyLevel[0]=public`, and the backend ignores those keys, so the filter is silently dropped. The `languages_spoken` and `persona` lists of `SearchPublicUserQuery` are dropped the same way. These are preserved defects: the goldens record them as `decodes-differently`.

## What the tests enforce

All in `shared/rust/tests/contract/` (`main.rs`, plus unit tests of the scanner in `scan.rs`):

- `corpus.rs`: every case in `frontend/src/contract/corpus/stored/` is served or rejected as it expects; `served.json` holds the exact served bytes; reading and saving it with the Rust types is a fixed point; each client request in `requests.json` (written by `frontend/src/contract/corpus/corpus.test.ts`), saved and read again, gives the same served bytes. Regenerate both outputs with `CONTRACT_CORPUS_UPDATE=1`.
- `registry_matches_shared_source`: the registry is exactly the set of endpoint impls found by scanning `shared/rust/src/api/endpoints` (comments stripped, inline `pub mod` blocks resolved, any trait path ending in `ApiEndpoint`, generic impls included), and each entry's compiled `METHOD` and `Path` type equal what that impl declares in source. The key of an entry is computed from its endpoint type (`std::any::type_name`), so a key cannot point at another endpoint.
- `registry_matches_backend_routes`: the `.route(` registrations in `backend/api/src/http/endpoints` (read only) name exactly the registry minus the `noBackendRoute` endpoints; only `resource.Unlike` is registered twice; the literal routes are the stripe webhook and the 4 scheduler routes; no two routed endpoints share a method and path. It reads two forms: `.route(<X as ApiEndpoint>::Path::PATH, X::METHOD..)`, and `.service(web::resource(<P as ApiEndpoint>::Path::PATH)..route(X::METHOD..))`, where one resource serves several endpoints (`P` and every `X` must have the same path). Any other `.route(` call and any `scope(..)` (it would prefix the paths inside it) make the test fail with "unexpected route form". It also fails when a path served by a `web::resource` is registered anywhere outside that one resource, because the resource would answer 405. A comparison by path ignores placeholder names. But a route added with an actix attribute macro (`#[get(..)]`) or with `.service(..)` and no `.route(` inside is not seen at all.
- `registry_entries_are_consistent`, `path_part_formats_match_rust`: placeholders match the path part types, path formats match `PathPart`, `bodyType` names an exported type.
- `every_serde_type_is_exported_or_excluded`: every type in `shared/rust/src` with a serde derive or a hand-written serde impl implements `TS` and is listed in `shared/rust/tests/contract/types.rs`, or is in `EXCLUDED` (`names.rs`) with a reason.
- `every_reachable_type_is_exported`: every type reachable from an endpoint's Req/Res/Err or from a saved module payload root is exported.
- `unsupported_serde_attributes_are_reviewed`: ts-rs 12 parses a different set of serde keys on a struct, an enum, a variant and a field (`scan::ts_rs_parsed`, copied from its parser); it skips other keys and silently drops a whole `serde(..)` attribute written in list form (`rename(serialize = ..)`). The crate builds ts-rs with `no-serde-warnings`, and this test is stricter than the warnings: every key ts-rs does not parse at its position, every list form, every serde attribute under `cfg_attr`, every `#[cfg]` on a field or variant and every attribute macro (matched on the last segment of its path, so `#[serde_with::skip_serializing_none]` counts as `#[skip_serializing_none]`) and every derive other than the explicit list `scan::KNOWN_DERIVES` (serde's own, ts-rs's `TS`, and derives from core, strum_macros, thiserror, derive_setters, sqlx and the crate's own macros that do not touch the JSON; so serde_with's `SerializeDisplay`/`DeserializeFromStr` and serde_repr's `Serialize_repr`/`Deserialize_repr` are findings) on an exported type, mirrored types included, must be in `REVIEWED_SERDE_ATTRIBUTES` with the reason the generated type is still right and the fixtures that prove it. Every `serialize_with`/`with` field must carry `#[ts(type)]` or `#[ts(as)]`.
- `hand_written_serde_impls_are_reviewed`: every exported type with a hand-written `impl Serialize`/`impl Deserialize` (named by the last segment of the self type, so `impl Serialize for crate::a::B<T>` is `B`) is in `REVIEWED_HAND_IMPLS`. `macro_generated_serde_impls_are_reviewed`: a serde impl inside a `macro_rules!` body has no type name to tie to an export, so it is reported as "macro-generated serde impl at file:line" and must be in `REVIEWED_MACRO_IMPLS`. An endpoint impl inside a `macro_rules!` body is reported as "macro-generated endpoint at file:line" by `registry_matches_shared_source`.
- `ts_overrides_are_justified_or_reviewed`: a `ts(..)` argument decides the TypeScript on its own, so every one on an exported type or a mirror is either mechanically checked (`optional`/`optional = nullable` on a field, checked by `optional_fields_match_serde`; a container `rename` equal to its CV-1 name in `RENAMES`; exactly `type = "string"` on a field whose reviewed serde row says the field is written as that comma-separated string (`CSV_STRING`, `LIST_STRING`), so changing that override alone fails; `flatten`/`optional`/`rename_all` on a mirror, checked by `mirrors_match_their_structs`) or a row of `REVIEWED_TS_ARGS` with the reason and a fixture of real serde output that must contain the overridden field or variant. `optional = false` is read as "not optional".
- So a new serde attribute ts-rs does not model, a new `ts(..)` override, a new attribute macro, a new derive outside the known list and a new hand-written or macro-generated serde impl each fail until a row in the matching reviewed table explains it.
- `optional_fields_match_serde`, `update_fields_are_skipped_on_keep_or_typed`, `mirrors_match_their_structs`: see "How Rust types map to TypeScript".
- `omittable_keys_have_fixtures`: every exported type with a key serde may leave out has an omission pair in `shared/rust/tests/contract/omissions.rs` (fixtures `omit-*-absent` and `omit-*-present`, hand-written literals checked against serde), and each such key is really absent in the one and present in the other; or the type is in `REVIEWED_OMISSION_EXCEPTIONS`.
- `reviewed_tables_cite_existing_fixtures`: a review row can only name a fixture that exists.
- `stored_bodies.rs`: bodies saved in an older form are still read, and served in today's form.
- `cv1_renames_follow_the_rule`, plus the duplicate-name check in every run.
- `every_get_query_has_a_golden`: each GET endpoint with a request has a query golden for that exact type.
- `output_is_deterministic_and_clean`: two renders are identical; no absolute path; no untyped escape hatch or `bigint` in the TypeScript; every file has the header.
- In `fixtures.rs`, `omissions.rs` and `queries.rs` every fixture round-trips (serialize, deserialize, serialize gives the same JSON) or, where serde reads another form than it writes, is pinned to its literal; every quirk is also compared with a hand-written JSON literal.

## How to

**Add a wire type.** Put `#[cfg_attr(feature = "ts", derive(ts_rs::TS))]` under its serde derive. Give each field serde may leave out a `#[cfg_attr(feature = "ts", ts(optional))]` when it is an `Option` (and `ts(optional = nullable)` when it is not and has no `default`). Add the type to `shared/rust/tests/contract/types.rs`. If it has omittable keys, add an omission pair to `omissions.rs`. Run the cargo test: the failures say what is missing (a rename if the name is taken, a `#[ts(type = "...")]` for a foreign type, a review row for a serde attribute ts-rs ignores). Then run `task contract:generate` and commit.

**Add an endpoint.** All of these are needed:

1. the `impl ApiEndpoint` in `shared/rust/src/api/endpoints`;
2. its `ep!(module::Type, [0, 1, ..])` line in `shared/rust/tests/contract/endpoints.rs`, with one index per path part and any flag with its source line;
3. a backend `.route(` registration (on the app or on a `web::resource(..)`) in `backend/api/src/http/endpoints`, or the `noBackendRoute` flag;
4. for a GET with a request, a query golden in `shared/rust/tests/contract/queries.rs`;
5. `task contract:generate`, then commit the generated directory.

No count needs updating: the tests compare sets.

**Add a fixture.** Build the value in Rust in `shared/rust/tests/contract/fixtures.rs` with `wire` (round trip), `wire_expect` (round trip and a hand-written JSON literal: use it for anything quirky), `emit_only` (serialize-only types), `input` (a form accepted only on input, with what the backend reads it as) or `input_rejected`. Keep HashMaps and HashSets to one entry.

**Fix a failing check.**

- `contract:check: ... differs from its commit after regeneration`: the Rust types changed and the generated files were not committed. Run `task contract:generate` and `task frontend:client-meta`, and commit what they write.
- `contract: ts-rs ignored a serde attribute`: the TypeScript would not match the JSON of that type. Give the field its type by hand with `#[ts(type = "...")]`, and add the review row the test asks for.

### Saved modules: the corpus

`frontend/src/contract/corpus/stored/` holds samples of module bodies as they are in the database. `served.json` is what the API makes of each one, and `requests.json` is what the frontend sends back when it saves that. After you add a sample or change a body, rewrite both, look at the difference, and commit it:

```sh
(cd shared/rust && CONTRACT_CORPUS_UPDATE=1 cargo test --features backend,ts --test contract corpus)
(cd frontend && CONTRACT_CORPUS_UPDATE=1 npx vitest run src/contract/corpus)
(cd shared/rust && cargo test --features backend,ts --test contract corpus)
```

The first command writes `served.json`. It can still fail because `requests.json` is not up to date; the second writes that, and the third must pass.

## The typed client

`frontend/src/contract/client.ts` sends every first-party request from the registry: `createClient(env)` returns one function per way of sending a request (`withAuth`, `withAuthStatus`, `withAuthAbortable`, `noAuth`, `withToken`, `noAuthWithCredentials`, `withBasicToken`, their `Status` variants and `uploadFileWithAuthAbortable`), each typed by the endpoint key: path parts, request, result and error all come from `Endpoints`. Leaving the request out is Rust's `None` (no body, no query); `null` for a `()` request is `Some(())`. `frontend/src/lib/api.ts` binds it to the build's API origin, the `X-CSRF` token in localStorage and the `/user/no-auth` redirect.

How it sends a request: credentials included for every helper except `noAuth`, which sends the student's pass in `x-jig-pass` when a JIG was opened with one; the `X-CSRF` header (empty when no token is stored), or a bearer token when `LOCAL_API_AUTH_OVERRIDE` is set; `Content-Type: application/json` only with a body; GET requests in the query string, encoded byte for byte as serde_qs did (`frontend/src/contract/query.ts`, tested against every query golden); 401 and 403 redirect and the caller never resumes, except in the `Status` helpers; a network failure is `Connection` with status 0, except in `noAuth` and `withBasicToken`, which crash; error bodies decode as `ApiError<E>` exactly as serde's untagged enum did, so a `{"message"}` body is swallowed by `EmptyError` and is `Parse` for the other error types.

**Success bodies are trusted, not validated.** A success body is parsed as JSON and handed on as the endpoint's `Res` type; the client does not check its shape. The types come from the backend's own Rust definitions, so only the bodies that the registry flags (`()` results, the empty 204 of `user.VerifyEmail`) need handling, and the client does that. Two things that reading with serde would do and a trusted body does not, and what covers them:

- serde dropped fields the Rust type does not have (`jig.codes.Create` answers a superset of its `Res`). The extra fields stay on the value, so they must never reach a request: build a request from the fields it needs, not by spreading an answer.
- serde filled defaults and accepted aliases. The rules below say when that matters; `task frontend:check` applies them on every run.

**What serde did that TypeScript does not, field by field.** `gen-client-meta --check` reads the Rust definition of every `Err` type and every type reachable from a `Res`, including serde attributes inside `cfg_attr`, and applies five rules (`task frontend:check` prints how many fields fall under each):

- **R1, default only**: `serde(default)` on a non-Option field without any skip attribute. The backend writes the field on every response, so types.ts shows it required and the client reads it as required.
- **R2, may be omitted**: a non-Option field with `serde(default)` and `skip_serializing_if`. The backend leaves the key out when the value is its default; types.ts shows it optional (`?`). A reader treats a missing key as the serde default of the field: `[]` for a list (the six `UserProfile` lists, `Category.children`, `DragDropContent.item_targets`, `CardsBaseContent.question_ids`, `JigPlaySession.deal`), `false` for `CreateSessionResponse` `Register.needs_email_verification`. Optional non-null list fields therefore mean "empty". The check passes only a bare `default` on a list, map, set, `String`, `bool` or number, with the predicate that matches it (`is_empty`, `std::ops::Not::not`); anything else needs a decision in review. An R2 field that is also reachable from a request is left out of the request when it holds its default (`omitWireDefaults`, with `dragDropContentToWire`, `cardsBaseContentToWire` and `jigPlaySessionToWire`, in `frontend/src/contract/adapters.ts`; today `DragDropContent.item_targets`, `CardsBaseContent.question_ids` and `JigPlaySession.deal`); frame messages carrying such a type follow the same rule.
- **R3, never serialized**: `serde(skip)`, plain or under `cfg_attr(feature = "backend", ...)`. It must be absent from types.ts and listed in `frontend/build-utils/client-meta-allowlist.json`: only `ModuleAssist.always_show`.
- **R4, alias** (fields and variants): a serializer never writes an alias, so the client never sees one and never accepts one. Module bodies are safe too: the backend reads a stored body into the typed `ModuleBody` (`transform_response_kind`) and serializes that, so an old row's aliased spelling (`sprite`, `rect`, `youtube`, ...) is served as the canonical name and its missing defaulted fields are served filled (`shared/rust/tests/contract/stored_bodies.rs`).
- **R5, passthrough JSON**: a `serde_json::Value` or `RawValue` field could carry any old spelling, so it fails unless allowlisted, and the entry holds only while types.ts types it `unknown`. Allowlisted: `location` on `UserProfile`, `School` and `AdminSchool` (opaque location JSON; the page that reads it narrows `unknown`).

Any other serde attribute on a field or variant in that scope fails the check, and so does a stale allowlist entry. The allowlist holds only R3 and R5 entries, each with `type`, `field`, `rule`, `rust` (a path, no line number), `reason` and `handledBy` (an existing file); a reviewer must agree to a new entry.

Facts the runtime registry does not carry are derived into `frontend/src/contract/client-meta.ts` by `task frontend:client-meta`: whether a result is `()`, the field order of each query type, the shapes serde accepts for each error type, and the R2 fields with their defaults. `task frontend:check` fails when that file is stale, when a query type has an `f32` field (Rust prints the shortest f32 digits, which JavaScript cannot reproduce), and on the attribute guard above.

**`always_show`.** `ModuleAssist.always_show` is stripped from API request bodies only (`moduleAssistUiToModuleAssist`). Frame messages carry it as a boolean on every `ModuleAssist`, and a receiver reads a missing key as `false`: find-answer play sets it and the JIG player reads it. The frozen message fixtures pin that form.

Every `catch` in the client starts with `rethrowIfCrash`, so a crash (`PanicError`, `UnwrapJiError`, both in `frontend/src/contract/crash.ts`) is never turned into an error result.

Module `Body` values are built with one constructor per kind (`memoryBody`, `coverBody`, ...) and read with `bodyToBodyByKind`, which refuses anything but exactly one variant key (the TypeScript union alone would accept two). `frontend/src/contract/index.ts` is the only import surface of all of this.

## Frontend-owned wire shapes

Some wire and stored shapes never lived in `shared/rust`: the frame messages between windows, the audio mixer messages, the WysiwygValue JSON inside design text stickers, the URL forms of the routes, and the values kept in localStorage, sessionStorage and the URL hash. Their types are written by hand in `frontend/src/contract/wire/`, the only hand-written schema of the contract, and exported through `frontend/src/contract/index.ts`. None of their names repeats a generated name.

| File | Shapes |
|---|---|
| `frontend/src/contract/wire/iframe.ts` | the `{ data }` envelope (`IframeAction`, `IframeInit`, `EmptyMessage`), `ModuleToJigPlayerMessage`, `JigToModulePlayerMessage`, `ModuleToJigEditorMessage`, `ModuleToAssetEditorMessage`, `AssetPlayerToPlayerPopup`, `KeyEvent`, the `{ kind: "scrollHeight", height }` message the home and help-centre iframes receive, and the `ar_deal` and `ar_seed` parameters of a module iframe's URL (`AssessReviewDeal`) |
| `frontend/src/contract/wire/audio-mixer.ts` | `AudioMessageToTop`, `AudioMessageFromTop` |
| `frontend/src/contract/wire/gif-worker.ts` | the Legacy player's GIF worker messages (`load`, `init`; `frame_req` and `frame_resp` carry an ImageData and have types only) |
| `frontend/src/contract/wire/wysiwyg.ts` | `WysiwygValue` and its readers; `wysiwygRendererText` takes the stored string (`Text.value` as saved) and returns the output renderer's text for it |
| `frontend/src/contract/wire/routes.ts` | the `Route` value and the rows of its `to_string` / `from_url` table |
| `frontend/src/contract/wire/storage.ts` | `X-CSRF`, `PLAYED_WITHOUT_LOGIN_COUNT`, `PLAYED_TODAY_FREE`, `COPY_MODULE`, `onboarding`, `beta-tooltip`, `tooltip-<id>`, `unauthenticated-token`, `ai-creator-job-<id>` (sessionStorage) and `#players_name=`; the frontend writes no cookie |
| `frontend/src/contract/wire/themes.ts`, `frontend/src/contract/wire/fonts.ts` | the readers of `frontend/config/themes.json` and `fonts.json` |
| `frontend/src/contract/wire/wasm-form.ts` | `WasmForm<T>`: a generated type as serde-wasm-bindgen writes it (`None` is a present `undefined`, or an absent key for a field serde skips, a HashMap is a `Map`, `ModuleAssist` gains `always_show`) |

**Fixtures.** The goldens are in `frontend/src/contract/wire/fixtures/`: JSON files recorded from the old Rust frontend, and beside each a typed TypeScript mirror that `tsc` checks against the hand-written types. Message goldens store the value `postMessage` delivered, in a lossless JSON form for `undefined`, `Map`, `Set` and `bigint` (`frontend/src/contract/wire/wire-value.ts`). `receivers.json` records what each receiver accepted; `routes.json` holds every variant of the route enums, the URL it printed, what `from_url` made of that URL again (seven forms do not round-trip) and URLs that crash, naming the crash helper; `storage.json` holds each writer's output and each reader's result or crash; `assess-review-url.json` holds the module iframe URL the JIG player builds with `ar_deal` and `ar_seed`, and the deal the module reads from such a URL; `wysiwyg.json` holds what the shipped text editor wrote after each control the editor sends, and what the renderer and the classroom text extraction read from it.

**Tests.** `task contract:wire` runs the `*.test.ts` files beside the code with `node --test` (Node 22.18 or later, no dependencies); `task contract:check` runs it after the typecheck, and vitest picks the same files up. Each shape is tested both ways: the TypeScript value encodes to the golden bytes, and the golden decodes to the same value.

**They are frozen.** The program that recorded them went with the old frontend, so they can't be made again. Never edit one by hand and never add to one. They pin what is stored in people's browsers and what the windows send each other. A new message or key gets a test of its own instead.

A field with `skip_serializing_if = "Option::is_none"` (`question_id`) is an absent key when `None`, unlike every other `Option` field of a message (`skippedOptionField`).

**Tolerant receivers.** Each message has a `Schema` whose `encode` writes the exact bytes of the former sender and whose `decode` accepts exactly what the former receiver accepted (`frontend/src/contract/wire/serde-wasm-bindgen.ts`). There were two receiver versions: serde-wasm-bindgen 0.6.5 (asset player, audio mixer, GIF worker) and 0.3.1 (every other iframe receiver, through `try_serde_data`). They differ: 0.6.5 applies `#[serde(default)]` to an absent key but reads a key present with `undefined` as `undefined`; 0.3.1 reads every absent key as `undefined` and never applies the default. Both take a unit variant as `"Name"` or `{ Name: null }` and ignore unknown keys and extra tuple elements. Both read a tuple, a sequence or a map from any iterable first (an Array, a Set or a Map); a `HashMap<usize, _>` takes each element as a pair (`element[0]` the number key, `element[1]` the value), so `[[7, v]]`, a Set of such pairs and a `Map` all read, and only a non-iterable object falls back to its own keys, which are strings and fail unless there are none. The editor-preview raw module data is recorded but not decoded here: that needs a runtime schema of every `ModuleData` (debt D-016), and the adapter from a module body's API JSON to `WasmForm` is debt D-017.

**Odd behavior kept on purpose.** Some of these shapes carry known bugs of the old frontend: `routeFromUrl` crashes on a malformed id instead of answering `NotFound`, for example, and `IframeInit<EmptyMessage>` matches any message whose data is an object. The code marks each with `Legacy behavior:` and a `PB-...` number ([Conventions](conventions.md#comments)).

## Versions

The shared crate's lockfile is not tracked, so the contract is generated with whatever compatible versions of serde, serde_json, chrono and the other dependencies resolve at the time, not necessarily the ones `backend/api/Cargo.lock` runs. Only ts-rs (`=12.0.1`, so the generated output cannot change without a change in this repo) and the dev-dependency serde_qs (`=0.8.5`, the version that the query form comes from) are pinned exactly in `shared/rust/Cargo.toml`. A dependency release can therefore change fixture bytes and fail `task contract:check` without any change in the repo.

*Checked against the code on 2026-12-25.*
