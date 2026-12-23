//! Calls to the KidZone API. The student's session is a cookie the browser keeps, so requests go
//! out "with credentials". None of these may use the plain helpers: those send a 401 to the
//! teachers' sign-in page.

use shared::{
    api::endpoints::student,
    domain::{
        class::{GivenJigId, StudentId},
        jig::codes::instance::PlayerSessionInstanceResponse,
        student::{
            CardSignInPath, CardSignInRequest, EntryCodePath, EntryCodeRequest, EntryCodeResponse,
            StudentGivenJig, StudentGivenPath, StudentGivenPlayPath, StudentMe, StudentMePath,
            StudentSignInPath, StudentSignInRequest, StudentSignOutPath,
        },
    },
};
use utils::prelude::ApiEndpointExt;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Refusal {
    /// Wrong code, password or card, or signed out
    Wrong,
    /// Too many wrong passwords for this student
    StudentWait,
    /// Too many wrong tries from this network
    NetworkWait,
    /// Anything else, including being offline
    Failed,
}

type Result<T> = std::result::Result<T, Refusal>;

macro_rules! call {
    ($endpoint:ty, $path:expr, $req:expr) => {{
        let (res, status) = <$endpoint>::api_no_auth_with_credentials_status($path, $req).await;
        res.map_err(|_| match status {
            401 | 403 | 404 => Refusal::Wrong,
            423 => Refusal::StudentWait,
            429 => Refusal::NetworkWait,
            _ => Refusal::Failed,
        })
    }};
}

pub async fn enter(code: i32) -> Result<EntryCodeResponse> {
    call!(
        student::EntryCode,
        EntryCodePath(),
        Some(EntryCodeRequest { code })
    )
}

pub async fn sign_in(code: i32, student: StudentId, password: String) -> Result<StudentMe> {
    let req = StudentSignInRequest {
        code,
        student,
        password,
    };
    call!(student::SignIn, StudentSignInPath(), Some(req))
}

pub async fn sign_in_with_card(token: String) -> Result<StudentMe> {
    let req = CardSignInRequest { token };
    call!(student::CardSignIn, CardSignInPath(), Some(req))
}

pub async fn me() -> Result<Option<StudentMe>> {
    call!(student::Me, StudentMePath(), None).map(|res| res.student)
}

pub async fn sign_out() -> Result<()> {
    call!(student::SignOut, StudentSignOutPath(), None)
}

/// The JIGs from the teacher
pub async fn given() -> Result<Vec<StudentGivenJig>> {
    call!(student::ListGiven, StudentGivenPath(), None).map(|res| res.jigs)
}

pub async fn play_given(id: GivenJigId) -> Result<PlayerSessionInstanceResponse> {
    call!(student::PlayGiven, StudentGivenPlayPath(id), None)
}
