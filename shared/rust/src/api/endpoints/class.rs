//! Routes for ClassMate: a teacher's classes and their students.
//!
//! Every route needs a signed-in teacher with early access. A class that belongs to someone else
//! is reported as not found.

use super::ApiEndpoint;
use crate::{
    api::Method,
    domain::class::{
        Class, ClassArchivePath, ClassCreatePath, ClassCreateRequest, ClassDeletePath,
        ClassEarlyAccessPath, ClassEarlyAccessRequest, ClassGetPath, ClassListPath,
        ClassListResponse, ClassUpdatePath, ClassUpdateRequest, Student, StudentDeletePath,
        StudentNewPasswordPath, StudentUpdatePath, StudentUpdateRequest, StudentsAddPath,
        StudentsAddRequest,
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
