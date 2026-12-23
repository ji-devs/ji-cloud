//! Types for KidZone: students signing in to their class at `/kids`.

use crate::{
    api::endpoints::PathPart,
    config::RemoteTarget,
    domain::{
        class::{ClassAgeRange, GivenJigId, GivenJigPreview, StudentId},
        jig::{codes::JigCode, JigId},
        module::{body::Image, ModuleBody, ModuleKind},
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
#[serde(rename_all = "camelCase")]
pub struct EntryCodeRequest {
    /// The six digits, as a number
    pub code: i32,
}

/// What a code typed at `/kids` opens.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum EntryCodeResponse {
    /// A class, where the student finds their name
    Class(ClassDoor),
    /// A play code, which plays as it always has
    PlayCode,
}

/// All that someone with only a class code can see.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ClassDoor {
    /// The class's name
    pub name: String,
    /// Its students, in class order
    pub students: Vec<StudentAtDoor>,
}

/// A student on "Find your name". Never the full name.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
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
#[serde(rename_all = "camelCase")]
pub struct CardSignInRequest {
    /// The secret in the QR code
    pub token: String,
}

/// The signed-in student.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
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
#[serde(rename_all = "camelCase")]
pub struct StudentGivenResponse {
    /// Only the ones that can be played now
    pub jigs: Vec<StudentGivenJig>,
}

/// A JIG from the teacher, as the student sees it.
#[derive(Serialize, Deserialize, Clone, Debug)]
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
}

/// A JIG a student made, to go on working on it.
#[derive(Serialize, Deserialize, Clone, Debug)]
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
#[serde(rename_all = "camelCase")]
pub struct StudentPictureQuery {
    /// The words the student typed
    pub q: String,
}

/// Pictures that can go straight into a JIG.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct StudentPicturesResponse {
    /// The pictures
    pub pictures: Vec<Image>,
}

/// Copies a picture from the web search into Jigzi.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct StudentWebPictureRequest {
    /// The picture's address, as the search gave it
    pub url: url::Url,
}

/// Create or save a student's JIG. Saving makes it a draft again.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct StudentJigSaveRequest {
    /// What the student called it
    pub title: String,
    /// The activity
    pub body: ModuleBody,
}

/// Opens a student's JIG in the player.
#[derive(Serialize, Deserialize, Clone, Debug)]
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

make_path_parts!(StudentPicturesPath => "/v1/kids/pictures");
make_path_parts!(StudentLibraryPicturesPath => "/v1/kids/pictures/library");
make_path_parts!(StudentWebPicturesPath => "/v1/kids/pictures/web");
make_path_parts!(StudentJigsPath => "/v1/kids/jigs");
make_path_parts!(StudentJigPath => "/v1/kids/jigs/{}" => JigId);
make_path_parts!(StudentJigSubmitPath => "/v1/kids/jigs/{}/submit" => JigId);
make_path_parts!(StudentJigPlayPath => "/v1/kids/jigs/{}/play" => JigId);
make_path_parts!(StudentJigAdminPlayPath => "/v1/admin/student-jigs/{}/play" => JigId);
