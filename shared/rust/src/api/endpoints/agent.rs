//! Routes for AI apps, through the MCP server.
//!
//! # Authorization
//! All of these take only the short-lived token that `/v1/oauth/exchange` gives, which opens no
//! other route. They reach only what the person made themself, also when that person is an admin.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::{
        agent::{
            AgentAudio, AgentAudioUploadPath, AgentAudioUploadQuery, AgentAudioUploadResponse,
            AgentHtmlPackageCheckPath, AgentHtmlPackageCreatePath, AgentHtmlPackageCreateRequest,
            AgentHtmlPackageCreateResponse, AgentHtmlPackageGetPath, AgentHtmlPackageTextFile,
            AgentHtmlPackageTextPath, AgentHtmlPackageTextRequest, AgentImage,
            AgentImageGeneratePath, AgentImageGenerateRequest, AgentImageSearchPath,
            AgentImageSearchQuery, AgentImageSearchResponse, AgentImageUploadPath,
            AgentImageUploadQuery, AgentImageUploadRequest, AgentImageUploadResponse, AgentJig,
            AgentJigListPath, AgentJigListQuery, AgentJigListResponse, AgentJigPath,
            AgentJigUpdateRequest, AgentModuleCreatePath, AgentModuleCreateRequest,
            AgentModuleDeleteRequest, AgentModulePath, AgentModuleUpdateRequest,
            AgentOwnImagesPath, AgentOwnImagesQuery, AgentOwnImagesResponse, AgentSourceCheckPath,
            AgentSourceDownloadPath, AgentSourceFilePath, AgentSourceFileQuery, AgentSourcePath,
            AgentSourceResponse, AgentSourceTextPath,
        },
        html_package::{HtmlPackageResponse, HtmlPackageSourceDownloadResponse},
        jig::JigCreateRequest,
    },
    error::{EmptyError, MetadataNotFound},
};

/// The user's own JIGs, last edited first.
pub struct ListJigs;
impl ApiEndpoint for ListJigs {
    type Path = AgentJigListPath;
    type Req = AgentJigListQuery;
    type Res = AgentJigListResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Make a JIG. It has no activities yet, not even a cover.
///
/// # Errors
/// * [`Conflict`](http::StatusCode::CONFLICT) if the user's plan allows no more JIGs.
pub struct CreateJig;
impl ApiEndpoint for CreateJig {
    type Path = AgentJigListPath;
    type Req = JigCreateRequest;
    type Res = AgentJig;
    type Err = MetadataNotFound;
    const METHOD: Method = Method::Post;
}

/// Read the draft of one of the user's JIGs.
///
/// # Errors
/// * [`NotFound`](http::StatusCode::NOT_FOUND) if there is no such JIG or it is someone else's.
pub struct GetJig;
impl ApiEndpoint for GetJig {
    type Path = AgentJigPath;
    type Req = ();
    type Res = AgentJig;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Change the details of a draft.
pub struct UpdateJig;
impl ApiEndpoint for UpdateJig {
    type Path = AgentJigPath;
    type Req = AgentJigUpdateRequest;
    type Res = AgentJig;
    type Err = MetadataNotFound;
    const METHOD: Method = Method::Patch;
}

/// Add an activity to a draft.
///
/// # Errors
/// * [`Conflict`](http::StatusCode::CONFLICT) while the AI Creator builds the JIG.
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if the activity can't be used, with a message.
pub struct CreateModule;
impl ApiEndpoint for CreateModule {
    type Path = AgentModuleCreatePath;
    type Req = AgentModuleCreateRequest;
    type Res = AgentJig;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Change or move an activity of a draft.
///
/// # Errors
/// * [`Conflict`](http::StatusCode::CONFLICT) if its content changed since `version`.
pub struct UpdateModule;
impl ApiEndpoint for UpdateModule {
    type Path = AgentModulePath;
    type Req = AgentModuleUpdateRequest;
    type Res = AgentJig;
    type Err = EmptyError;
    const METHOD: Method = Method::Patch;
}

/// Remove an activity from a draft. Not the cover.
///
/// # Errors
/// As for [`UpdateModule`].
pub struct DeleteModule;
impl ApiEndpoint for DeleteModule {
    type Path = AgentModulePath;
    type Req = AgentModuleDeleteRequest;
    type Res = AgentJig;
    type Err = EmptyError;
    const METHOD: Method = Method::Delete;
}

/// Look for a picture in Jigzi's library.
pub struct SearchImages;
impl ApiEndpoint for SearchImages {
    type Path = AgentImageSearchPath;
    type Req = AgentImageSearchQuery;
    type Res = AgentImageSearchResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// The user's own pictures, newest first: uploaded ones, and those that an AI made.
pub struct ListOwnImages;
impl ApiEndpoint for ListOwnImages {
    type Path = AgentOwnImagesPath;
    type Req = AgentOwnImagesQuery;
    type Res = AgentOwnImagesResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Get an address to upload a picture to.
///
/// # Errors
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS) after
///   [`AppUploadsPerDay`](crate::domain::limits::LimitName::AppUploadsPerDay) new pictures.
pub struct StartImageUpload;
impl ApiEndpoint for StartImageUpload {
    type Path = AgentImageUploadPath;
    type Req = AgentImageUploadRequest;
    type Res = AgentImageUploadResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Upload a picture: the file is the body, and the ticket stands in for a token. The address with the
/// ticket comes from [`StartImageUpload`].
///
/// # Errors
/// * [`Unauthorized`](http::StatusCode::UNAUTHORIZED) once the ticket or the app's access has ended.
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS), like [`StartImageUpload`].
pub struct UploadImage;
impl ApiEndpoint for UploadImage {
    type Path = AgentImageUploadPath;
    type Req = AgentImageUploadQuery;
    type Res = AgentImage;
    type Err = EmptyError;
    const METHOD: Method = Method::Put;
}

/// Have a picture made, and keep it in the user's own library.
///
/// # Errors
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS) after
///   [`AppImagesPerDay`](crate::domain::limits::LimitName::AppImagesPerDay) pictures, or when
///   everybody's pictures together reached what they may cost in a day.
/// * [`UnprocessableEntity`](http::StatusCode::UNPROCESSABLE_ENTITY) if it isn't suitable.
pub struct GenerateImage;
impl ApiEndpoint for GenerateImage {
    type Path = AgentImageGeneratePath;
    type Req = AgentImageGenerateRequest;
    type Res = AgentImage;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Get an address to upload sound files to.
///
/// # Errors
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS) after
///   [`AppSoundsPerDay`](crate::domain::limits::LimitName::AppSoundsPerDay) of them.
pub struct StartAudioUpload;
impl ApiEndpoint for StartAudioUpload {
    type Path = AgentAudioUploadPath;
    type Req = ();
    type Res = AgentAudioUploadResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Upload an MP3 file: the file is the body, and the ticket stands in for a token. The address with
/// the ticket comes from [`StartAudioUpload`].
///
/// # Errors
/// * [`Unauthorized`](http::StatusCode::UNAUTHORIZED) once the ticket or the app's access has ended.
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS), like [`StartAudioUpload`].
/// * [`UnprocessableEntity`](http::StatusCode::UNPROCESSABLE_ENTITY) if it isn't an MP3 file.
pub struct UploadAudio;
impl ApiEndpoint for UploadAudio {
    type Path = AgentAudioUploadPath;
    type Req = AgentAudioUploadQuery;
    type Res = AgentAudio;
    type Err = EmptyError;
    const METHOD: Method = Method::Put;
}

/// Start the upload of a Custom Activity: gives an address for its zip.
pub struct CreateHtmlPackage;
impl ApiEndpoint for CreateHtmlPackage {
    type Path = AgentHtmlPackageCreatePath;
    type Req = AgentHtmlPackageCreateRequest;
    type Res = AgentHtmlPackageCreateResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Save a Custom Activity whose files are all text.
pub struct CreateHtmlPackageFromText;
impl ApiEndpoint for CreateHtmlPackageFromText {
    type Path = AgentHtmlPackageTextPath;
    type Req = AgentHtmlPackageTextRequest;
    type Res = HtmlPackageResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Read where a Custom Activity's check is.
pub struct GetHtmlPackage;
impl ApiEndpoint for GetHtmlPackage {
    type Path = AgentHtmlPackageGetPath;
    type Req = ();
    type Res = HtmlPackageResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Ask for the check of a Custom Activity whose files are uploaded.
pub struct CheckHtmlPackage;
impl ApiEndpoint for CheckHtmlPackage {
    type Path = AgentHtmlPackageCheckPath;
    type Req = ();
    type Res = HtmlPackageResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Read whether a Custom Activity has a source, and what is in it.
pub struct GetSource;
impl ApiEndpoint for GetSource {
    type Path = AgentSourcePath;
    type Req = ();
    type Res = AgentSourceResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Read one text file of the source.
pub struct ReadSourceFile;
impl ApiEndpoint for ReadSourceFile {
    type Path = AgentSourceFilePath;
    type Req = AgentSourceFileQuery;
    type Res = AgentHtmlPackageTextFile;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Get an address for the zip of the source.
pub struct DownloadSource;
impl ApiEndpoint for DownloadSource {
    type Path = AgentSourceDownloadPath;
    type Req = ();
    type Res = HtmlPackageSourceDownloadResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Get an address to upload the zip of a new source to.
pub struct CreateSource;
impl ApiEndpoint for CreateSource {
    type Path = AgentSourcePath;
    type Req = AgentHtmlPackageCreateRequest;
    type Res = AgentHtmlPackageCreateResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Save a new source whose files are all text.
pub struct CreateSourceFromText;
impl ApiEndpoint for CreateSourceFromText {
    type Path = AgentSourceTextPath;
    type Req = AgentHtmlPackageTextRequest;
    type Res = AgentSourceResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Ask for the check of the uploaded source. When it passes, it is the source.
pub struct CheckSource;
impl ApiEndpoint for CheckSource {
    type Path = AgentSourceCheckPath;
    type Req = ();
    type Res = AgentSourceResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}
