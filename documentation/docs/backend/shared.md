# Shared code

The `shared` crate (`shared/rust`) holds everything the frontend and backend must agree on: the API endpoints and their request and response types, the domain types (JIGs, modules, users, ...), and the configuration for each `RemoteTarget` (`shared/rust/src/config.rs`). Its `backend` and `wasm` features add the server-only (sqlx, actix) and browser-only parts.

## Adding or changing an endpoint

1. Define the path with `make_path_parts!` next to the types, in `shared/rust/src/domain/<area>.rs`, e.g. `make_path_parts!(ImageUploadPath => "/v1/image/{}/raw" => ImageId);`
2. Define the endpoint in `shared/rust/src/api/endpoints/<area>.rs`: a struct that implements `ApiEndpoint`, with its `Path`, `Req`, `Res`, `Err` and `METHOD`.
3. Backend: register it in `backend/api/src/http/endpoints/<area>.rs` with `<endpoint as ApiEndpoint>::Path::PATH` and its method.
4. Frontend: call it through the `ApiEndpointExt` methods (`api_with_auth`, `api_no_auth`, ...; `frontend/apps/crates/utils/src/fetch.rs`).

Since both sides use the same types, a mismatch is a compile error. Changes to `shared` trigger both the frontend and backend workflows.
