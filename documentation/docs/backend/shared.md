# Shared code and endpoints

The `shared` crate (`shared/rust`) holds everything the frontend and backend must agree on, so a mismatch between them is a compile error.
{ .lead }

It contains:

- the API endpoints, with their request and response types
- the domain types: JIGs, modules, users and so on
- the configuration for each environment (`RemoteTarget` in `shared/rust/src/config.rs`)

Its `backend` and `wasm` features add the server-only (sqlx, actix) and browser-only parts. A change to `shared` triggers both the frontend and the backend workflows.

## Adding or changing an endpoint

1. **Path:** define it with `make_path_parts!`, next to the types in `shared/rust/src/domain/<area>.rs`:

    ```rust
    make_path_parts!(ImageUploadPath => "/v1/image/{}/raw" => ImageId);
    ```

2. **Endpoint:** in `shared/rust/src/api/endpoints/<area>.rs`, add a struct that implements `ApiEndpoint`, with its `Path`, `Req`, `Res`, `Err` and `METHOD`.
3. **Backend:** register it in `backend/api/src/http/endpoints/<area>.rs`, using `<Endpoint as ApiEndpoint>::Path::PATH` and its method.
4. **Frontend:** call it through the `ApiEndpointExt` methods, such as `api_with_auth` and `api_no_auth`, in `frontend/apps/crates/utils/src/fetch.rs`.
