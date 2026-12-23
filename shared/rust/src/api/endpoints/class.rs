//! Routes for ClassMate: a teacher's classes and their students.
//!
//! Every route needs a signed-in teacher with early access. A class that belongs to someone else
//! is reported as not found.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::class::{
        Class, ClassArchivePath, ClassCreatePath, ClassCreateRequest, ClassCreationApprovePath,
        ClassCreationFeedbackItemPath, ClassCreationFeedbackPath, ClassCreationPath,
        ClassCreationPlayPath, ClassCreationStopSharingPath, ClassCreationsPath, ClassDeletePath,
        ClassEarlyAccessPath, ClassEarlyAccessRequest, ClassGetPath, ClassGivePath,
        ClassGivenListPath, ClassGivenNewCodePath, ClassGivenUpdatePath, ClassListPath,
        ClassListResponse, ClassTakeBackPath, ClassUpdatePath, ClassUpdateRequest, GiveJigRequest,
        GivenJig, GivenJigListResponse, GivenJigUpdateRequest, Student, StudentDeletePath,
        StudentNewPasswordPath, StudentUpdatePath, StudentUpdateRequest, StudentsAddPath,
        StudentsAddRequest,
    },
    domain::student::{
        ApproveCreationRequest, ClassCreationListResponse, FeedbackRequest, StudentJigFeedback,
        StudentJigPlay,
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
    /// Turn early access to ClassMate on or off for a teacher. Admins only.
    SetEarlyAccess, Put, ClassEarlyAccessPath, ClassEarlyAccessRequest => ()
);
endpoint!(
    /// The teacher's classes, archived ones included.
    List, Get, ClassListPath, () => ClassListResponse
);
endpoint!(
    /// Create a class. Needs the Pro tier (402 without it).
    Create, Post, ClassCreatePath, ClassCreateRequest => Class
);
endpoint!(
    /// A class with its students, passwords and card tokens.
    Get, Get, ClassGetPath, () => Class
);
endpoint!(
    /// Change a class's name, age range or modules.
    Update, Patch, ClassUpdatePath, ClassUpdateRequest => ()
);
endpoint!(
    /// Delete a class and everything in it.
    Delete, Delete, ClassDeletePath, () => ()
);
endpoint!(
    /// Archive a class: students can no longer sign in, and the teacher can still view it.
    Archive, Put, ClassArchivePath, () => ()
);
endpoint!(
    /// Add students. Needs the Pro tier (402 without it).
    AddStudents, Post, StudentsAddPath, StudentsAddRequest => Class
);
endpoint!(
    /// Rename a student.
    UpdateStudent, Patch, StudentUpdatePath, StudentUpdateRequest => ()
);
endpoint!(
    /// Remove a student and their work.
    DeleteStudent, Delete, StudentDeletePath, () => ()
);
endpoint!(
    /// Issue a new password and card. The old ones stop working.
    NewPassword, Put, StudentNewPasswordPath, () => Student
);
endpoint!(
    /// List the JIGs given to a class.
    ListGiven, Get, ClassGivenListPath, () => GivenJigListResponse
);
endpoint!(
    /// Give a JIG to a class. Needs the Pro tier (402 without it). 404 for a JIG the teacher can't
    /// give, 400 if the class already has it.
    Give, Post, ClassGivePath, GiveJigRequest => GivenJig
);
endpoint!(
    /// Change the instructions for a given JIG.
    UpdateGiven, Patch, ClassGivenUpdatePath, GivenJigUpdateRequest => ()
);
endpoint!(
    /// Take a JIG back. Its code stops working and its played record goes.
    TakeBack, Delete, ClassTakeBackPath, () => ()
);
endpoint!(
    /// Replace a given JIG's code, for when the old one runs out.
    NewGivenCode, Post, ClassGivenNewCodePath, () => GivenJig
);
endpoint!(
    /// Play a JIG a student submitted. 404 while it's a draft.
    PlayCreation, Post, ClassCreationPlayPath, () => StudentJigPlay
);
endpoint!(
    /// The JIGs the class's students showed their teacher.
    ListCreations, Get, ClassCreationsPath, () => ClassCreationListResponse
);
endpoint!(
    /// Approve a JIG, which gives the student a link for their family. 412 if the student changed
    /// it since this version.
    ApproveCreation, Post, ClassCreationApprovePath, ApproveCreationRequest => ()
);
endpoint!(
    /// Close a JIG's family link and take the approval back.
    StopSharing, Post, ClassCreationStopSharingPath, () => ()
);
endpoint!(
    /// Delete a student's JIG.
    DeleteCreation, Delete, ClassCreationPath, () => ()
);
endpoint!(
    /// Give a sticker or a comment. The student sees it.
    AddFeedback, Post, ClassCreationFeedbackPath, FeedbackRequest => StudentJigFeedback
);
endpoint!(
    /// Take a sticker or comment back.
    DeleteFeedback, Delete, ClassCreationFeedbackItemPath, () => ()
);
