//! AI Creator and Assess & Review endpoints.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::jig::assess_review::{
        AssessReviewSettings, AssessReviewThemePath, AssessReviewThemeRequest,
        AssessReviewUpdatePath, AssessReviewUpdateRequest, QuestionBank, QuestionBankGetDraftPath,
        QuestionBankGetLivePath, QuestionBankResponse, QuestionBankUpdatePath,
        QuestionBankUpdateRequest,
    },
    error::EmptyError,
};

/// Get the question bank of a JIG's draft, its settings and its activities.
///
/// # Authorization
/// None, like the JIG draft itself. Only the JIG's owner gets the bank's sources and brief.
///
/// # Errors
/// * [`NotFound`](http::StatusCode::NOT_FOUND) if the JIG doesn't exist or isn't an Assess &
///   Review JIG.
pub struct QuestionBankGetDraft;
impl ApiEndpoint for QuestionBankGetDraft {
    type Path = QuestionBankGetDraftPath;
    type Req = ();
    type Res = QuestionBankResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Get the question bank of a JIG's live copy. As [`QuestionBankGetDraft`].
pub struct QuestionBankGetLive;
impl ApiEndpoint for QuestionBankGetLive {
    type Path = QuestionBankGetLivePath;
    type Req = ();
    type Res = QuestionBankResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Save the draft's whole question bank; every activity module is rewritten from it.
///
/// # Authorization
/// The JIG's owner (or an admin).
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) unless there are 1–50 questions with unique
///   ids, a non-empty question and answer each, and answers unique case-insensitively.
/// * [`NotFound`](http::StatusCode::NOT_FOUND) if it isn't an Assess & Review JIG.
pub struct QuestionBankUpdate;
impl ApiEndpoint for QuestionBankUpdate {
    type Path = QuestionBankUpdatePath;
    type Req = QuestionBankUpdateRequest;
    type Res = QuestionBank;
    type Err = EmptyError;
    const METHOD: Method = Method::Put;
}

/// Change the draft's Assess & Review settings.
///
/// # Authorization
/// The JIG's owner (or an admin).
pub struct AssessReviewUpdate;
impl ApiEndpoint for AssessReviewUpdate {
    type Path = AssessReviewUpdatePath;
    type Req = AssessReviewUpdateRequest;
    type Res = AssessReviewSettings;
    type Err = EmptyError;
    const METHOD: Method = Method::Patch;
}

/// Set the theme of the draft and of its modules (all, or the named ones).
///
/// # Authorization
/// The JIG's owner (or an admin).
pub struct AssessReviewTheme;
impl ApiEndpoint for AssessReviewTheme {
    type Path = AssessReviewThemePath;
    type Req = AssessReviewThemeRequest;
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Put;
}
