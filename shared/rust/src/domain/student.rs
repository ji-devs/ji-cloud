//! Types for KidZone: students signing in to their class at `/kids`.

use crate::{
    api::endpoints::PathPart,
    config::RemoteTarget,
    domain::{
        class::{ClassAgeRange, GivenJigId, GivenJigPreview, StudentId},
        jig::codes::JigCode,
    },
};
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
