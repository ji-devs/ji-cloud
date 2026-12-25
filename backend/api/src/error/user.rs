use super::{ise, BasicError, ServiceError, ServiceSession};
use http::StatusCode;

pub enum NotFound {
    UserNotFound,
    InternalServerError(anyhow::Error),
}

impl<T: Into<anyhow::Error>> From<T> for NotFound {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for NotFound {
    fn into(self) -> actix_web::Error {
        match self {
            Self::UserNotFound => {
                BasicError::with_message(StatusCode::NOT_FOUND, "User Not Found".to_owned()).into()
            }
            Self::InternalServerError(e) => ise(e),
        }
    }
}

pub enum Update {
    InternalServerError(anyhow::Error),
    Username(Username),
    UserNotFound,
    ProfileImageNotFound,
}

impl<T: Into<anyhow::Error>> From<T> for Update {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for Update {
    fn into(self) -> actix_web::Error {
        match self {
            Self::InternalServerError(e) => ise(e),
            Self::Username(e) => match e {
                Username::Empty => BasicError::with_message(
                    StatusCode::UNPROCESSABLE_ENTITY,
                    "Empty Username Provided".to_owned(),
                )
                .into(),
                Username::Taken => {
                    BasicError::with_message(StatusCode::CONFLICT, "Username Is Taken".to_owned())
                        .into()
                }
            },
            Self::UserNotFound => {
                BasicError::with_message(StatusCode::NOT_FOUND, "User Not Found".to_owned()).into()
            }
            Self::ProfileImageNotFound => BasicError::with_message(
                StatusCode::NOT_FOUND,
                "Profile Image Not Found in User Image Library".to_owned(),
            )
            .into(),
        }
    }
}

pub enum Register {
    InvalidEmail,
    InternalServerError(anyhow::Error),
    Username(Username),
    VerifyEmail(VerifyEmail),
    Service(ServiceError),
}

impl From<anyhow::Error> for Register {
    fn from(e: anyhow::Error) -> Self {
        Self::InternalServerError(e)
    }
}

impl Into<actix_web::Error> for Register {
    fn into(self) -> actix_web::Error {
        match self {
            Self::InternalServerError(e) => ise(e),
            Self::InvalidEmail => BasicError::with_message(
                StatusCode::BAD_REQUEST,
                "Invalid email address".to_owned(),
            )
            .into(),
            Self::Username(Username::Empty) => BasicError::with_message(
                StatusCode::UNPROCESSABLE_ENTITY,
                "No username was provided".to_owned(),
            )
            .into(),
            Self::Username(Username::Taken) => {
                BasicError::with_message(StatusCode::CONFLICT, "Username already taken".to_owned())
                    .into()
            }
            Self::VerifyEmail(e) => e.into(),
            Self::Service(e) => e.into(),
        }
    }
}

impl From<VerifyEmail> for Register {
    fn from(err: VerifyEmail) -> Self {
        Self::VerifyEmail(err)
    }
}

impl From<ServiceError> for Register {
    fn from(err: ServiceError) -> Self {
        Self::Service(err)
    }
}

impl From<Email> for Register {
    fn from(err: Email) -> Self {
        Self::VerifyEmail(err.into())
    }
}

pub enum Username {
    Empty,
    Taken,
}

pub enum Email {
    TakenBasic,
    TakenGoogle,
    Empty,
}

pub enum VerifyEmail {
    InternalServerError(anyhow::Error),
    Email(Email),
    ServiceSession(ServiceSession),
    Forbidden,
    ResourceNotFound,
}

impl<T: Into<anyhow::Error>> From<T> for VerifyEmail {
    fn from(e: T) -> Self {
        Self::InternalServerError(e.into())
    }
}

impl Into<actix_web::Error> for VerifyEmail {
    fn into(self) -> actix_web::Error {
        match self {
            Self::InternalServerError(e) => ise(e),
            Self::Email(e) => match e {
                Email::TakenBasic | Email::TakenGoogle => BasicError::with_message(
                    StatusCode::CONFLICT,
                    "A user with this email already exists".to_owned(),
                )
                .into(),
                Email::Empty => BasicError::with_message(
                    StatusCode::UNPROCESSABLE_ENTITY,
                    "No email address was provided".to_owned(),
                )
                .into(),
            },
            Self::ServiceSession(e) => e.into(),
            Self::Forbidden => BasicError::with_message(
                StatusCode::FORBIDDEN,
                "Current user does not have access".to_owned(),
            )
            .into(),
            Self::ResourceNotFound => BasicError::with_message(
                StatusCode::NOT_FOUND,
                "Current user does not have access".to_owned(),
            )
            .into(),
        }
    }
}

impl From<ServiceSession> for VerifyEmail {
    fn from(err: ServiceSession) -> Self {
        Self::ServiceSession(err)
    }
}

impl From<Email> for VerifyEmail {
    fn from(err: Email) -> Self {
        Self::Email(err)
    }
}
