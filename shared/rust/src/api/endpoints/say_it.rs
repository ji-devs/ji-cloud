//! Routes for the Say It module: hearing what a student said, and suggesting what to say.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::say_it::{
        ListenPath, ListenResponse, SuggestSayingsPath, SuggestSayingsRequest,
        SuggestSayingsResponse,
    },
    error::EmptyError,
};

/// Hear what a student's recording says. The body is the recording, at most 1 MB; the query is a
/// [`ListenQuery`](crate::domain::say_it::ListenQuery).
///
/// The recording goes to Google's Speech-to-Text and is kept nowhere: neither here nor there.
///
/// # Authorization
/// None: students play without an account.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if there is no recording.
/// * [`PayloadTooLarge`](http::StatusCode::PAYLOAD_TOO_LARGE) if it is larger than 1 MB.
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS) if one network sends too many.
/// * [`NotImplemented`](http::StatusCode::NOT_IMPLEMENTED) if listening is not configured, or Say
///   It is hidden.
/// * [`BadGateway`](http::StatusCode::BAD_GATEWAY) if the speech service failed.
pub struct Listen;
impl ApiEndpoint for Listen {
    type Path = ListenPath;
    type Req = ();
    type Res = ListenResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Suggest words or sentences for students to say.
///
/// # Authorization
/// Any signed-in user.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if the description is empty or longer than 200
///   characters, or `count` is not 1–10.
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS) after 30 calls by the user in an
///   hour.
/// * [`NotImplemented`](http::StatusCode::NOT_IMPLEMENTED) if suggestions are not configured.
/// * [`BadGateway`](http::StatusCode::BAD_GATEWAY) if the suggestion service failed.
pub struct SuggestSayings;
impl ApiEndpoint for SuggestSayings {
    type Path = SuggestSayingsPath;
    type Req = SuggestSayingsRequest;
    type Res = SuggestSayingsResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}
