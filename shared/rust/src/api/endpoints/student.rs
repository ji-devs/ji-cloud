//! Routes for KidZone: students signing in at `/kids`.
//!
//! Students have a session cookie of their own. A teacher's session doesn't work here, and a
//! student's doesn't work anywhere else.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::jig::{codes::instance::PlayerSessionInstanceResponse, JigId},
    domain::student::{
        CardSignInPath, CardSignInRequest, EntryCodePath, EntryCodeRequest, EntryCodeResponse,
        FamilyJig, FamilyLinkPath, FamilyLinkRequest, StudentGivenPath, StudentGivenPlayPath,
        StudentGivenResponse, StudentJig, StudentJigAdminPlayPath, StudentJigListResponse,
        StudentJigPath, StudentJigPlay, StudentJigPlayPath, StudentJigSaveRequest,
        StudentJigSubmitPath, StudentJigsPath, StudentLibraryPicturesPath, StudentMe,
        StudentMePath, StudentMeResponse, StudentPictureQuery, StudentPicturesPath,
        StudentPicturesResponse, StudentRecordingsPath, StudentSignInPath, StudentSignInRequest,
        StudentSignOutPath, StudentWebPictureRequest, StudentWebPicturesPath,
    },
    domain::{
        module::body::{Audio, Image},
        search::WebImageSearchResponse,
        CreateResponse,
    },
    error::EmptyError,
};

macro_rules! endpoint {
    ($(#[$doc:meta])* $name:ident, $method:ident, $path:ty, $req:ty => $res:ty) => {
        $(#[$doc])*
        pub struct $name;
        impl ApiEndpoint for $name {
            type Path = $path;
            type Req = $req;
            type Res = $res;
            type Err = EmptyError;
            const METHOD: Method = Method::$method;
        }
    };
}

endpoint!(
    /// What a six-digit code opens: a class or a play code. 404 for neither, 429 after too many
    /// wrong codes from one network.
    EntryCode, Post, EntryCodePath, EntryCodeRequest => EntryCodeResponse
);
endpoint!(
    /// Sign in with a password. 401 for a wrong one, 423 when the student has to wait, 429
    /// when the network does.
    SignIn, Post, StudentSignInPath, StudentSignInRequest => StudentMe
);
endpoint!(
    /// Sign in with a card's QR code. 401 when it no longer works.
    CardSignIn, Post, CardSignInPath, CardSignInRequest => StudentMe
);
endpoint!(
    /// The signed-in student, if there is one.
    Me, Get, StudentMePath, () => StudentMeResponse
);
endpoint!(
    /// Sign out.
    SignOut, Delete, StudentSignOutPath, () => ()
);
endpoint!(
    /// The JIGs from the student's teacher.
    ListGiven, Get, StudentGivenPath, () => StudentGivenResponse
);
endpoint!(
    /// Start playing a JIG from the teacher. Finishing it is recorded for the signed-in student.
    PlayGiven, Post, StudentGivenPlayPath, () => PlayerSessionInstanceResponse
);
endpoint!(
    /// The JIGs the student made.
    ListJigs, Get, StudentJigsPath, () => StudentJigListResponse
);
endpoint!(
    /// Make a JIG. 403 when the class doesn't have this activity, 402 when the teacher's plan has
    /// no room for more JIGs.
    CreateJig, Post, StudentJigsPath, StudentJigSaveRequest => CreateResponse<JigId>
);
endpoint!(
    /// One JIG, to go on working on it.
    GetJig, Get, StudentJigPath, () => StudentJig
);
endpoint!(
    /// Save a JIG. It becomes a draft again.
    SaveJig, Put, StudentJigPath, StudentJigSaveRequest => ()
);
endpoint!(
    /// Delete a JIG.
    DeleteJig, Delete, StudentJigPath, () => ()
);
endpoint!(
    /// Show a finished JIG to the teacher.
    SubmitJig, Post, StudentJigSubmitPath, () => ()
);
endpoint!(
    /// Play a JIG the student made.
    PlayJig, Post, StudentJigPlayPath, () => StudentJigPlay
);
endpoint!(
    /// Look at a JIG a student submitted, as a Jigzi admin. Recorded.
    AdminPlayJig, Post, StudentJigAdminPlayPath, () => StudentJigPlay
);
endpoint!(
    /// Add a picture of the student's own. The request body is the file.
    UploadPicture, Post, StudentPicturesPath, () => Image
);
endpoint!(
    /// Add a recording. The request body is the MP3 file.
    UploadRecording, Post, StudentRecordingsPath, () => Audio
);
endpoint!(
    /// Look for pictures in Jigzi's library.
    LibraryPictures, Get, StudentLibraryPicturesPath, StudentPictureQuery => StudentPicturesResponse
);
endpoint!(
    /// Look for pictures on the web. Only finds ones that are safe for children.
    WebPictures, Get, StudentWebPicturesPath, StudentPictureQuery => WebImageSearchResponse
);
endpoint!(
    /// Copy a picture from the web search into Jigzi.
    AddWebPicture, Post, StudentWebPicturesPath, StudentWebPictureRequest => Image
);
endpoint!(
    /// Open a family link. For anyone who has it.
    OpenFamilyLink, Post, FamilyLinkPath, FamilyLinkRequest => FamilyJig
);
