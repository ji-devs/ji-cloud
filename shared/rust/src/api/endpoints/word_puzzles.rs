//! Routes for the Word Puzzles module: words and clues suggested from a topic.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::word_puzzles::{
        SuggestCluesPath, SuggestCluesRequest, SuggestCluesResponse, SuggestWordsPath,
        SuggestWordsRequest, SuggestWordsResponse,
    },
    error::EmptyError,
};

/// Suggest words for a topic.
///
/// # Authorization
/// Any signed-in user.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if the topic is empty or longer than 60
///   characters, or `count` is not 1–15.
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS) after too many suggestion calls by
///   the user in an hour.
/// * [`NotImplemented`](http::StatusCode::NOT_IMPLEMENTED) if suggestions are not configured.
/// * [`BadGateway`](http::StatusCode::BAD_GATEWAY) if the suggestion service failed.
pub struct SuggestWords;
impl ApiEndpoint for SuggestWords {
    type Path = SuggestWordsPath;
    type Req = SuggestWordsRequest;
    type Res = SuggestWordsResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Suggest a crossword clue for each word.
///
/// # Authorization
/// Any signed-in user.
///
/// # Errors
/// As [`SuggestWords`]; also [`BadRequest`](http::StatusCode::BAD_REQUEST) with no words or
/// more than 15.
pub struct SuggestClues;
impl ApiEndpoint for SuggestClues {
    type Path = SuggestCluesPath;
    type Req = SuggestCluesRequest;
    type Res = SuggestCluesResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}
