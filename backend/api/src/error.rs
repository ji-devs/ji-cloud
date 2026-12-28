//! Contains error types for api operations. Enums are declared with HTTP status codes
//! indicating the type of error with optional descriptions.
//!
//! Casting and handling of:
//!     * `sqlx::Error` -- database errors generated in database interactions, mostly in `db` module
//!     * `actix_web::Error` -- server errors, used by actix for error logging
//!     * `anyhow::Error` -- general intermediate error representation

use actix_web::HttpResponse;
use serde::{Deserialize, Serialize};
use shared::error::{EmptyError, MetadataNotFound};
use shared::error::{ServiceError, ServiceKindError};

use crate::db::meta::MetaWrapperError;

mod oauth;
pub use oauth::{GoogleOAuth, OAuth};

mod user;
pub use user::{
    Email, NotFound as UserNotFound, Register, Update as UserUpdate, Username, VerifyEmail,
};

use shared::domain::meta::MetaKind;

/// TODO: Remove once all usages have migrated to the new [`ApiError`] struct.
///
/// Represents an error returned by the api.
#[derive(Serialize, Deserialize, Debug)]
pub struct ApiResponseError<T> {
    /// The status code of the error.
    #[serde(skip)]
    pub code: http::StatusCode,

    /// A message describing the error.
    ///
    /// Note: This message is for human readability and is explicitly *not* stable, do not use this message to figure out what error was returned.
    pub message: String,

    /// Any optional additional information.
    #[serde(flatten)]
    pub extra: T,
}
impl<T> std::fmt::Display for ApiResponseError<T> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.message)
    }
}
impl<T: std::fmt::Debug> std::error::Error for ApiResponseError<T> {}

impl<T: Serialize> From<ApiResponseError<T>> for actix_web::Error {
    fn from(e: ApiResponseError<T>) -> Self {
        let resp = HttpResponse::build(e.code).json(e);
        actix_web::error::InternalError::from_response("", resp).into()
    }
}

impl<T: Default> ApiResponseError<T> {
    /// Creates a new error based off the provided status code
    #[must_use]
    pub fn new(code: http::StatusCode) -> Self {
        Self {
            message: code
                .canonical_reason()
                .unwrap_or("Unknown Error")
                .to_owned(),
            code,
            extra: T::default(),
        }
    }

    /// Creates a new error based off the provided status code and with the provided message.
    #[must_use]
    pub fn with_message(code: http::StatusCode, message: String) -> Self {
        Self {
            message,
            code,
            extra: T::default(),
        }
    }
}

impl<T> ApiResponseError<T> {}

/// Represents an error returned by the api.
// mostly used in this module
#[allow(clippy::module_name_repetitions)]
pub type BasicError = ApiResponseError<EmptyError>;

#[non_exhaustive]
pub enum Auth {
    InternalServerError(anyhow::Error),
    Forbidden,
    ResourceNotFound(String),
}

impl<T: Into<anyhow::Error>> From<T> for Auth {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for Auth {
    fn into(self) -> actix_web::Error {
        match self {
            Self::Forbidden => BasicError::new(http::StatusCode::FORBIDDEN).into(),
            Self::InternalServerError(e) => ise(e),
            Self::ResourceNotFound(message) => {
                BasicError::with_message(http::StatusCode::NOT_FOUND, message).into()
            }
        }
    }
}

/// Errors of adding an activity.
pub enum ModuleCreate {
    /// Admins hid this kind of activity: 409. A 403 is for a JIG that the person can't change.
    Hidden,
    Auth(Auth),
}

impl<T: Into<anyhow::Error>> From<T> for ModuleCreate {
    fn from(e: T) -> Self {
        Self::Auth(Auth::InternalServerError(e.into()))
    }
}

impl From<Auth> for ModuleCreate {
    fn from(e: Auth) -> Self {
        Self::Auth(e)
    }
}

impl Into<actix_web::Error> for ModuleCreate {
    fn into(self) -> actix_web::Error {
        match self {
            Self::Hidden => BasicError::with_message(
                http::StatusCode::CONFLICT,
                "This kind of activity isn't available right now".to_owned(),
            )
            .into(),
            Self::Auth(e) => e.into(),
        }
    }
}

pub fn ise(e: anyhow::Error) -> actix_web::Error {
    let mut resp = HttpResponse::InternalServerError();
    resp.extensions_mut().insert(e);
    actix_web::error::InternalError::from_response(
        "",
        resp.json(BasicError::new(http::StatusCode::INTERNAL_SERVER_ERROR)),
    )
    .into()
}

#[non_exhaustive]
pub enum Delete {
    Conflict,
    Forbidden,
    ResourceNotFound,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for Delete {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl From<Auth> for Delete {
    fn from(e: Auth) -> Self {
        match e {
            Auth::InternalServerError(e) => Self::InternalServerError(e),
            Auth::Forbidden => Self::Forbidden,
            Auth::ResourceNotFound(_) => Self::ResourceNotFound,
        }
    }
}

impl Into<actix_web::Error> for Delete {
    fn into(self) -> actix_web::Error {
        match self {
            Self::Conflict => BasicError::new(http::StatusCode::CONFLICT).into(),
            Self::Forbidden => BasicError::new(http::StatusCode::FORBIDDEN).into(),
            Self::ResourceNotFound => BasicError::new(http::StatusCode::NOT_FOUND).into(),
            Self::InternalServerError(e) => ise(e),
        }
    }
}

pub struct Server(pub anyhow::Error);

impl<T: Into<anyhow::Error>> From<T> for Server {
    fn from(e: T) -> Self {
        Self(e.into())
    }
}

impl Into<actix_web::Error> for Server {
    fn into(self) -> actix_web::Error {
        ise(self.0)
    }
}

impl From<Auth> for ServiceError {
    fn from(e: Auth) -> Self {
        match e {
            Auth::InternalServerError(e) => Self::InternalServerError(e.into()),
            Auth::Forbidden => Self::Forbidden,
            Auth::ResourceNotFound(_) => Self::ResourceNotFound,
        }
    }
}

#[derive(Debug)]
pub enum ServiceSession {
    InternalServerError(anyhow::Error),
    DisabledService(ServiceKindError),
    Unauthorized,
}

impl<T: Into<anyhow::Error>> From<T> for ServiceSession {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for ServiceSession {
    fn into(self) -> actix_web::Error {
        match self {
            Self::InternalServerError(e) => ise(e),
            Self::DisabledService(s) => BasicError::with_message(
                http::StatusCode::NOT_IMPLEMENTED,
                format!("{s} is disabled"),
            )
            .into(),
            Self::Unauthorized => BasicError::new(http::StatusCode::UNAUTHORIZED).into(),
        }
    }
}

#[derive(Debug)]
pub enum Refresh {
    InternalServerError(anyhow::Error),
    PreconditionFailed,
    ResourceNotFound,
}

impl<T: Into<anyhow::Error>> From<T> for Refresh {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for Refresh {
    fn into(self) -> actix_web::Error {
        match self {
            Self::InternalServerError(e) => ise(e),
            Self::PreconditionFailed => {
                BasicError::new(http::StatusCode::PRECONDITION_FAILED).into()
            }
            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource Not Found".to_owned(),
            )
            .into(),
        }
    }
}

pub enum NotFound {
    ResourceNotFound,
    Forbidden,
    InternalServerError(anyhow::Error),
    BadRequest,
}

impl From<Auth> for NotFound {
    fn from(e: Auth) -> Self {
        match e {
            Auth::InternalServerError(e) => Self::InternalServerError(e),
            Auth::Forbidden => Self::Forbidden,
            Auth::ResourceNotFound(_) => Self::ResourceNotFound,
        }
    }
}

impl<T: Into<anyhow::Error>> From<T> for NotFound {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for NotFound {
    fn into(self) -> actix_web::Error {
        match self {
            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource Not Found".to_owned(),
            )
            .into(),
            Self::Forbidden => BasicError::new(http::StatusCode::FORBIDDEN).into(),
            Self::InternalServerError(e) => ise(e),
            Self::BadRequest => BasicError::new(http::StatusCode::BAD_REQUEST).into(),
        }
    }
}

pub enum CategoryUpdate {
    CategoryNotFound,
    ParentCategoryNotFound,
    Cycle,
    OutOfRange,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for CategoryUpdate {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for CategoryUpdate {
    fn into(self) -> actix_web::Error {
        match self {
            Self::CategoryNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Category Not Found".to_owned(),
            )
            .into(),

            Self::ParentCategoryNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Parent Category Not Found".to_owned(),
            )
            .into(),

            Self::Cycle => BasicError::with_message(
                http::StatusCode::UNPROCESSABLE_ENTITY,
                "Would cause a cycle".to_owned(),
            )
            .into(),

            Self::OutOfRange => BasicError::with_message(
                http::StatusCode::UNPROCESSABLE_ENTITY,
                "Out of range".to_owned(),
            )
            .into(),

            Self::InternalServerError(e) => ise(e),
        }
    }
}

#[derive(Debug)]
pub enum Upload {
    ResourceNotFound,
    InvalidMedia,
    /// Larger than this many megabytes
    FileTooLarge(u32),
    TooManyPixels,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for Upload {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for Upload {
    fn into(self) -> actix_web::Error {
        match self {
            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource Not Found".to_owned(),
            )
            .into(),
            Self::InvalidMedia => BasicError::with_message(
                http::StatusCode::UNPROCESSABLE_ENTITY,
                "Invalid Content".to_owned(),
            )
            .into(),
            Self::FileTooLarge(most) => BasicError::with_message(
                http::StatusCode::PAYLOAD_TOO_LARGE,
                format!("The file is too large. The most is {most} MB."),
            )
            .into(),
            Self::TooManyPixels => BasicError::with_message(
                http::StatusCode::PAYLOAD_TOO_LARGE,
                "The picture has too many pixels".to_owned(),
            )
            .into(),
            Self::InternalServerError(e) => ise(e),
        }
    }
}

pub enum CreateWithMetadata {
    InternalServerError(anyhow::Error),
    Forbidden,
    JigLimitReached,
    MissingMetadata(MetadataNotFound),
    ResourceNotFound,
}

impl From<Auth> for CreateWithMetadata {
    fn from(e: Auth) -> Self {
        match e {
            Auth::InternalServerError(e) => Self::InternalServerError(e),
            Auth::Forbidden => Self::Forbidden,
            Auth::ResourceNotFound(_) => Self::ResourceNotFound,
        }
    }
}

impl<T: Into<anyhow::Error>> From<T> for CreateWithMetadata {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for CreateWithMetadata {
    fn into(self) -> actix_web::Error {
        match self {
            Self::MissingMetadata(data) => ApiResponseError {
                code: http::StatusCode::UNPROCESSABLE_ENTITY,
                message: "Metadata not Found".to_owned(),
                extra: data,
            }
            .into(),
            Self::JigLimitReached => BasicError::with_message(
                http::StatusCode::PAYMENT_REQUIRED,
                "This plan allows no more JIGs. Upgrade to Pro to add or publish more JIGs."
                    .to_owned(),
            )
            .into(),
            Self::Forbidden => BasicError::new(http::StatusCode::FORBIDDEN).into(),
            Self::InternalServerError(e) => ise(e),
            Self::ResourceNotFound => BasicError::new(http::StatusCode::BAD_REQUEST).into(),
        }
    }
}

pub enum UpdateWithMetadata {
    ResourceNotFound,
    InternalServerError(anyhow::Error),
    MissingMetadata(MetadataNotFound),
    Forbidden,
}

impl From<Auth> for UpdateWithMetadata {
    fn from(e: Auth) -> Self {
        match e {
            Auth::InternalServerError(e) => Self::InternalServerError(e),
            Auth::Forbidden => Self::Forbidden,
            Auth::ResourceNotFound(_) => Self::ResourceNotFound,
        }
    }
}

impl<T: Into<anyhow::Error>> From<T> for UpdateWithMetadata {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for UpdateWithMetadata {
    fn into(self) -> actix_web::Error {
        match self {
            Self::MissingMetadata(data) => ApiResponseError {
                code: http::StatusCode::UNPROCESSABLE_ENTITY,
                message: "Metadata not Found".to_owned(),
                extra: data,
            }
            .into(),

            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource Not Found".to_owned(),
            )
            .into(),

            Self::Forbidden => BasicError::new(http::StatusCode::FORBIDDEN).into(),

            Self::InternalServerError(e) => ise(e),
        }
    }
}

impl From<MetaWrapperError> for CreateWithMetadata {
    fn from(e: MetaWrapperError) -> Self {
        match e {
            MetaWrapperError::Sqlx(e) => Self::InternalServerError(e.into()),
            MetaWrapperError::MissingMetadata { id, kind } => {
                Self::MissingMetadata(MetadataNotFound {
                    id,
                    index: None,
                    kind,
                    media_group_kind: None,
                })
            }
            MetaWrapperError::MissingTag {
                index,
                media_group_kind,
            } => Self::MissingMetadata(MetadataNotFound {
                id: None,
                index,
                kind: MetaKind::Tag,
                media_group_kind: Some(media_group_kind),
            }),
        }
    }
}

impl From<MetaWrapperError> for UpdateWithMetadata {
    fn from(e: MetaWrapperError) -> Self {
        match e {
            MetaWrapperError::Sqlx(e) => Self::InternalServerError(e.into()),
            MetaWrapperError::MissingMetadata { id, kind } => {
                Self::MissingMetadata(MetadataNotFound {
                    id,
                    index: None,
                    kind,
                    media_group_kind: None,
                })
            }
            MetaWrapperError::MissingTag {
                index,
                media_group_kind,
            } => Self::MissingMetadata(MetadataNotFound {
                id: None,
                index,
                kind: MetaKind::Tag,
                media_group_kind: Some(media_group_kind),
            }),
        }
    }
}

pub enum Tag {
    TakenIndex,
    ResourceNotFound,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for Tag {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for Tag {
    fn into(self) -> actix_web::Error {
        match self {
            Self::TakenIndex => BasicError::with_message(
                http::StatusCode::CONFLICT,
                "Tag index already taken".to_owned(),
            )
            .into(),

            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource Not Found".to_owned(),
            )
            .into(),

            Self::InternalServerError(e) => ise(e),
        }
    }
}

pub enum UserRecentImage {
    ResourceNotFound,
    Conflict,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for UserRecentImage {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for UserRecentImage {
    fn into(self) -> actix_web::Error {
        match self {
            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Image not found in recent images list for user".to_owned(),
            )
            .into(),

            Self::Conflict => BasicError::with_message(
                http::StatusCode::CONFLICT,
                "An image with the same ID already exists in recent images list for user"
                    .to_owned(),
            )
            .into(),

            Self::InternalServerError(e) => ise(e),
        }
    }
}

pub enum CloneDraft {
    ResourceNotFound,
    UnprocessableEntity,
    IncompleteModules,
    Conflict,
    Forbidden,
    JigLimitReached,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for CloneDraft {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl From<Auth> for CloneDraft {
    fn from(e: Auth) -> Self {
        match e {
            Auth::InternalServerError(e) => Self::InternalServerError(e),
            Auth::Forbidden => Self::Forbidden,
            Auth::ResourceNotFound(_) => Self::ResourceNotFound,
        }
    }
}

impl Into<actix_web::Error> for CloneDraft {
    fn into(self) -> actix_web::Error {
        match self {
            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource Not Found".to_owned(),
            )
            .into(),

            Self::UnprocessableEntity => BasicError::with_message(
                http::StatusCode::UNPROCESSABLE_ENTITY,
                "Called method not allowed".to_owned(),
            )
            .into(),

            Self::IncompleteModules => BasicError::with_message(
                http::StatusCode::BAD_REQUEST,
                "No activities exist or activities with missing content".to_owned(),
            )
            .into(),

            Self::Conflict => BasicError::with_message(
                http::StatusCode::CONFLICT,
                "A draft already exists".to_owned(),
            )
            .into(),

            Self::JigLimitReached => BasicError::with_message(
                http::StatusCode::PAYMENT_REQUIRED,
                "This plan allows no more JIGs. Upgrade to Pro to add or publish more JIGs."
                    .to_owned(),
            )
            .into(),
            Self::Forbidden => BasicError::new(http::StatusCode::FORBIDDEN).into(),

            Self::InternalServerError(e) => ise(e),
        }
    }
}

pub enum MediaProcessing {
    InternalServerError(anyhow::Error),
    ResourceNotFound,
}

impl<T: Into<anyhow::Error>> From<T> for MediaProcessing {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for MediaProcessing {
    fn into(self) -> actix_web::Error {
        match self {
            Self::InternalServerError(e) => ise(e),

            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource Not Found".to_owned(),
            )
            .into(),
        }
    }
}

pub enum ReportError {
    InternalServerError(anyhow::Error),
    ResourceNotFound,
    SendEmailFail,
}

impl<T: Into<anyhow::Error>> From<T> for ReportError {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for ReportError {
    fn into(self) -> actix_web::Error {
        match self {
            Self::InternalServerError(e) => ise(e),

            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource Not Found".to_owned(),
            )
            .into(),
            Self::SendEmailFail => BasicError::with_message(
                http::StatusCode::INTERNAL_SERVER_ERROR,
                "Failed to report to email".to_owned(),
            )
            .into(),
        }
    }
}

#[derive(Debug)]
pub enum JigCode {
    InternalServerError(anyhow::Error),
    ResourceNotFound,
    Conflict,
    AllCodesUsed,
    Forbidden,
}

impl<T: Into<anyhow::Error>> From<T> for JigCode {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for JigCode {
    fn into(self) -> actix_web::Error {
        match self {
            Self::InternalServerError(e) => ise(e),

            Self::Conflict => BasicError::with_message(
                http::StatusCode::CONFLICT,
                "A code already exists for this jig".to_owned(),
            )
            .into(),

            Self::ResourceNotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource not found".to_owned(),
            )
            .into(),

            Self::AllCodesUsed => BasicError::with_message(
                http::StatusCode::SERVICE_UNAVAILABLE,
                "Maximum number of possible codes taken?".to_owned(),
            )
            .into(),

            Self::Forbidden => BasicError::with_message(
                http::StatusCode::FORBIDDEN,
                "User does not have permissions for this jig".to_owned(),
            )
            .into(),
        }
    }
}

impl From<Auth> for JigCode {
    fn from(err: Auth) -> Self {
        match err {
            Auth::InternalServerError(e) => Self::InternalServerError(e),
            Auth::Forbidden => Self::Forbidden,
            Auth::ResourceNotFound(_) => Self::ResourceNotFound,
        }
    }
}

/// Errors from the ClassMate endpoints.
#[derive(Debug)]
pub enum Class {
    /// The request failed validation
    BadRequest(String),
    /// The teacher doesn't have early access
    Forbidden,
    /// No such class or student, or it belongs to someone else
    NotFound,
    /// Creating classes and adding students needs the Pro tier
    ProRequired,
    /// The class is archived, so it can't be changed
    Archived,
    /// The student changed the JIG after the teacher opened it: 412
    Outdated,
    /// No `CLASS_PASSWORD_KEY`: 501
    Disabled,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for Class {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for Class {
    fn into(self) -> actix_web::Error {
        let (status, message) = match self {
            Self::BadRequest(message) => (http::StatusCode::BAD_REQUEST, message),
            Self::Forbidden => return BasicError::new(http::StatusCode::FORBIDDEN).into(),
            Self::NotFound => (http::StatusCode::NOT_FOUND, "Resource Not Found".to_owned()),
            Self::ProRequired => (
                http::StatusCode::PAYMENT_REQUIRED,
                "pro_required".to_owned(),
            ),
            Self::Archived => (http::StatusCode::CONFLICT, "class_archived".to_owned()),
            Self::Outdated => (
                http::StatusCode::PRECONDITION_FAILED,
                "jig_changed".to_owned(),
            ),
            Self::Disabled => return BasicError::new(http::StatusCode::NOT_IMPLEMENTED).into(),
            Self::InternalServerError(e) => return ise(e),
        };
        BasicError::with_message(status, message).into()
    }
}

/// Errors from the KidZone endpoints.
#[derive(Debug)]
pub enum Student {
    /// Wrong password or card, or signed out
    Wrong,
    /// Too many wrong passwords in a row, this one being the last: 423
    StudentWaitStarts,
    /// This student has to wait before the next try: 423
    StudentWait,
    /// Too many wrong codes and passwords from this network: 429
    NetworkWait,
    NotFound,
    /// No `CLASS_PASSWORD_KEY`: 501
    Disabled,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for Student {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for Student {
    fn into(self) -> actix_web::Error {
        let (status, message) = match self {
            Self::Wrong => return BasicError::new(http::StatusCode::UNAUTHORIZED).into(),
            Self::StudentWaitStarts | Self::StudentWait => {
                (http::StatusCode::LOCKED, "Too many wrong passwords")
            }
            Self::NetworkWait => (
                http::StatusCode::TOO_MANY_REQUESTS,
                "Too many wrong tries from this network",
            ),
            Self::NotFound => (http::StatusCode::NOT_FOUND, "Resource Not Found"),
            Self::Disabled => return BasicError::new(http::StatusCode::NOT_IMPLEMENTED).into(),
            Self::InternalServerError(e) => return ise(e),
        };
        BasicError::with_message(status, message.to_owned()).into()
    }
}

/// Errors from the routes for JIGs that students make.
#[derive(Debug)]
pub enum StudentJig {
    BadRequest(String),
    /// The class doesn't have this activity
    ModuleOff,
    /// The teacher's plan has no room for more JIGs: 402
    AskTeacher,
    Upload(Upload),
    NotFound,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for StudentJig {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for StudentJig {
    fn into(self) -> actix_web::Error {
        let (status, message) = match self {
            Self::BadRequest(message) => (http::StatusCode::BAD_REQUEST, message),
            Self::ModuleOff => (
                http::StatusCode::FORBIDDEN,
                "This class doesn't have this activity".into(),
            ),
            Self::AskTeacher => (
                http::StatusCode::PAYMENT_REQUIRED,
                "Ask your teacher".into(),
            ),
            Self::NotFound => (http::StatusCode::NOT_FOUND, "Resource Not Found".into()),
            Self::Upload(e) => return e.into(),
            Self::InternalServerError(e) => return ise(e),
        };
        BasicError::with_message(status, message).into()
    }
}

/// Errors from the tracing alphabet endpoints.
pub enum TracingAlphabet {
    /// The request failed validation
    BadRequest(String),
    /// A visible alphabet already has this name
    Conflict,
    /// Only the creator or an admin can do this
    Forbidden,
    /// No such alphabet (or it is hidden and the user is not an admin)
    NotFound,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for TracingAlphabet {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for TracingAlphabet {
    fn into(self) -> actix_web::Error {
        match self {
            Self::BadRequest(message) => {
                BasicError::with_message(http::StatusCode::BAD_REQUEST, message).into()
            }
            Self::Conflict => BasicError::with_message(
                http::StatusCode::CONFLICT,
                "A visible alphabet already has this name".to_owned(),
            )
            .into(),
            Self::Forbidden => BasicError::new(http::StatusCode::FORBIDDEN).into(),
            Self::NotFound => BasicError::with_message(
                http::StatusCode::NOT_FOUND,
                "Resource Not Found".to_owned(),
            )
            .into(),
            Self::InternalServerError(e) => ise(e),
        }
    }
}

/// Errors from the Say It endpoints.
#[derive(Debug)]
pub enum SayIt {
    /// The request failed validation, or the recording can't be read
    BadRequest(String),
    /// The recording is too large
    TooLarge,
    /// Too many recordings from one network, or suggestion calls by one user, in the last hour
    TooManyRequests,
    /// Not configured, or hidden by an admin: 501
    DisabledService(ServiceKindError),
    /// The speech or suggestion service failed or timed out: 502
    BadGateway,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for SayIt {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl SayIt {
    /// The response status
    pub fn status(&self) -> http::StatusCode {
        match self {
            Self::BadRequest(_) => http::StatusCode::BAD_REQUEST,
            Self::TooLarge => http::StatusCode::PAYLOAD_TOO_LARGE,
            Self::TooManyRequests => http::StatusCode::TOO_MANY_REQUESTS,
            Self::DisabledService(_) => http::StatusCode::NOT_IMPLEMENTED,
            Self::BadGateway => http::StatusCode::BAD_GATEWAY,
            Self::InternalServerError(_) => http::StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
}

impl Into<actix_web::Error> for SayIt {
    fn into(self) -> actix_web::Error {
        let status = self.status();
        match self {
            Self::BadRequest(message) => BasicError::with_message(status, message).into(),
            Self::TooLarge | Self::TooManyRequests => BasicError::new(status).into(),
            Self::DisabledService(s) => {
                BasicError::with_message(status, format!("{s} is disabled")).into()
            }
            Self::BadGateway => {
                BasicError::with_message(status, "The service failed".to_owned()).into()
            }
            Self::InternalServerError(e) => ise(e),
        }
    }
}

/// Errors from the Word Puzzles suggestion endpoints.
#[derive(Debug)]
pub enum WordPuzzles {
    /// The request failed validation
    BadRequest(String),
    /// Too many suggestion calls by this user in the last hour
    TooManyRequests,
    /// No `ANTHROPIC_API_KEY`: 501
    DisabledService(ServiceKindError),
    /// The suggestion service failed or timed out: 502
    BadGateway,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for WordPuzzles {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl WordPuzzles {
    /// The response status
    pub fn status(&self) -> http::StatusCode {
        match self {
            Self::BadRequest(_) => http::StatusCode::BAD_REQUEST,
            Self::TooManyRequests => http::StatusCode::TOO_MANY_REQUESTS,
            Self::DisabledService(_) => http::StatusCode::NOT_IMPLEMENTED,
            Self::BadGateway => http::StatusCode::BAD_GATEWAY,
            Self::InternalServerError(_) => http::StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
}

impl Into<actix_web::Error> for WordPuzzles {
    fn into(self) -> actix_web::Error {
        let status = self.status();
        match self {
            Self::BadRequest(message) => BasicError::with_message(status, message).into(),
            Self::TooManyRequests => BasicError::with_message(
                status,
                "Too many suggestions for now, try again in a few minutes".to_owned(),
            )
            .into(),
            Self::DisabledService(s) => {
                BasicError::with_message(status, format!("{s} is disabled")).into()
            }
            Self::BadGateway => {
                BasicError::with_message(status, "The suggestion service failed".to_owned()).into()
            }
            Self::InternalServerError(e) => ise(e),
        }
    }
}

/// Errors from the "Edit a copy with AI" endpoints.
#[derive(Debug)]
pub enum ImageAiEdit {
    /// The image, session, run or variation doesn't exist (or the session belongs to another
    /// image, or was discarded)
    NotFound,
    /// The request failed validation
    BadRequest(String),
    /// A turn is already running in this session
    Conflict,
    /// S3, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY` is missing: 501
    DisabledService(ServiceKindError),
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for ImageAiEdit {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl ImageAiEdit {
    /// The response status
    pub fn status(&self) -> http::StatusCode {
        match self {
            Self::NotFound => http::StatusCode::NOT_FOUND,
            Self::BadRequest(_) => http::StatusCode::BAD_REQUEST,
            Self::Conflict => http::StatusCode::CONFLICT,
            Self::DisabledService(_) => http::StatusCode::NOT_IMPLEMENTED,
            Self::InternalServerError(_) => http::StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
}

impl Into<actix_web::Error> for ImageAiEdit {
    fn into(self) -> actix_web::Error {
        let status = self.status();
        match self {
            Self::NotFound => {
                BasicError::with_message(status, "Resource Not Found".to_owned()).into()
            }
            Self::BadRequest(message) => BasicError::with_message(status, message).into(),
            Self::Conflict => BasicError::with_message(
                status,
                "A turn is already running in this session".to_owned(),
            )
            .into(),
            Self::DisabledService(s) => {
                BasicError::with_message(status, format!("{s} is disabled")).into()
            }
            Self::InternalServerError(e) => ise(e),
        }
    }
}

/// Errors from "Generate with AI" in the image picker. The frontend tells them apart by status.
#[derive(Debug)]
pub enum ImageGenerate {
    /// The request failed validation
    BadRequest(String),
    /// The description, or every picture made from it, isn't suitable for a classroom: 422
    Unsuitable,
    /// Not one of the user's generations, or it has no such option
    NotFound,
    /// S3, `ANTHROPIC_API_KEY` or `RECRAFT_API_KEY` is missing: 501
    DisabledService(ServiceKindError),
    /// An AI service failed or timed out: 502
    BadGateway,
    /// An AI app had as many made as it may in a day: 429
    TooManyRequests(String),
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for ImageGenerate {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl ImageGenerate {
    /// The response status
    #[must_use]
    pub fn status(&self) -> http::StatusCode {
        match self {
            Self::BadRequest(_) => http::StatusCode::BAD_REQUEST,
            Self::Unsuitable => http::StatusCode::UNPROCESSABLE_ENTITY,
            Self::TooManyRequests(_) => http::StatusCode::TOO_MANY_REQUESTS,
            Self::NotFound => http::StatusCode::NOT_FOUND,
            Self::DisabledService(_) => http::StatusCode::NOT_IMPLEMENTED,
            Self::BadGateway => http::StatusCode::BAD_GATEWAY,
            Self::InternalServerError(_) => http::StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
}

impl Into<actix_web::Error> for ImageGenerate {
    fn into(self) -> actix_web::Error {
        let status = self.status();
        let message = match self {
            Self::BadRequest(message) | Self::TooManyRequests(message) => message,
            Self::Unsuitable => "Not suitable for a classroom".to_owned(),
            Self::NotFound => "Resource Not Found".to_owned(),
            Self::DisabledService(s) => format!("{s} is disabled"),
            Self::BadGateway => "The image service failed".to_owned(),
            Self::InternalServerError(e) => return ise(e),
        };
        BasicError::with_message(status, message).into()
    }
}

/// Custom Activities errors
#[derive(Debug)]
pub enum HtmlPackage {
    /// The folder or the prompt breaks a rule; the message says which, for the person
    BadRequest(String),
    /// No such package (or someone else's)
    NotFound,
    /// The package isn't in a state that allows this; the message says why
    Conflict(String),
    /// A limit of the last day is reached; the message says which
    TooManyRequests(&'static str),
    /// Packages, the storage or the AI aren't configured: 501
    DisabledService,
    /// Another check of the package is running: 503, so that the queue tries again
    Busy,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for HtmlPackage {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for HtmlPackage {
    fn into(self) -> actix_web::Error {
        let (status, message) = match self {
            Self::BadRequest(message) => (http::StatusCode::BAD_REQUEST, message),
            Self::NotFound => (http::StatusCode::NOT_FOUND, "Not found".to_owned()),
            Self::Conflict(message) => (http::StatusCode::CONFLICT, message),
            Self::TooManyRequests(message) => {
                (http::StatusCode::TOO_MANY_REQUESTS, message.to_owned())
            }
            Self::DisabledService => (
                http::StatusCode::NOT_IMPLEMENTED,
                "Custom Activities are disabled".to_owned(),
            ),
            Self::Busy => (
                http::StatusCode::SERVICE_UNAVAILABLE,
                "The package is being checked".to_owned(),
            ),
            Self::InternalServerError(e) => return ise(e),
        };
        BasicError::with_message(status, message).into()
    }
}

/// Errors of the routes for AI apps, and of letting one into an account
#[derive(Debug)]
pub enum Agent {
    /// The request can't be used; the message says why, for the person or the app
    BadRequest(String),
    /// No such thing (or someone else's)
    NotFound,
    /// The plan of the person allows no more JIGs: 402
    JigLimitReached,
    /// Something changed or is busy; the message says what
    Conflict(String),
    /// An answer that another part of the API gives in its own words
    Other(actix_web::Error),
    InternalServerError(anyhow::Error),
}

impl Agent {
    /// A request that can't be used, and why
    pub fn bad(message: impl Into<String>) -> Self {
        Self::BadRequest(message.into())
    }

    /// Another part of the API's own error
    pub fn other(err: impl Into<actix_web::Error>) -> Self {
        Self::Other(err.into())
    }
}

impl<T: Into<anyhow::Error>> From<T> for Agent {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for Agent {
    fn into(self) -> actix_web::Error {
        let (status, message) = match self {
            Self::BadRequest(message) => (http::StatusCode::BAD_REQUEST, message),
            Self::NotFound => (http::StatusCode::NOT_FOUND, "Not found".to_owned()),
            Self::JigLimitReached => return CreateWithMetadata::JigLimitReached.into(),
            Self::Conflict(message) => (http::StatusCode::CONFLICT, message),
            Self::Other(e) => return e,
            Self::InternalServerError(e) => return ise(e),
        };
        BasicError::with_message(status, message).into()
    }
}

/// Errors from the AI Creator and Assess & Review endpoints.
///
/// The frontend tells the cases apart by status alone (upload helpers drop error bodies), so
/// each status means one thing on each endpoint.
#[derive(Debug)]
pub enum AiCreator {
    /// The request failed validation
    BadRequest(String),
    /// Not allowed (not the JIG's owner)
    Forbidden,
    /// No such JIG, bank, source or job (or someone else's)
    NotFound,
    /// The JIG or the build isn't in a state that allows this; the message says why
    Conflict(String),
    /// The free plan's JIG limit
    JigLimitReached,
    /// An uploaded file, or the PDFs of a brief, are too large
    FileTooLarge,
    /// Not a PDF, a text file or a web page
    UnsupportedType,
    /// The file or page can't be read; the message says which
    Unreadable(String),
    /// Too many AI calls by this user in the last hour
    TooManyRequests,
    /// No `ANTHROPIC_API_KEY`: 501
    DisabledService(ServiceKindError),
    /// The AI service failed or timed out: 502
    BadGateway,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for AiCreator {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl From<Auth> for AiCreator {
    fn from(e: Auth) -> Self {
        match e {
            Auth::Forbidden => Self::Forbidden,
            Auth::ResourceNotFound(_) => Self::NotFound,
            Auth::InternalServerError(e) => Self::InternalServerError(e),
        }
    }
}

impl AiCreator {
    /// The response status
    #[must_use]
    pub fn status(&self) -> http::StatusCode {
        match self {
            Self::BadRequest(_) => http::StatusCode::BAD_REQUEST,
            Self::Forbidden => http::StatusCode::FORBIDDEN,
            Self::NotFound => http::StatusCode::NOT_FOUND,
            Self::Conflict(_) => http::StatusCode::CONFLICT,
            Self::JigLimitReached => http::StatusCode::PAYMENT_REQUIRED,
            Self::FileTooLarge => http::StatusCode::PAYLOAD_TOO_LARGE,
            Self::UnsupportedType => http::StatusCode::UNSUPPORTED_MEDIA_TYPE,
            Self::Unreadable(_) => http::StatusCode::UNPROCESSABLE_ENTITY,
            Self::TooManyRequests => http::StatusCode::TOO_MANY_REQUESTS,
            Self::DisabledService(_) => http::StatusCode::NOT_IMPLEMENTED,
            Self::BadGateway => http::StatusCode::BAD_GATEWAY,
            Self::InternalServerError(_) => http::StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
}

impl Into<actix_web::Error> for AiCreator {
    fn into(self) -> actix_web::Error {
        let status = self.status();
        match self {
            Self::BadRequest(message) | Self::Conflict(message) | Self::Unreadable(message) => {
                BasicError::with_message(status, message).into()
            }
            Self::Forbidden => BasicError::new(status).into(),
            Self::NotFound => BasicError::with_message(status, "not_found".to_owned()).into(),
            Self::JigLimitReached => {
                BasicError::with_message(status, "jig_limit_reached".to_owned()).into()
            }
            Self::FileTooLarge => {
                BasicError::with_message(status, "file_too_large".to_owned()).into()
            }
            Self::UnsupportedType => {
                BasicError::with_message(status, "unsupported_type".to_owned()).into()
            }
            Self::TooManyRequests => BasicError::with_message(
                status,
                "Too many AI Creator requests for now, try again later".to_owned(),
            )
            .into(),
            Self::DisabledService(s) => {
                BasicError::with_message(status, format!("{s} is disabled")).into()
            }
            Self::BadGateway => {
                BasicError::with_message(status, "The AI service failed".to_owned()).into()
            }
            Self::InternalServerError(e) => ise(e),
        }
    }
}
