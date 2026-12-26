//! Types for ClassMate: a teacher's classes (KidZones) and the students in them.

use crate::{
    api::endpoints::PathPart,
    domain::{
        audio::AudioId,
        jig::{codes::JigCode, JigId},
        module::{LiteModule, ModuleKind},
        student::FeedbackId,
        user::UserId,
        UpdateNullable,
    },
};
use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};
use std::fmt;

wrap_uuid! {
    /// Wrapper type around [`Uuid`](uuid::Uuid), represents the ID of a class.
    pub struct ClassId
}

wrap_uuid! {
    /// Wrapper type around [`Uuid`](uuid::Uuid), represents the ID of a student in a class.
    pub struct StudentId
}

/// Longest class name, in characters
pub const MAX_CLASS_NAME_CHARS: usize = 70;
/// Longest student name, in characters
pub const MAX_STUDENT_NAME_CHARS: usize = 60;
/// Most students in one class. Far below the 9,000 passwords a class can hand out.
pub const MAX_CLASS_STUDENTS: usize = 200;
/// How many student characters (monsters) there are
pub const STUDENT_CHARACTERS: i16 = 5;

/// Every module a student could ever be offered. Video, Embed and Custom Activity are not on the list.
pub const STUDENT_MODULES: [ModuleKind; 10] = [
    ModuleKind::Flashcards,
    ModuleKind::Matching,
    ModuleKind::Memory,
    ModuleKind::CardQuiz,
    ModuleKind::Poster,
    ModuleKind::TappingBoard,
    ModuleKind::FindAnswer,
    ModuleKind::DragDrop,
    ModuleKind::WordPuzzles,
    ModuleKind::Tracing,
];

/// The code students type at `/kids` to find their class. Always shown as six digits.
#[derive(Serialize, Deserialize, Copy, Clone, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[cfg_attr(feature = "backend", sqlx(transparent))]
pub struct ClassCode(pub i32);

impl fmt::Display for ClassCode {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{:06}", self.0)
    }
}

/// How old the students in a class are.
#[derive(Serialize, Deserialize, Copy, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[repr(i16)]
pub enum ClassAgeRange {
    /// Up to 6
    UpToSix = 0,
    /// 7 to 9
    SevenToNine = 1,
    /// 10 and over
    TenAndOver = 2,
}

impl ClassAgeRange {
    /// The modules a new class of this age starts with.
    pub fn default_modules(self) -> Vec<ModuleKind> {
        use ModuleKind::*;
        match self {
            Self::UpToSix => vec![Matching, Memory, Poster, TappingBoard, Tracing],
            Self::SevenToNine => vec![
                Flashcards,
                Matching,
                Memory,
                CardQuiz,
                Poster,
                TappingBoard,
                DragDrop,
                Tracing,
            ],
            Self::TenAndOver => STUDENT_MODULES.to_vec(),
        }
    }
}

/// Why a class or student was refused.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ClassValidationError {
    /// The class name is empty or too long
    ClassName,
    /// A student name is empty or too long
    StudentName,
    /// More students than a class can hold
    TooManyStudents,
    /// No modules, a repeated module, or one students can't use
    Modules,
    /// The instructions are too long
    Instructions,
}

impl fmt::Display for ClassValidationError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::ClassName => write!(
                f,
                "A class name needs 1 to {MAX_CLASS_NAME_CHARS} characters"
            ),
            Self::StudentName => {
                write!(
                    f,
                    "A student name needs 1 to {MAX_STUDENT_NAME_CHARS} characters"
                )
            }
            Self::TooManyStudents => write!(f, "A class can hold {MAX_CLASS_STUDENTS} students"),
            Self::Instructions => {
                write!(
                    f,
                    "Instructions can have {MAX_INSTRUCTIONS_CHARS} characters"
                )
            }
            Self::Modules => write!(f, "Choose at least one activity that students can use"),
        }
    }
}

fn validate_name(name: &str, max: usize) -> Option<String> {
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
    let chars = name.chars().count();
    (1..=max).contains(&chars).then_some(name)
}

/// The class name with its spaces tidied, or why it can't be used.
pub fn validate_class_name(name: &str) -> Result<String, ClassValidationError> {
    validate_name(name, MAX_CLASS_NAME_CHARS).ok_or(ClassValidationError::ClassName)
}

/// The student name with its spaces tidied, or why it can't be used.
pub fn validate_student_name(name: &str) -> Result<String, ClassValidationError> {
    validate_name(name, MAX_STUDENT_NAME_CHARS).ok_or(ClassValidationError::StudentName)
}

/// Instructions for a JIG without the space around them. Line breaks stay.
pub fn validate_instructions(text: &str) -> Result<&str, ClassValidationError> {
    let text = text.trim();
    (text.chars().count() <= MAX_INSTRUCTIONS_CHARS)
        .then_some(text)
        .ok_or(ClassValidationError::Instructions)
}

/// Checks a class's module list: at least one, no repeats, and only [`STUDENT_MODULES`].
pub fn validate_modules(modules: &[ModuleKind]) -> Result<(), ClassValidationError> {
    let ok = !modules.is_empty()
        && modules
            .iter()
            .enumerate()
            .all(|(i, kind)| STUDENT_MODULES.contains(kind) && !modules[..i].contains(kind));
    ok.then_some(()).ok_or(ClassValidationError::Modules)
}

/// The first word of a student's name: all that classmates and families see of it.
pub fn first_name(name: &str) -> &str {
    name.split_whitespace().next().unwrap_or_default()
}

/// What classmates see on "Find your name": the first name, plus a last initial when another
/// student in the class has the same first name. `names` is the whole class, in order.
pub fn display_names(names: &[String]) -> Vec<String> {
    let firsts: Vec<&str> = names.iter().map(|name| first_name(name)).collect();
    names
        .iter()
        .zip(&firsts)
        .map(|(name, mine)| {
            let shared = firsts
                .iter()
                .filter(|other| other.to_lowercase() == mine.to_lowercase())
                .count()
                > 1;
            let initial = name
                .split_whitespace()
                .skip(1)
                .last()
                .and_then(|last| last.chars().next());
            match initial {
                Some(initial) if shared => format!("{mine} {initial}"),
                _ => mine.to_string(),
            }
        })
        .collect()
}

/// One class in the teacher's list.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ClassSummary {
    /// The class's id
    pub id: ClassId,
    /// Its name
    pub name: String,
    /// The code students type
    pub code: ClassCode,
    /// How old the students are
    pub age_range: ClassAgeRange,
    /// How many students it has
    pub student_count: u32,
    /// When it was archived, if it was
    pub archived_at: Option<DateTime<Utc>>,
    /// When it was made
    pub created_at: DateTime<Utc>,
}

/// A class with its students. Only its teacher ever gets this: it holds passwords.
#[derive(Serialize, Deserialize, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Class {
    /// The class itself
    #[serde(flatten)]
    pub summary: ClassSummary,
    /// What students can create next
    pub modules: Vec<ModuleKind>,
    /// The students, in card order
    pub students: Vec<Student>,
}

/// A student, as their teacher sees them.
// No `Debug`: the password and card token must not end up in a log line.
#[derive(Serialize, Deserialize, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Student {
    /// The student's id
    pub id: StudentId,
    /// Full name, seen only by the teacher
    pub name: String,
    /// Which character they have, `0..STUDENT_CHARACTERS`
    pub character: i16,
    /// The four-digit password on their card
    pub password: String,
    /// The secret in their card's QR code
    pub card_token: String,
}

/// List the signed-in teacher's classes.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ClassListResponse {
    /// Newest first, archived ones included
    pub classes: Vec<ClassSummary>,
}

/// Create a class.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ClassCreateRequest {
    /// Its name
    pub name: String,
    /// How old the students are
    pub age_range: ClassAgeRange,
    /// What students can create; the age range's own list when missing
    #[serde(default)]
    pub modules: Option<Vec<ModuleKind>>,
    /// Full names, in card order
    pub students: Vec<String>,
}

/// Change a class. Missing fields stay as they are.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ClassUpdateRequest {
    /// New name
    #[serde(default)]
    pub name: Option<String>,
    /// New age range. Resets the module list unless `modules` is given too.
    #[serde(default)]
    pub age_range: Option<ClassAgeRange>,
    /// New module list. JIGs already made stay.
    #[serde(default)]
    pub modules: Option<Vec<ModuleKind>>,
}

/// Add students to the end of a class.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentsAddRequest {
    /// Full names, in card order
    pub names: Vec<String>,
}

/// Rename a student.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct StudentUpdateRequest {
    /// New full name
    pub name: String,
}

/// Let a teacher use ClassMate before it opens to everyone, or stop them.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ClassEarlyAccessRequest {
    /// Whether the teacher can use ClassMate
    pub enabled: bool,
}

make_path_parts!(ClassEarlyAccessPath => "/v1/admin/users/{}/classmate" => UserId);
make_path_parts!(ClassListPath => "/v1/class");
make_path_parts!(ClassCreatePath => "/v1/class");
make_path_parts!(ClassGetPath => "/v1/class/{}" => ClassId);
make_path_parts!(ClassUpdatePath => "/v1/class/{}" => ClassId);
make_path_parts!(ClassDeletePath => "/v1/class/{}" => ClassId);
make_path_parts!(ClassArchivePath => "/v1/class/{}/archive" => ClassId);
make_path_parts!(StudentsAddPath => "/v1/class/{}/student" => ClassId);
make_path_parts!(StudentUpdatePath => "/v1/class/{}/student/{}" => ClassId, StudentId);
make_path_parts!(StudentDeletePath => "/v1/class/{}/student/{}" => ClassId, StudentId);
make_path_parts!(StudentNewPasswordPath => "/v1/class/{}/student/{}/password" => ClassId, StudentId);

wrap_uuid! {
    /// Wrapper type around [`Uuid`](uuid::Uuid), represents the ID of a JIG given to a class.
    pub struct GivenJigId
}

/// Longest written instructions for a JIG, in characters
pub const MAX_INSTRUCTIONS_CHARS: usize = 400;

/// A JIG the teacher gave to a class.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct GivenJig {
    /// The ID of this giving, not of the JIG
    pub id: GivenJigId,
    /// The JIG's name
    pub title: String,
    /// The JIG, or `None` once it's deleted, unpublished or blocked. Students don't see it then.
    pub jig: Option<GivenJigPreview>,
    /// The code that plays this JIG for anyone who types it at `/kids`
    pub code: Option<JigCode>,
    /// When the code runs out
    pub code_expires_at: Option<DateTime<Utc>>,
    /// What the teacher wrote for the students. Empty when there is nothing.
    pub instructions: String,
    /// The same, said by the teacher
    #[serde(default)]
    pub instructions_audio: Option<AudioId>,
    /// How many of the class's students finished it
    pub played_count: u32,
}

/// Enough of a JIG to show its picture.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct GivenJigPreview {
    /// The JIG's ID
    pub id: JigId,
    /// Its first activity
    pub module: Option<LiteModule>,
}

make_path_parts!(ClassGivenListPath => "/v1/class/{}/given" => ClassId);

/// The JIGs given to a class, newest first.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct GivenJigListResponse {
    /// The JIGs
    pub jigs: Vec<GivenJig>,
}

make_path_parts!(ClassGivePath => "/v1/class/{}/given" => ClassId);

/// Request to give a JIG to a class.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct GiveJigRequest {
    /// The teacher's own published JIG, or any public one
    pub jig_id: JigId,
}

make_path_parts!(ClassGivenUpdatePath => "/v1/class/{}/given/{}" => ClassId, GivenJigId);

/// Request to change the instructions for a given JIG.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct GivenJigUpdateRequest {
    /// The new instructions, up to [`MAX_INSTRUCTIONS_CHARS`]. Empty removes them.
    pub instructions: String,
    /// A recording of them, in the `user` library. Left out, it stays as it is.
    #[serde(default, skip_serializing_if = "UpdateNullable::is_keep")]
    pub instructions_audio: UpdateNullable<AudioId>,
}

make_path_parts!(ClassTakeBackPath => "/v1/class/{}/given/{}" => ClassId, GivenJigId);

make_path_parts!(ClassGivenNewCodePath => "/v1/class/{}/given/{}/code" => ClassId, GivenJigId);

#[cfg(test)]
mod tests {
    use super::*;

    fn names(names: &[&str]) -> Vec<String> {
        names.iter().map(|name| name.to_string()).collect()
    }

    #[test]
    fn display_names_hide_surnames() {
        assert_eq!(
            display_names(&names(&[
                "Noa Barzilay",
                "Noa Adler",
                "Daniel Peretz",
                "Maya"
            ])),
            names(&["Noa B", "Noa A", "Daniel", "Maya"])
        );
        assert_eq!(
            display_names(&names(&["נועה ברזילי", "נועה אדלר", "דוד כהן"])),
            names(&["נועה ב", "נועה א", "דוד"])
        );
        // No surname to take an initial from
        assert_eq!(
            display_names(&names(&["Noa", "noa Levi"])),
            names(&["Noa", "noa L"])
        );
    }

    #[test]
    fn age_ranges_offer_only_student_modules() {
        for age in [
            ClassAgeRange::UpToSix,
            ClassAgeRange::SevenToNine,
            ClassAgeRange::TenAndOver,
        ] {
            assert_eq!(validate_modules(&age.default_modules()), Ok(()));
        }
    }

    #[test]
    fn modules_students_cannot_use_are_refused() {
        for kind in [ModuleKind::Video, ModuleKind::Embed, ModuleKind::Cover] {
            assert!(validate_modules(&[ModuleKind::Matching, kind]).is_err());
        }
        assert!(validate_modules(&[]).is_err());
        assert!(validate_modules(&[ModuleKind::Memory, ModuleKind::Memory]).is_err());
    }

    #[test]
    fn names_are_tidied_and_limited() {
        assert_eq!(
            validate_student_name("  Noa   Barzilay ").unwrap(),
            "Noa Barzilay"
        );
        assert!(validate_student_name("   ").is_err());
        assert!(validate_class_name(&"א".repeat(MAX_CLASS_NAME_CHARS)).is_ok());
        assert!(validate_class_name(&"א".repeat(MAX_CLASS_NAME_CHARS + 1)).is_err());
    }

    #[test]
    fn codes_always_show_six_digits() {
        assert_eq!(ClassCode(4518).to_string(), "004518");
    }
}

make_path_parts!(ClassCreationsPath => "/v1/class/{}/creations" => ClassId);
make_path_parts!(ClassCreationPath => "/v1/class/{}/creations/{}" => ClassId, JigId);
make_path_parts!(ClassCreationApprovePath => "/v1/class/{}/creations/{}/approve" => ClassId, JigId);
make_path_parts!(ClassCreationStopSharingPath => "/v1/class/{}/creations/{}/stop-sharing" => ClassId, JigId);
make_path_parts!(ClassCreationFeedbackPath => "/v1/class/{}/creations/{}/feedback" => ClassId, JigId);
make_path_parts!(ClassCreationFeedbackItemPath => "/v1/class/{}/creations/{}/feedback/{}" => ClassId, JigId, FeedbackId);
make_path_parts!(ClassCreationPlayPath => "/v1/class/{}/creations/{}/play" => ClassId, JigId);
