//! Calls to the ClassMate API, with its refusals turned into something the screens can show.

use shared::{
    api::endpoints::{class, jig},
    domain::{
        asset::{DraftOrLive, PrivacyLevel, UserOrMe},
        audio::AudioId,
        class::{
            Class, ClassArchivePath, ClassCreatePath, ClassCreateRequest, ClassCreationApprovePath,
            ClassCreationFeedbackItemPath, ClassCreationFeedbackPath, ClassCreationPath,
            ClassCreationPlayPath, ClassCreationStopSharingPath, ClassCreationsPath,
            ClassDeletePath, ClassGetPath, ClassGivePath, ClassGivenListPath,
            ClassGivenNewCodePath, ClassGivenUpdatePath, ClassId, ClassListPath, ClassSummary,
            ClassTakeBackPath, ClassUpdatePath, ClassUpdateRequest, GiveJigRequest, GivenJig,
            GivenJigId, GivenJigUpdateRequest, Student, StudentDeletePath, StudentId,
            StudentNewPasswordPath, StudentUpdatePath, StudentUpdateRequest, StudentsAddPath,
            StudentsAddRequest,
        },
        jig::{JigBrowsePath, JigBrowseQuery, JigId, JigResponse, JigSearchPath, JigSearchQuery},
        student::{
            ApproveCreationRequest, ClassCreation, FeedbackId, FeedbackRequest, StudentJigPlay,
        },
    },
};
use utils::prelude::ApiEndpointExt;

use super::give::Source;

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
    /// The student changed the JIG since the teacher played it
    Changed,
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
            412 => Self::Changed,
            _ => Self::Failed,
        }
    }

    pub fn message(self) -> &'static str {
        match self {
            Self::Pro => "KidZones are part of the Pro plan. Upgrade to add classes and students.",
            Self::NotAvailable => "ClassMate isn’t open for your account yet.",
            Self::NotFound => "We couldn’t find that KidZone. It may have been deleted.",
            Self::Archived => "This KidZone is archived, so it can’t be changed.",
            Self::Changed => "That changed in the meantime. Try again.",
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

pub async fn given(id: ClassId) -> Result<Vec<GivenJig>> {
    call!(class::ListGiven, ClassGivenListPath(id), None).map(|res| res.jigs)
}

pub async fn give(id: ClassId, jig_id: JigId) -> Result<GivenJig> {
    call!(
        class::Give,
        ClassGivePath(id),
        Some(GiveJigRequest { jig_id })
    )
}

pub async fn set_instructions(
    id: ClassId,
    given: GivenJigId,
    instructions: String,
    audio: Option<AudioId>,
) -> Result<()> {
    let req = GivenJigUpdateRequest {
        instructions,
        instructions_audio: audio.into(),
    };
    call!(
        class::UpdateGiven,
        ClassGivenUpdatePath(id, given),
        Some(req)
    )
}

pub async fn take_back(id: ClassId, given: GivenJigId) -> Result<()> {
    call!(class::TakeBack, ClassTakeBackPath(id, given), None)
}

pub async fn new_given_code(id: ClassId, given: GivenJigId) -> Result<GivenJig> {
    call!(class::NewGivenCode, ClassGivenNewCodePath(id, given), None)
}

pub async fn creations(id: ClassId) -> Result<Vec<ClassCreation>> {
    call!(class::ListCreations, ClassCreationsPath(id), None).map(|res| res.creations)
}

pub async fn play_creation(id: ClassId, jig: JigId) -> Result<StudentJigPlay> {
    call!(class::PlayCreation, ClassCreationPlayPath(id, jig), None)
}

pub async fn approve_creation(id: ClassId, jig: JigId, version: i32) -> Result<()> {
    let req = ApproveCreationRequest { version };
    call!(
        class::ApproveCreation,
        ClassCreationApprovePath(id, jig),
        Some(req)
    )
}

pub async fn stop_sharing(id: ClassId, jig: JigId) -> Result<()> {
    call!(
        class::StopSharing,
        ClassCreationStopSharingPath(id, jig),
        None
    )
}

pub async fn delete_creation(id: ClassId, jig: JigId) -> Result<()> {
    call!(class::DeleteCreation, ClassCreationPath(id, jig), None)
}

pub async fn add_feedback(id: ClassId, jig: JigId, req: FeedbackRequest) -> Result<()> {
    call!(
        class::AddFeedback,
        ClassCreationFeedbackPath(id, jig),
        Some(req)
    )
    .map(|_| ())
}

pub async fn delete_feedback(id: ClassId, jig: JigId, feedback: FeedbackId) -> Result<()> {
    call!(
        class::DeleteFeedback,
        ClassCreationFeedbackItemPath(id, jig, feedback),
        None
    )
}

/// A page of published JIGs, and how many pages there are.
pub async fn find_jigs(source: Source, q: String, page: u32) -> Result<(Vec<JigResponse>, u32)> {
    if source.is_mine() && q.is_empty() {
        // Newest first. Like the search, it lists a JIG once it has been synced after publishing.
        let req = JigBrowseQuery {
            is_published: Some(true),
            author_id: Some(UserOrMe::Me),
            draft_or_live: Some(DraftOrLive::Live),
            page: Some(page),
            ..Default::default()
        };
        return jig::Browse::api_with_auth(JigBrowsePath(), Some(req))
            .await
            .map(|res| (res.jigs, res.pages))
            .map_err(|_| Refusal::Failed);
    }
    let mut req = JigSearchQuery {
        q,
        page: Some(page),
        is_published: Some(true),
        ..Default::default()
    };
    if source.is_mine() {
        req.author_id = Some(UserOrMe::Me);
    } else {
        req.privacy_level = vec![PrivacyLevel::Public];
        req.blocked = Some(false);
    }
    jig::Search::api_with_auth(JigSearchPath(), Some(req))
        .await
        .map(|res| (res.jigs, res.pages))
        .map_err(|_| Refusal::Failed)
}
