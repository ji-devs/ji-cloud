//! Reading a pasted list of student names.

use shared::domain::{
    class::{validate_student_name, ClassAgeRange, MAX_CLASS_STUDENTS, MAX_STUDENT_NAME_CHARS},
    module::ModuleKind,
};

pub struct Names {
    /// Tidied names, in the order they were typed
    pub names: Vec<String>,
    /// Why the list can't be saved yet
    pub problem: Option<String>,
    /// Something worth checking that doesn't stop the teacher
    pub note: Option<String>,
}

/// One name per line. `existing` are the names already in the class.
pub fn parse(text: &str, existing: &[String]) -> Names {
    let mut names = Vec::new();
    let mut problem = None;
    for line in text.lines().filter(|line| !line.trim().is_empty()) {
        match validate_student_name(line) {
            Ok(name) => names.push(name),
            Err(_) => {
                let start: String = line.trim().chars().take(20).collect();
                problem = Some(format!(
                    "“{start}…” is too long. A name can have up to {MAX_STUDENT_NAME_CHARS} letters."
                ));
            }
        }
    }
    if existing.len() + names.len() > MAX_CLASS_STUDENTS {
        problem = Some(format!(
            "A KidZone can have up to {MAX_CLASS_STUDENTS} students."
        ));
    }

    let duplicate = names.iter().enumerate().find(|(i, name)| {
        existing
            .iter()
            .chain(&names[..*i])
            .any(|other| other.to_lowercase() == name.to_lowercase())
    });
    let note = match (duplicate, names.len()) {
        (Some((_, name)), _) => Some(format!(
            "Two students are called {name}. Add something to tell them apart."
        )),
        (None, 0) => None,
        (None, 1) => Some("1 student".to_string()),
        (None, count) => Some(format!("{count} students")),
    };
    Names {
        names,
        problem,
        note,
    }
}

pub fn age_label(age: ClassAgeRange) -> &'static str {
    match age {
        ClassAgeRange::UpToSix => "Up to 6",
        ClassAgeRange::SevenToNine => "7 to 9",
        ClassAgeRange::TenAndOver => "10 and over",
    }
}

/// The names teachers know the activities by.
pub fn module_label(kind: ModuleKind) -> &'static str {
    match kind {
        ModuleKind::Flashcards => "Flashcards",
        ModuleKind::Matching => "Matching",
        ModuleKind::Memory => "Memory Game",
        ModuleKind::CardQuiz => "Multiple Choice",
        ModuleKind::Poster => "Talking Poster",
        ModuleKind::TappingBoard => "Listen & Learn",
        ModuleKind::FindAnswer => "Answer This",
        ModuleKind::DragDrop => "Drag & Drop",
        ModuleKind::WordPuzzles => "Word Puzzles",
        ModuleKind::Tracing => "Tracing",
        // Never offered to students
        _ => "",
    }
}
