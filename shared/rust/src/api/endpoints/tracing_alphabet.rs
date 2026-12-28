//! Routes for tracing alphabets: languages added by teachers for the Tracing module.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::{
        tracing_alphabet::{
            TracingAlphabetCreatePath, TracingAlphabetCreateRequest, TracingAlphabetDeletePath,
            TracingAlphabetGetPath, TracingAlphabetHidePath, TracingAlphabetId,
            TracingAlphabetListPath, TracingAlphabetListQuery, TracingAlphabetListResponse,
            TracingAlphabetResponse, TracingAlphabetUnhidePath, TracingAlphabetUpdatePath,
            TracingAlphabetUpdateRequest, TracingGlyphUpdatePath, TracingGlyphUpdateRequest,
        },
        CreateResponse,
    },
    error::EmptyError,
};

/// List visible alphabets.
///
/// # Authorization
/// Any signed-in user. Admins may pass `include_hidden=true`.
pub struct List;
impl ApiEndpoint for List {
    type Path = TracingAlphabetListPath;
    type Req = TracingAlphabetListQuery;
    type Res = TracingAlphabetListResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Get one alphabet with its glyphs.
///
/// # Authorization
/// Any signed-in user. Hidden alphabets are found only by admins.
///
/// # Errors
/// * [`NotFound`](http::StatusCode::NOT_FOUND) if the alphabet doesn't exist, or is hidden and
///   the user is not an admin.
pub struct Get;
impl ApiEndpoint for Get {
    type Path = TracingAlphabetGetPath;
    type Req = ();
    type Res = TracingAlphabetResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Create an alphabet. Its glyphs start with no strokes.
///
/// # Authorization
/// Any signed-in user.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if the request fails validation.
/// * [`Conflict`](http::StatusCode::CONFLICT) if a visible alphabet already has this name.
pub struct Create;
impl ApiEndpoint for Create {
    type Path = TracingAlphabetCreatePath;
    type Req = TracingAlphabetCreateRequest;
    type Res = CreateResponse<TracingAlphabetId>;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Change an alphabet's name, direction or case.
///
/// # Authorization
/// The creator or an admin.
///
/// # Errors
/// * [`Forbidden`](http::StatusCode::FORBIDDEN) for anyone else.
/// * [`Conflict`](http::StatusCode::CONFLICT) if a visible alphabet already has the new name.
pub struct Update;
impl ApiEndpoint for Update {
    type Path = TracingAlphabetUpdatePath;
    type Req = TracingAlphabetUpdateRequest;
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Patch;
}

/// Set one glyph's strokes and lane width.
///
/// # Authorization
/// The creator or an admin.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if the strokes fail validation.
/// * [`Forbidden`](http::StatusCode::FORBIDDEN) for anyone else.
pub struct UpdateGlyph;
impl ApiEndpoint for UpdateGlyph {
    type Path = TracingGlyphUpdatePath;
    type Req = TracingGlyphUpdateRequest;
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Put;
}

/// Delete an alphabet. Saved activities keep their own copy of the strokes.
///
/// # Authorization
/// The creator or an admin.
pub struct Delete;
impl ApiEndpoint for Delete {
    type Path = TracingAlphabetDeletePath;
    type Req = ();
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Delete;
}

/// Hide an alphabet for everyone.
///
/// # Authorization
/// Admins only.
pub struct Hide;
impl ApiEndpoint for Hide {
    type Path = TracingAlphabetHidePath;
    type Req = ();
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Show a hidden alphabet again.
///
/// # Authorization
/// Admins only.
///
/// # Errors
/// * [`Conflict`](http::StatusCode::CONFLICT) if a visible alphabet already has its name.
pub struct Unhide;
impl ApiEndpoint for Unhide {
    type Path = TracingAlphabetUnhidePath;
    type Req = ();
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}
