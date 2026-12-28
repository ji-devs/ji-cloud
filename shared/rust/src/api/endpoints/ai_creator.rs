//! AI Creator and Assess & Review endpoints.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::ai_creator::{
        AdvancePath, ApprovePath, BuildPath, BuildRequest, BuildResponse, BuildStatus,
        BuildStatusPath, ChatPath, ChatRequest, ChatResponse, ProposedBank, RegeneratePath,
        RegenerateRequest, ShortenPath, ShortenRequest, SourceFilePath, SourceLinkPath,
        SourceLinkRequest, SourceResponse, SuggestionsPath, SuggestionsResponse,
    },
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

/// One AI Creator chat turn.
///
/// # Authorization
/// Any signed-in user.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) for an invalid history or text.
/// * [`TooManyRequests`](http::StatusCode::TOO_MANY_REQUESTS) after too many AI calls in an hour.
/// * [`NotImplemented`](http::StatusCode::NOT_IMPLEMENTED) without an AI key.
/// * [`BadGateway`](http::StatusCode::BAD_GATEWAY) if the AI failed.
pub struct Chat;
impl ApiEndpoint for Chat {
    type Path = ChatPath;
    type Req = ChatRequest;
    type Res = ChatResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Holiday and parsha suggestions for AR1 (diaspora calendar). Also the AI Creator's
/// availability probe: 501 without an AI key.
pub struct Suggestions;
impl ApiEndpoint for Suggestions {
    type Path = SuggestionsPath;
    type Req = ();
    type Res = SuggestionsResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// Upload a PDF or text file as a source. The body is the raw file; the query is a
/// [`SourceFileQuery`](crate::domain::ai_creator::SourceFileQuery).
///
/// # Errors
/// * [`PayloadTooLarge`](http::StatusCode::PAYLOAD_TOO_LARGE) if it is too large.
/// * [`UnsupportedMediaType`](http::StatusCode::UNSUPPORTED_MEDIA_TYPE) if it isn't a PDF or
///   UTF-8 text.
/// * [`UnprocessableEntity`](http::StatusCode::UNPROCESSABLE_ENTITY) if it can't be read
///   (encrypted, or pictures only).
pub struct SourceFile;
impl ApiEndpoint for SourceFile {
    type Path = SourceFilePath;
    type Req = ();
    type Res = SourceResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Read a web page as a source.
///
/// # Errors
/// * [`UnprocessableEntity`](http::StatusCode::UNPROCESSABLE_ENTITY) if it can't be fetched or
///   has no readable text.
pub struct SourceLink;
impl ApiEndpoint for SourceLink {
    type Path = SourceLinkPath;
    type Req = SourceLinkRequest;
    type Res = SourceResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Create a build job from a complete brief, in the given JIG or a new one.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if the brief is incomplete.
/// * [`Conflict`](http::StatusCode::CONFLICT) if the given JIG already has modules or a build.
/// * [`PaymentRequired`](http::StatusCode::PAYMENT_REQUIRED) at the free plan's JIG limit.
/// * [`PayloadTooLarge`](http::StatusCode::PAYLOAD_TOO_LARGE) if the PDFs are too large together.
pub struct Build;
impl ApiEndpoint for Build {
    type Path = BuildPath;
    type Req = BuildRequest;
    type Res = BuildResponse;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Do the build's next unit of work and return where it is. A failure is returned in the
/// status (200), and calling again retries it.
pub struct Advance;
impl ApiEndpoint for Advance {
    type Path = AdvancePath;
    type Req = ();
    type Res = BuildStatus;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Where a build is, without doing any work.
pub struct GetBuildStatus;
impl ApiEndpoint for GetBuildStatus {
    type Path = BuildStatusPath;
    type Req = ();
    type Res = BuildStatus;
    type Err = EmptyError;
    const METHOD: Method = Method::Get;
}

/// The teacher approves the draft's question bank as it is saved: the build goes on and makes
/// the modules from it.
///
/// # Errors
/// * [`BadRequest`](http::StatusCode::BAD_REQUEST) if there are too few questions for any of the
///   chosen activities.
/// * [`Conflict`](http::StatusCode::CONFLICT) if the build isn't waiting for approval.
pub struct Approve;
impl ApiEndpoint for Approve {
    type Path = ApprovePath;
    type Req = ();
    type Res = BuildStatus;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Give up an unfinished build. Its JIG is an ordinary empty JIG again.
///
/// # Errors
/// * [`Conflict`](http::StatusCode::CONFLICT) if the build is finished, or working right now.
pub struct CancelBuild;
impl ApiEndpoint for CancelBuild {
    type Path = BuildStatusPath;
    type Req = ();
    type Res = ();
    type Err = EmptyError;
    const METHOD: Method = Method::Delete;
}

/// Rewrite one question of the bank, or all of them, with the AI. Returns a proposal; nothing
/// is saved.
pub struct Regenerate;
impl ApiEndpoint for Regenerate {
    type Path = RegeneratePath;
    type Req = RegenerateRequest;
    type Res = ProposedBank;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}

/// Propose one-word answers for the questions whose answers don't fit Word Puzzles. Nothing is
/// saved.
pub struct Shorten;
impl ApiEndpoint for Shorten {
    type Path = ShortenPath;
    type Req = ShortenRequest;
    type Res = ProposedBank;
    type Err = EmptyError;
    const METHOD: Method = Method::Post;
}
