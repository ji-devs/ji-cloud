use std::error::Error;

use crate::api::Method;
pub use macros::{make_path_parts, PathPart};
use serde::{de::DeserializeOwned, Serialize};
use url::Url;
use uuid::Uuid;

//  add something for auth required?

/// Represents a A endpoint that the backend will support, and how to call it.
pub trait ApiEndpoint {
    /// The path type for this endpoint.
    type Path: PathParts;

    /// The request type for this endpoint.
    type Req: Serialize;

    /// The response type for this endpoint.
    type Res: DeserializeOwned + Serialize + 'static;

    /// The (inner) error type for this endpoint.
    type Err: DeserializeOwned + Serialize + Error + 'static;

    /// The method used to make a request to the endpoint.
    const METHOD: Method;
}

/// Search endpoints.
pub mod search;

/// Animation endpoints.
pub mod animation;

/// Category endpoints.
pub mod category;

/// Image endpoints.
pub mod image;

/// Meta endpoints.
pub mod meta;

/// User endpoints.
pub mod user;

/// JIG endpoints.
pub mod jig;

/// Administrative endpoints.
pub mod admin;

/// Audio endpoints
pub mod audio;

/// Web Media library endpoints
pub mod media;

/// Session endpoints
pub mod session;
pub mod student;

/// Locale endpoints
pub mod locale;

/// Pdf endpoints
pub mod pdf;

/// Playlist endpoints
pub mod playlist;

/// Additional Resource endpoints
pub mod additional_resource;

/// Resource endpoints
pub mod resource;

/// Circle endpoints
pub mod circle;

/// Module endpoints
pub mod module;

/// Course endpoints
pub mod course;

/// Billing endpoints
pub mod billing;

/// Account endpoints
pub mod account;

/// Tracing alphabet endpoints.
pub mod class;
pub mod tracing_alphabet;

/// Say It endpoints.
pub mod say_it;

/// Word Puzzles suggestion endpoints.
pub mod word_puzzles;

/// Custom Activities (uploaded folders of web files)
pub mod html_package;

/// Letting AI apps into an account.
pub mod connected_app;

/// What AI apps may do.
pub mod agent;

/// What admins hide from everybody else.
pub mod visibility;

/// How much, how large and how often: the limits that admins set.
pub mod limits;

/// AI Creator and Assess & Review (question bank) endpoints.
pub mod ai_creator;

/// Item that can be part of PathParts
pub trait PathPart {
    /// string value to replace placeholder with
    fn get_path_string(&self) -> String;
}

/// Path of ApiEndpoint
pub trait PathParts {
    /// API path
    const PATH: &'static str;

    /// path path with placeholders replaced with values
    fn get_filled(&self) -> String;
}

// TODO: think we should try to get rid of all these impls, we should use NewTypes instead

impl PathPart for Uuid {
    fn get_path_string(&self) -> String {
        self.to_string()
    }
}

impl PathPart for Url {
    fn get_path_string(&self) -> String {
        // maybe use urlencoding crate
        todo!();
    }
}

impl PathPart for i32 {
    fn get_path_string(&self) -> String {
        self.to_string()
    }
}

impl PathPart for u32 {
    fn get_path_string(&self) -> String {
        self.to_string()
    }
}

impl PathPart for u16 {
    fn get_path_string(&self) -> String {
        self.to_string()
    }
}

impl PathPart for i16 {
    fn get_path_string(&self) -> String {
        self.to_string()
    }
}
