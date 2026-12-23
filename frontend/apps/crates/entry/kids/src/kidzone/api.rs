//! Calls to the KidZone API. The student's session is a cookie the browser keeps, so requests go
//! out "with credentials". None of these may use the plain helpers: those send a 401 to the
//! teachers' sign-in page.

use shared::{
    api::{endpoints::student, ApiEndpoint, PathParts},
    domain::{
        class::{GivenJigId, StudentId},
        jig::{codes::instance::PlayerSessionInstanceResponse, JigId},
        module::body::{Audio, Image},
        search::WebImageSearchItem,
        student::{
            CardSignInPath, CardSignInRequest, EntryCodePath, EntryCodeRequest, EntryCodeResponse,
            FamilyJig, FamilyLinkPath, FamilyLinkRequest, FamilyToken, StudentGivenJig,
            StudentGivenPath, StudentGivenPlayPath, StudentJig, StudentJigListResponse,
            StudentJigPath, StudentJigPlay, StudentJigPlayPath, StudentJigSaveRequest,
            StudentJigSubmitPath, StudentJigsPath, StudentLibraryPicturesPath, StudentMe,
            StudentMePath, StudentPictureQuery, StudentPicturesPath, StudentRecordingsPath,
            StudentSignInPath, StudentSignInRequest, StudentSignOutPath, StudentWebPictureRequest,
            StudentWebPicturesPath,
        },
    },
};
use utils::{init::settings::SETTINGS, prelude::ApiEndpointExt, unwrap::UnwrapJiExt};
use wasm_bindgen::JsCast;
use wasm_bindgen_futures::JsFuture;
use web_sys::{Blob, RequestCredentials, RequestInit, Response};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Refusal {
    /// Wrong code, password or card, or signed out
    Wrong,
    /// Too many wrong passwords for this student
    StudentWait,
    /// Too many wrong tries from this network
    NetworkWait,
    /// The teacher's plan has no room for another JIG
    AskTeacher,
    /// The class doesn't have this activity
    ModuleOff,
    /// Not a picture, or far too large
    NotUsable,
    /// Anything else, including being offline
    Failed,
}

type Result<T> = std::result::Result<T, Refusal>;

macro_rules! call {
    ($endpoint:ty, $path:expr, $req:expr) => {{
        let (res, status) = <$endpoint>::api_no_auth_with_credentials_status($path, $req).await;
        res.map_err(|_| match status {
            401 | 404 => Refusal::Wrong,
            402 => Refusal::AskTeacher,
            403 => Refusal::ModuleOff,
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

/// The JIGs the student made, and what they can still make
pub async fn my_jigs() -> Result<StudentJigListResponse> {
    call!(student::ListJigs, StudentJigsPath(), None)
}

pub async fn get_jig(id: JigId) -> Result<StudentJig> {
    call!(student::GetJig, StudentJigPath(id), None)
}

pub async fn create_jig(req: StudentJigSaveRequest) -> Result<JigId> {
    call!(student::CreateJig, StudentJigsPath(), Some(req)).map(|res| res.id)
}

pub async fn save_jig(id: JigId, req: StudentJigSaveRequest) -> Result<()> {
    call!(student::SaveJig, StudentJigPath(id), Some(req))
}

pub async fn delete_jig(id: JigId) -> Result<()> {
    call!(student::DeleteJig, StudentJigPath(id), None)
}

pub async fn submit_jig(id: JigId) -> Result<()> {
    call!(student::SubmitJig, StudentJigSubmitPath(id), None)
}

pub async fn play_jig(id: JigId) -> Result<StudentJigPlay> {
    call!(student::PlayJig, StudentJigPlayPath(id), None)
}

pub async fn library_pictures(q: String) -> Result<Vec<Image>> {
    let query = StudentPictureQuery { q };
    call!(
        student::LibraryPictures,
        StudentLibraryPicturesPath(),
        Some(query)
    )
    .map(|res| res.pictures)
}

pub async fn web_pictures(q: String) -> Result<Vec<WebImageSearchItem>> {
    let query = StudentPictureQuery { q };
    call!(student::WebPictures, StudentWebPicturesPath(), Some(query)).map(|res| res.images)
}

pub async fn add_web_picture(url: url::Url) -> Result<Image> {
    let req = StudentWebPictureRequest { url };
    call!(student::AddWebPicture, StudentWebPicturesPath(), Some(req))
}

pub async fn upload_picture(picture: &Blob) -> Result<Image> {
    upload::<student::UploadPicture>(StudentPicturesPath(), picture).await
}

pub async fn upload_recording(recording: &Blob) -> Result<Audio> {
    upload::<student::UploadRecording>(StudentRecordingsPath(), recording).await
}

/// Sends a file as it is, which `call!` can't.
async fn upload<E: ApiEndpoint>(path: E::Path, file: &Blob) -> Result<E::Res> {
    let url = format!(
        "{}{}",
        SETTINGS.get().unwrap_ji().remote_target.api_url(),
        path.get_filled()
    );
    let options = RequestInit::new();
    options.set_method(E::METHOD.as_str());
    options.set_credentials(RequestCredentials::Include);
    options.set_body(file);
    let window = web_sys::window().ok_or(Refusal::Failed)?;
    let response: Response = JsFuture::from(window.fetch_with_str_and_init(&url, &options))
        .await
        .map_err(|_| Refusal::Failed)?
        .unchecked_into();
    match response.status() {
        201 => {}
        401 => return Err(Refusal::Wrong),
        400 | 413 | 422 => return Err(Refusal::NotUsable),
        _ => return Err(Refusal::Failed),
    }
    let text = response.text().map_err(|_| Refusal::Failed)?;
    JsFuture::from(text)
        .await
        .ok()
        .and_then(|text| serde_json::from_str(&text.as_string()?).ok())
        .ok_or(Refusal::Failed)
}

/// What a family link opens. `Wrong` when it's closed.
pub async fn family(token: FamilyToken) -> Result<FamilyJig> {
    call!(
        student::OpenFamilyLink,
        FamilyLinkPath(),
        Some(FamilyLinkRequest { token })
    )
}
