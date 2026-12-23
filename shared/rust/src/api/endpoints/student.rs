//! Routes for KidZone: students signing in at `/kids`.
//!
//! Students have a session cookie of their own. A teacher's session doesn't work here, and a
//! student's doesn't work anywhere else.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::jig::codes::instance::PlayerSessionInstanceResponse,
    domain::student::{
        CardSignInPath, CardSignInRequest, EntryCodePath, EntryCodeRequest, EntryCodeResponse,
        StudentGivenPath, StudentGivenPlayPath, StudentGivenResponse, StudentMe, StudentMePath,
        StudentMeResponse, StudentSignInPath, StudentSignInRequest, StudentSignOutPath,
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
