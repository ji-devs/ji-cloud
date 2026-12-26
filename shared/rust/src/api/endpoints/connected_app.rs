//! Routes with which a person lets an AI app into their account, and takes that back.
//!
//! The routes that the apps themselves use are not here, because OAuth decides what those look
//! like: `backend/api/src/http/endpoints/oauth_server.rs`.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::connected_app::{
        ConnectedAppApprovePath, ConnectedAppApproveResponse, ConnectedAppDeletePath,
        ConnectedAppListPath, ConnectedAppListResponse, ConnectedAppRequest,
        ConnectedAppRequestPath, ConnectedAppRequestResponse,
    },
    error::EmptyError,
};

/// Look at what an app asks for. Changes nothing.
///
/// # Authorization
/// Any signed-in user.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if the request isn't in order, with a message
///   for the person. They can't be sent back to the app then.
pub struct Request;
impl ApiEndpoint for Request {
    type Path = ConnectedAppRequestPath;
    type Req = ConnectedAppRequest;
    type Res = ConnectedAppRequestResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Let the app in.
///
/// # Authorization
/// Any signed-in user, but not an admin who is signed in as someone else.
///
/// # Errors
/// As for [`Request`].
pub struct Approve;
impl ApiEndpoint for Approve {
    type Path = ConnectedAppApprovePath;
    type Req = ConnectedAppRequest;
    type Res = ConnectedAppApproveResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// The apps that have access to the user's account.
pub struct List;
impl ApiEndpoint for List {
    type Path = ConnectedAppListPath;
    type Req = ();
    type Res = ConnectedAppListResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Take an app's access away, at once.
pub struct Delete;
impl ApiEndpoint for Delete {
    type Path = ConnectedAppDeletePath;
    type Req = ();
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Delete;
}
