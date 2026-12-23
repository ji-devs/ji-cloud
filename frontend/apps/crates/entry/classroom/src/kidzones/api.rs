//! Calls to the ClassMate API, with its refusals turned into something the screens can show.

use shared::{
    api::endpoints::class,
    domain::class::{
        Class, ClassArchivePath, ClassCreatePath, ClassCreateRequest, ClassDeletePath,
        ClassGetPath, ClassId, ClassListPath, ClassSummary, ClassUpdatePath, ClassUpdateRequest,
        Student, StudentDeletePath, StudentId, StudentNewPasswordPath, StudentUpdatePath,
        StudentUpdateRequest, StudentsAddPath, StudentsAddRequest,
    },
};
use utils::prelude::ApiEndpointExt;

/// Why ClassMate said no.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Refusal {
    /// Needs the Pro plan
    Pro,
    /// No early access yet, or ClassMate is switched off on this server
    NotAvailable,
    /// Deleted, or not this teacher's
    NotFound,
    /// The class is archived
    Archived,
    /// Anything else, including being offline
    Failed,
}

impl Refusal {
    fn from_status(status: u16) -> Self {
        match status {
            402 => Self::Pro,
            403 | 501 => Self::NotAvailable,
            404 => Self::NotFound,
            409 => Self::Archived,
            _ => Self::Failed,
        }
    }

    pub fn message(self) -> &'static str {
        match self {
            Self::Pro => "KidZones are part of the Pro plan. Upgrade to add classes and students.",
            Self::NotAvailable => "ClassMate isn’t open for your account yet.",
            Self::NotFound => "We couldn’t find that KidZone. It may have been deleted.",
            Self::Archived => "This KidZone is archived, so it can’t be changed.",
            Self::Failed => "That didn’t work. Check your connection and try again.",
        }
    }
}

type Result<T> = std::result::Result<T, Refusal>;

macro_rules! call {
    ($endpoint:ty, $path:expr, $req:expr) => {{
        let (res, status) = <$endpoint>::api_with_auth_status($path, $req).await;
        res.map_err(|_| Refusal::from_status(status))
    }};
}

pub async fn list() -> Result<Vec<ClassSummary>> {
    call!(class::List, ClassListPath(), None).map(|res| res.classes)
}

pub async fn get(id: ClassId) -> Result<Class> {
    call!(class::Get, ClassGetPath(id), None)
}

pub async fn create(req: ClassCreateRequest) -> Result<Class> {
    call!(class::Create, ClassCreatePath(), Some(req))
}

pub async fn update(id: ClassId, req: ClassUpdateRequest) -> Result<()> {
    call!(class::Update, ClassUpdatePath(id), Some(req))
}

pub async fn archive(id: ClassId) -> Result<()> {
    call!(class::Archive, ClassArchivePath(id), None)
}

pub async fn delete(id: ClassId) -> Result<()> {
    call!(class::Delete, ClassDeletePath(id), None)
}

pub async fn add_students(id: ClassId, names: Vec<String>) -> Result<Class> {
    call!(
        class::AddStudents,
        StudentsAddPath(id),
        Some(StudentsAddRequest { names })
    )
}

pub async fn rename_student(id: ClassId, student: StudentId, name: String) -> Result<()> {
    let req = StudentUpdateRequest { name };
    call!(
        class::UpdateStudent,
        StudentUpdatePath(id, student),
        Some(req)
    )
}

pub async fn delete_student(id: ClassId, student: StudentId) -> Result<()> {
    call!(class::DeleteStudent, StudentDeletePath(id, student), None)
}

pub async fn new_password(id: ClassId, student: StudentId) -> Result<Student> {
    call!(
        class::NewPassword,
        StudentNewPasswordPath(id, student),
        None
    )
}
