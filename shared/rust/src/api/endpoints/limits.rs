use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::limits::{
        AdminLimitsPath, AdminLimitsResponse, LimitsPath, LimitsResponse, UpdateLimitsRequest,
    },
    error::EmptyError,
};

/// The limits that everybody may know, as admins have set them. Needs no sign-in.
pub struct Get;
impl ApiEndpoint for Get {
    type Path = LimitsPath;
    type Req = ();
    type Res = LimitsResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Every limit, and what it can be. Admins only.
pub struct AdminGet;
impl ApiEndpoint for AdminGet {
    type Path = AdminLimitsPath;
    type Req = ();
    type Res = AdminLimitsResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Change some limits, at once and for everybody. Admins only.
///
/// # Errors
///
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if a value is too low or too high for its limit.
///   Nothing is saved then.
pub struct AdminUpdate;
impl ApiEndpoint for AdminUpdate {
    type Path = AdminLimitsPath;
    type Req = UpdateLimitsRequest;
    type Res = AdminLimitsResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Patch;
}
