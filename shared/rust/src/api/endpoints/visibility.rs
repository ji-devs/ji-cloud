use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::visibility::{
        AdminVisibilityPath, AdminVisibilityResponse, HiddenItems, UpdateVisibilityRequest,
        VisibilityPath,
    },
    error::EmptyError,
};

/// What is hidden from the person who asks, signed in or not.
pub struct GetHidden;
impl ApiEndpoint for GetHidden {
    type Path = VisibilityPath;
    type Req = ();
    type Res = HiddenItems;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Everything that can be hidden. Admins only.
pub struct AdminGet;
impl ApiEndpoint for AdminGet {
    type Path = AdminVisibilityPath;
    type Req = ();
    type Res = AdminVisibilityResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Show or hide one thing. Admins only.
///
/// # Errors
///
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if it can't be hidden, or can't be shown on this
///   server.
pub struct AdminUpdate;
impl ApiEndpoint for AdminUpdate {
    type Path = AdminVisibilityPath;
    type Req = UpdateVisibilityRequest;
    type Res = AdminVisibilityResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Patch;
}
