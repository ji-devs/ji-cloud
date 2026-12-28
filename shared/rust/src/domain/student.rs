//! Types for KidZone: students signing in to their class at `/kids`.

use crate::{
    api::endpoints::PathPart,
    config::RemoteTarget,
    domain::{
        audio::AudioId,
        class::{ClassAgeRange, GivenJigId, GivenJigPreview, StudentId},
        jig::{codes::JigCode, JigId},
        module::{
            body::{
                _groups::design::{Backgrounds, Sticker},
                search_text::extract_rich_text,
                Audio, Image, ModuleAssist,
            },
            ModuleBody, ModuleKind,
        },
    },
};
use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};

/// The student session cookie. Separate from the teacher's, so neither can pass for the other.
pub fn student_cookie_name(remote_target: RemoteTarget) -> &'static str {
    match remote_target {
        RemoteTarget::Sandbox => "X-STUDENT-SANDBOX",
        RemoteTarget::Local | RemoteTarget::Release => "X-STUDENT",
    }
}

/// A code typed at `/kids`.
#[derive(Serialize, Deserialize, Clone, Copy, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct EntryCodeRequest {
    /// The six digits, as a number
    pub code: i32,
}

/// What a code typed at `/kids` opens.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum EntryCodeResponse {
    /// A class, where the student finds their name
    Class(ClassDoor),
    /// A play code, which plays as it always has
    PlayCode,
}

/// All that someone with only a class code can see.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ClassDoor {
    /// The class's name
    pub name: String,
    /// Its students, in class order
    pub students: Vec<StudentAtDoor>,
}

/// A student on "Find your name". Never the full name.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentAtDoor {
    /// The student's id
    pub id: StudentId,
    /// First name, with a last initial when two match
    pub name: String,
    /// Which character they have
    pub character: i16,
}

/// Sign in with a class code, a name and a password.
// No `Debug` on either request: they hold secrets
#[derive(Serialize, Deserialize, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentSignInRequest {
    /// The class code that was typed
    pub code: i32,
    /// The name that was chosen
    pub student: StudentId,
    /// The four digits on the student's card
    pub password: String,
}

/// Sign in with the QR code on a card.
#[derive(Serialize, Deserialize, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct CardSignInRequest {
    /// The secret in the QR code
    pub token: String,
}

/// The signed-in student.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentMe {
    /// The student's id
    pub id: StudentId,
    /// First name, with a last initial when two match
    pub name: String,
    /// Which character they have
    pub character: i16,
    /// The class's name
    pub class_name: String,
    /// How old the class is
    pub age_range: ClassAgeRange,
}

/// Who is signed in, if anyone. Not being signed in isn't an error: most visitors to `/kids` only
/// have a play code.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentMeResponse {
    /// The student
    pub student: Option<StudentMe>,
}

make_path_parts!(EntryCodePath => "/v1/kids/code");
make_path_parts!(StudentSignInPath => "/v1/kids/session");
make_path_parts!(CardSignInPath => "/v1/kids/session/card");
make_path_parts!(StudentMePath => "/v1/kids/session");
make_path_parts!(StudentSignOutPath => "/v1/kids/session");

make_path_parts!(StudentGivenPath => "/v1/kids/given");

/// The JIGs a student's teacher gave their class, newest first.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentGivenResponse {
    /// Only the ones that can be played now
    pub jigs: Vec<StudentGivenJig>,
}

/// A JIG from the teacher, as the student sees it.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentGivenJig {
    /// The ID to play it with
    pub id: GivenJigId,
    /// The JIG's name
    pub title: String,
    /// The JIG's picture
    pub jig: GivenJigPreview,
    /// The code that plays it, for "I have a JIG code"
    pub code: Option<JigCode>,
    /// What the teacher wrote. Empty when there is nothing.
    pub instructions: String,
    /// The teacher's recording of what to do
    #[serde(default)]
    pub instructions_audio: Option<AudioId>,
    /// Whether this student finished it
    pub played: bool,
}

make_path_parts!(StudentGivenPlayPath => "/v1/kids/given/{}/play" => GivenJigId);

/// Carries a [pass](StudentJigPlay::url) to a student's JIG. The player sends it with every request.
pub const JIG_PASS_HEADER: &str = "x-jig-pass";

/// Longest name for a student's JIG, in characters
pub const MAX_STUDENT_JIG_TITLE_CHARS: usize = 60;

/// Where a student's JIG is on its way to being shared.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
#[repr(i16)]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
pub enum StudentJigState {
    /// Only the student can see it
    Draft = 0,
    /// Shown to the teacher
    Submitted = 1,
    /// Approved by the teacher, so the student has a family link
    Approved = 2,
}

/// A JIG a student made, in their list.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentJigSummary {
    /// The JIG
    pub id: JigId,
    /// What the student called it
    pub title: String,
    /// Which activity it is. This never changes.
    pub kind: ModuleKind,
    /// Who can see it
    pub state: StudentJigState,
    /// Whether it can be played, and shown to the teacher
    pub complete: bool,
    /// When it was last saved
    pub updated_at: DateTime<Utc>,
    /// What the teacher said about it, in the order they said it
    #[serde(default)]
    pub feedback: Vec<StudentJigFeedback>,
    /// Opens it for the family, while it's approved and the link hasn't run out
    #[serde(default)]
    pub family_token: Option<FamilyToken>,
}

wrap_uuid! {
    /// The secret in a family link. New with every approval.
    pub struct FamilyToken
}

wrap_uuid! {
    /// One thing a teacher said about a student's JIG.
    pub struct FeedbackId
}

/// The stickers a teacher can give.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[serde(rename_all = "camelCase")]
#[repr(i16)]
pub enum FeedbackSticker {
    /// Love it
    LoveIt = 0,
    /// Star work
    StarWork = 1,
    /// Correct
    Correct = 2,
    /// Good job
    GoodJob = 3,
    /// Bravo
    Bravo = 4,
    /// Keep working on it
    KeepWorking = 5,
}

impl FeedbackSticker {
    /// Every sticker, in the order they're shown.
    pub const ALL: [Self; 6] = [
        Self::LoveIt,
        Self::StarWork,
        Self::Correct,
        Self::GoodJob,
        Self::Bravo,
        Self::KeepWorking,
    ];

    /// What it says
    pub const fn label(self) -> &'static str {
        match self {
            Self::LoveIt => "Love it",
            Self::StarWork => "Star work",
            Self::Correct => "Correct",
            Self::GoodJob => "Good job",
            Self::Bravo => "Bravo",
            Self::KeepWorking => "Keep working on it",
        }
    }
}

/// What a teacher said about a student's JIG: a sticker, a comment or both.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentJigFeedback {
    /// The ID
    pub id: FeedbackId,
    /// The sticker
    pub sticker: Option<FeedbackSticker>,
    /// The comment. Empty when there is only a sticker.
    pub comment: String,
    /// When the teacher said it
    pub created_at: DateTime<Utc>,
}

/// Longest comment, in characters
pub const MAX_FEEDBACK_CHARS: usize = 600;

/// The comment without spaces around it, or `None` if it's too long or there's nothing to say.
pub fn validate_feedback(sticker: Option<FeedbackSticker>, comment: &str) -> Option<String> {
    let comment = comment.trim();
    (comment.chars().count() <= MAX_FEEDBACK_CHARS && (sticker.is_some() || !comment.is_empty()))
        .then(|| comment.to_owned())
}

/// Say something about a student's JIG.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct FeedbackRequest {
    /// The sticker
    pub sticker: Option<FeedbackSticker>,
    /// The comment, up to [`MAX_FEEDBACK_CHARS`]. Needed when there's no sticker.
    pub comment: String,
}

/// A JIG that a student showed their teacher.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ClassCreation {
    /// The JIG
    pub id: JigId,
    /// Who made it
    pub student_id: StudentId,
    /// What the student called it
    pub title: String,
    /// Which activity it is
    pub kind: ModuleKind,
    /// Submitted or approved, never a draft
    pub state: StudentJigState,
    /// When the student showed it
    pub shown_at: DateTime<Utc>,
    /// The student changed it after it was approved, which closed the family link
    #[serde(default)]
    pub changed: bool,
    /// What the teacher said about it, in the order they said it
    pub feedback: Vec<StudentJigFeedback>,
    /// Opens it for the family, while it's approved and the link hasn't run out
    pub family_token: Option<FamilyToken>,
}

/// The JIGs a class's students showed their teacher, the last one shown first.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ClassCreationListResponse {
    /// The JIGs
    pub creations: Vec<ClassCreation>,
}

/// Approve a student's JIG.
#[derive(Serialize, Deserialize, Clone, Copy, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ApproveCreationRequest {
    /// The version the teacher played, from [`StudentJigPlay`]
    pub version: i32,
}

/// Open a family link. The token is in the body so that it stays out of server logs.
#[derive(Serialize, Deserialize, Clone, Copy, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct FamilyLinkRequest {
    /// The secret from the link
    pub token: FamilyToken,
}

/// Everything the family page gets. Never add the surname, class, school or teacher.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct FamilyJig {
    /// The JIG
    pub id: JigId,
    /// What the student called it
    pub title: String,
    /// The student's first name
    pub first_name: String,
    /// What the student wrote and said about what to do
    #[serde(default)]
    pub instructions: Option<ModuleAssist>,
    /// The player's address, with a pass: see [`StudentJigPlay`]
    pub play_url: String,
}

/// Where an activity that students can make keeps what people are told to do.
pub fn instructions_mut(body: &mut ModuleBody) -> Option<&mut ModuleAssist> {
    macro_rules! base {
        ($data:ident) => {
            &mut $data.content.as_mut()?.base.instructions
        };
    }
    Some(match body {
        ModuleBody::Flashcards(data) => base!(data),
        ModuleBody::Matching(data) => base!(data),
        ModuleBody::MemoryGame(data) => base!(data),
        ModuleBody::CardQuiz(data) => base!(data),
        ModuleBody::Poster(data) => base!(data),
        ModuleBody::TappingBoard(data) => base!(data),
        ModuleBody::FindAnswer(data) => base!(data),
        ModuleBody::WordPuzzles(data) => base!(data),
        ModuleBody::Tracing(data) => base!(data),
        ModuleBody::DragDrop(data) => &mut data.content.as_mut()?.instructions,
        _ => return None,
    })
}

/// Fewest things to drag in a student's Drag & Drop
pub const MIN_STUDENT_DRAG_THINGS: usize = 2;

/// Whether a student can show this activity to their teacher: the same rules as in the studio.
/// Some of the modules' own `is_complete` say yes to an empty one, because the full studio has
/// other ways to stop a teacher.
pub fn is_finished(body: &ModuleBody) -> bool {
    let picture = |backgrounds: &Backgrounds| backgrounds.layer_1.is_some();
    let says = |text: &str, audio: &Option<Audio>| !text.trim().is_empty() || audio.is_some();
    body.is_complete()
        && match body {
            ModuleBody::Poster(data) => data.content.as_ref().is_some_and(|content| {
                let words = content.base.stickers.iter().any(|sticker| {
                    matches!(sticker, Sticker::Text(text)
                        if extract_rich_text(&text.value).is_some())
                });
                picture(&content.base.backgrounds) && (words || content.audio.is_some())
            }),
            ModuleBody::TappingBoard(data) => data.content.as_ref().is_some_and(|content| {
                picture(&content.base.backgrounds)
                    && !content.traces.is_empty()
                    && content
                        .traces
                        .iter()
                        .all(|trace| says(trace.text.as_deref().unwrap_or(""), &trace.audio))
            }),
            ModuleBody::FindAnswer(data) => data.content.as_ref().is_some_and(|content| {
                picture(&content.base.backgrounds)
                    && content
                        .questions
                        .iter()
                        .all(|question| says(&question.question_text, &question.question_audio))
            }),
            ModuleBody::DragDrop(data) => data.content.as_ref().is_some_and(|content| {
                picture(&content.backgrounds)
                    && content.item_targets.len() >= MIN_STUDENT_DRAG_THINGS
            }),
            _ => true,
        }
}

/// A JIG a student made, to go on working on it.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentJig {
    /// The JIG
    #[serde(flatten)]
    pub summary: StudentJigSummary,
    /// The activity
    pub body: ModuleBody,
}

/// The JIGs a student made, the last one they worked on first.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentJigListResponse {
    /// The JIGs
    pub jigs: Vec<StudentJigSummary>,
    /// The activities the class can make
    #[serde(default)]
    pub modules: Vec<ModuleKind>,
    /// Whether the student can make another JIG. Not when the teacher's plan has no room for it.
    #[serde(default)]
    pub can_create: bool,
}

/// What to look for
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentPictureQuery {
    /// The words the student typed
    pub q: String,
    /// Which page of Jigzi's pictures, from 0. The web has only one.
    #[serde(default)]
    pub page: u32,
}

/// Pictures that can go straight into a JIG.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentPicturesResponse {
    /// The pictures
    pub pictures: Vec<Image>,
    /// How many pages there are
    #[serde(default)]
    pub pages: u32,
}

/// Create or save a student's JIG. Saving makes it a draft again.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentJigSaveRequest {
    /// What the student called it
    pub title: String,
    /// The activity
    pub body: ModuleBody,
}

/// Opens a student's JIG in the player.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentJigPlay {
    /// The player's address, ending in `#pass=`. The pass is after the `#` so that it stays out of
    /// server logs. It stops working when the viewer may no longer see the JIG.
    pub url: String,
    /// Which version of the JIG this is
    pub version: i32,
}

/// A student JIG's name without spaces around it, or `None` if it's empty or too long.
pub fn validate_jig_title(title: &str) -> Option<String> {
    let title = title.trim();
    (1..=MAX_STUDENT_JIG_TITLE_CHARS)
        .contains(&title.chars().count())
        .then(|| title.to_string())
}

make_path_parts!(FamilyLinkPath => "/v1/family");
make_path_parts!(StudentPicturesPath => "/v1/kids/pictures");
make_path_parts!(StudentLibraryPicturesPath => "/v1/kids/pictures/library");
make_path_parts!(StudentRecordingsPath => "/v1/kids/recordings");
make_path_parts!(StudentJigsPath => "/v1/kids/jigs");
make_path_parts!(StudentJigPath => "/v1/kids/jigs/{}" => JigId);
make_path_parts!(StudentJigSubmitPath => "/v1/kids/jigs/{}/submit" => JigId);
make_path_parts!(StudentJigPlayPath => "/v1/kids/jigs/{}/play" => JigId);
make_path_parts!(StudentJigAdminPlayPath => "/v1/admin/student-jigs/{}/play" => JigId);
