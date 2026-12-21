//! Routes for "Edit a copy with AI" (admin).
//!
//! Every route needs the `ManageImage` scope (401/403 first), and returns 501 when S3 or the
//! Claude key isn't configured, or neither image service (Gemini, Recraft) is. Every `{session_id}` route checks that the session
//! belongs to the image in the path and isn't discarded (404 otherwise), except deleting a
//! session, which is idempotent.

use crate::{
    api::{endpoints::ApiEndpoint, Method},
    domain::image::ai_edit::{
        ImageAiMessagePath, ImageAiMessageRequest, ImageAiMessageResponse, ImageAiRunCancelPath,
        ImageAiRunGetPath, ImageAiRunStatusResponse, ImageAiSavePath, ImageAiSaveRequest,
        ImageAiSaveResponse, ImageAiSession, ImageAiSessionCreatePath, ImageAiSessionDeletePath,
        ImageAiSessionGetPath, ImageAiSessionListPath, ImageAiSessionListQuery,
        ImageAiSessionListResponse, ImageAiSetCurrentPath, ImageAiSetCurrentRequest,
        ImageAiVariationDeletePath,
    },
    error::EmptyError,
};

/// List the active sessions and saved AI copies of one image. Also the feature probe: 501 when
/// the feature isn't configured.
pub struct ListSessions;
impl ApiEndpoint for ListSessions {
    type Req = ImageAiSessionListQuery;
    type Res = ImageAiSessionListResponse;
    type Path = ImageAiSessionListPath;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Start a session: copies the source image as the locked "Source" variation.
///
/// # Errors
/// * 400 if the source is a GIF, or its shape can't be edited
/// * 404 if the image doesn't exist
pub struct CreateSession;
impl ApiEndpoint for CreateSession {
    type Req = ();
    type Res = ImageAiSession;
    type Path = ImageAiSessionCreatePath;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Get a session. Marks stale runs as failed first.
pub struct GetSession;
impl ApiEndpoint for GetSession {
    type Req = ();
    type Res = ImageAiSession;
    type Path = ImageAiSessionGetPath;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Send a message: runs one assistant turn inside the request, and returns the run whatever its
/// status (with `error` text when it failed).
///
/// # Errors
/// * 400 for an empty or over-long message, or a mask that isn't a PNG or is over 5 MiB
/// * 409 if a turn is already running
pub struct SendMessage;
impl ApiEndpoint for SendMessage {
    type Req = ImageAiMessageRequest;
    type Res = ImageAiMessageResponse;
    type Path = ImageAiMessagePath;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// A run's status, for polling while a message is pending.
pub struct GetRun;
impl ApiEndpoint for GetRun {
    type Req = ();
    type Res = ImageAiRunStatusResponse;
    type Path = ImageAiRunGetPath;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Ask a running turn to stop. 204.
pub struct CancelRun;
impl ApiEndpoint for CancelRun {
    type Req = ();
    type Res = ();
    type Path = ImageAiRunCancelPath;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Make a variation current. 204.
pub struct SetCurrent;
impl ApiEndpoint for SetCurrent {
    type Req = ImageAiSetCurrentRequest;
    type Res = ();
    type Path = ImageAiSetCurrentPath;
    type Err = EmptyError;
    const METHOD: Method = Method::Patch;
}

/// Remove a variation (not Source: 400). 204.
pub struct DeleteVariation;
impl ApiEndpoint for DeleteVariation {
    type Req = ();
    type Res = ();
    type Path = ImageAiVariationDeletePath;
    type Err = EmptyError;
    const METHOD: Method = Method::Delete;
}

/// Save a variation as a new, unpublished library image.
///
/// # Errors
/// * 400 if the variation is Source, was removed, or the name is empty
pub struct Save;
impl ApiEndpoint for Save {
    type Req = ImageAiSaveRequest;
    type Res = ImageAiSaveResponse;
    type Path = ImageAiSavePath;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Discard a session: its files are deleted, its records kept. Idempotent. 204.
pub struct DeleteSession;
impl ApiEndpoint for DeleteSession {
    type Req = ();
    type Res = ();
    type Path = ImageAiSessionDeletePath;
    type Err = EmptyError;
    const METHOD: Method = Method::Delete;
}
