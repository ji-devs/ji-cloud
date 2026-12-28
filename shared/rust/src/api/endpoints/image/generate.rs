//! Routes for "Generate with AI" in the image picker. Open to every signed-in user, like web
//! image search.

use crate::{
    api::{ApiEndpoint, Method},
    domain::{
        image::{
            generate::{
                GeneratedImageListQuery, GeneratedImageListResponse, ImageGenerateRequest,
                ImageGenerateResponse, ImageGenerationPath, ImageGenerationUsePath,
                ImageGenerationUseRequest,
            },
            ImageId,
        },
        CreateResponse,
    },
    error::EmptyError,
};

/// Generate a few pictures from a description. Takes up to a couple of minutes.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if the description is empty or too long.
/// * [`UnprocessableEntity`](http::StatusCode::UNPROCESSABLE_ENTITY) if the description or the
///   pictures aren't suitable for a classroom.
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS) when a limit that admins set for a
///   day is reached: one user's, or everybody's.
/// * [`BadGateway`](http::StatusCode::BAD_GATEWAY) if an AI service failed.
/// * [`NotImplemented`](http::StatusCode::NOT_IMPLEMENTED) without the Recraft or Claude key.
pub struct Generate;
impl ApiEndpoint for Generate {
    type Path = ImageGenerationPath;
    type Req = ImageGenerateRequest;
    type Res = ImageGenerateResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// The pictures the user generated and kept.
pub struct ListGenerated;
impl ApiEndpoint for ListGenerated {
    type Path = ImageGenerationPath;
    type Req = GeneratedImageListQuery;
    type Res = GeneratedImageListResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Keep one option: copies it to the user's image library.
///
/// # Errors
/// * [`NotFound`](http::StatusCode::NOT_FOUND) if it isn't one of the user's generations.
/// * [`BadGateway`](http::StatusCode::BAD_GATEWAY) if the picture can't be fetched (options last
///   about a day).
pub struct Use;
impl ApiEndpoint for Use {
    type Path = ImageGenerationUsePath;
    type Req = ImageGenerationUseRequest;
    type Res = CreateResponse<ImageId>;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}
