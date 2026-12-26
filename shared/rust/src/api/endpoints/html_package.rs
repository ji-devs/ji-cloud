//! Routes for Custom Activities: uploading a folder of web files, its check, and the admin side.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::html_package::{
        AdminHtmlPackageListPath, AdminHtmlPackageListQuery, AdminHtmlPackageListResponse,
        AdminHtmlPackagePromptPath, AdminHtmlPackageRecheckPath, AdminHtmlPackageUpdatePath,
        AdminHtmlPackageUpdateRequest, HtmlPackageCheckPath, HtmlPackageCreatePath,
        HtmlPackageCreateRequest, HtmlPackageCreateResponse, HtmlPackageGetPath,
        HtmlPackagePromptResponse, HtmlPackagePromptUpdateRequest, HtmlPackageResponse,
    },
    error::EmptyError,
};

/// Start an upload: gives an address for each file.
///
/// # Authorization
/// Any signed-in user.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if the folder breaks a rule that its list of
///   files shows, with a message for the person.
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS) after 30 uploads by the user in a
///   day. Admins have no limit.
/// * [`NotImplemented`](http::StatusCode::NOT_IMPLEMENTED) if packages are not configured.
pub struct Create;
impl ApiEndpoint for Create {
    type Path = HtmlPackageCreatePath;
    type Req = HtmlPackageCreateRequest;
    type Res = HtmlPackageCreateResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Get a package, for polling while it is checked.
///
/// # Authorization
/// Who uploaded it, or an admin. For anyone else it doesn't exist.
pub struct Get;
impl ApiEndpoint for Get {
    type Path = HtmlPackageGetPath;
    type Req = ();
    type Res = HtmlPackageResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Have a package checked, once its files are uploaded or after a check that couldn't be finished.
/// A package that is already being checked, or that has its answer, stays as it is.
///
/// # Authorization
/// Who uploaded it, or an admin.
pub struct Check;
impl ApiEndpoint for Check {
    type Path = HtmlPackageCheckPath;
    type Req = ();
    type Res = HtmlPackageResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// List the packages.
///
/// # Authorization
/// Admins only.
pub struct AdminList;
impl ApiEndpoint for AdminList {
    type Path = AdminHtmlPackageListPath;
    type Req = AdminHtmlPackageListQuery;
    type Res = AdminHtmlPackageListResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Switch an approved package off everywhere, or on again.
///
/// # Authorization
/// Admins only.
///
/// # Errors
/// * [`Conflict`](http::StatusCode::CONFLICT) if the package never passed its check.
pub struct AdminUpdate;
impl ApiEndpoint for AdminUpdate {
    type Path = AdminHtmlPackageUpdatePath;
    type Req = AdminHtmlPackageUpdateRequest;
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Patch;
}

/// Check a rejected package again, such as after a change of the Safety Prompt.
///
/// # Authorization
/// Admins only.
///
/// # Errors
/// * [`Conflict`](http::StatusCode::CONFLICT) if the package wasn't rejected, or its files are gone.
pub struct AdminRecheck;
impl ApiEndpoint for AdminRecheck {
    type Path = AdminHtmlPackageRecheckPath;
    type Req = ();
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Get the Safety Prompt and its history.
///
/// # Authorization
/// Admins only.
pub struct GetPrompt;
impl ApiEndpoint for GetPrompt {
    type Path = AdminHtmlPackagePromptPath;
    type Req = ();
    type Res = HtmlPackagePromptResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Change the Safety Prompt, for every check from now on.
///
/// # Authorization
/// Admins only.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if it is empty or too long.
pub struct UpdatePrompt;
impl ApiEndpoint for UpdatePrompt {
    type Path = AdminHtmlPackagePromptPath;
    type Req = HtmlPackagePromptUpdateRequest;
    type Res = HtmlPackagePromptResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Put;
}
