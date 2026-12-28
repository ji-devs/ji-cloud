//! The access gate: who may open a JIG.
//!
//! An ordinary JIG is open to anyone who has its id. A gated one, which is a student's, opens only
//! with a [`JigPass`], and only while its holder may still see it. That is checked on every
//! request, so signing a student out or a change of state counts at once. To everyone else the JIG
//! doesn't exist.
//!
//! Every function that reads a JIG for a visitor takes the visitor's pass. Lists leave gated JIGs
//! out, and [`super::authz`] refuses to change them: students save through `db/student_jig.rs`.

use chrono::Utc;
use serde::{Deserialize, Serialize};
use shared::domain::{
    asset::DraftOrLive,
    jig::JigId,
    student::{FamilyToken, StudentJigState},
    user::{UserId, UserScope},
};
use sqlx::PgPool;
use uuid::Uuid;

/// Opens one student JIG in the player, for one viewer. Travels as an encrypted token: see
/// [`crate::token::create_jig_pass`].
#[derive(Serialize, Deserialize, Clone, Copy, Debug)]
pub struct JigPass {
    pub jig: JigId,
    pub viewer: Viewer,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug)]
pub enum Viewer {
    /// The student who made it, by the session they're signed in with
    Student(Uuid),
    /// Their teacher, once it's submitted
    Teacher(UserId),
    /// A Jigzi admin, once it's submitted
    Admin(UserId),
    /// Anyone with the family link, while it's approved and the link hasn't run out
    Family(FamilyToken),
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Access {
    /// An ordinary JIG, or none at all
    Open,
    /// A student's JIG, and this pass opens it
    Student,
    Refused,
}

pub async fn access(
    db: &PgPool,
    jig: JigId,
    draft_or_live: DraftOrLive,
    pass: Option<&JigPass>,
) -> sqlx::Result<Access> {
    let gated = sqlx::query_scalar!("select gated from jig where id = $1", jig.0)
        .fetch_optional(db)
        .await?
        .unwrap_or(false);
    if !gated {
        return Ok(Access::Open);
    }
    // A student's JIG has one copy, the draft. Its live copy stays empty.
    let Some(pass) =
        pass.filter(|pass| pass.jig == jig && matches!(draft_or_live, DraftOrLive::Draft))
    else {
        return Ok(Access::Refused);
    };

    let allowed = match pass.viewer {
        Viewer::Student(session) => {
            let limits = crate::db::limits::all(db).await?;
            sqlx::query_scalar!(
                r#"
select exists (
    select 1 from student_jig
    join student_session session on session.student_id = student_jig.student_id
    where student_jig.jig_id = $1 and session.id = $2
      and session.expires_at > now() and session.last_used > $3
) as "exists!"
"#,
                jig.0,
                session,
                Utc::now() - crate::db::student::idle_time(&limits),
            )
            .fetch_one(db)
            .await?
        }
        Viewer::Teacher(teacher) => {
            sqlx::query_scalar!(
                r#"
select exists (
    select 1 from student_jig
    join class_student student on student.id = student_jig.student_id
    join class on class.id = student.class_id
    where student_jig.jig_id = $1 and class.teacher_id = $2 and student_jig.state <> $3
) as "exists!"
"#,
                jig.0,
                teacher.0,
                StudentJigState::Draft as i16,
            )
            .fetch_one(db)
            .await?
        }
        Viewer::Admin(admin) => {
            sqlx::query_scalar!(
                r#"
select exists (
    select 1 from student_jig where jig_id = $1 and state <> $2
) and exists (
    select 1 from user_scope where user_id = $3 and scope = $4
) as "exists!"
"#,
                jig.0,
                StudentJigState::Draft as i16,
                admin.0,
                UserScope::Admin as i16,
            )
            .fetch_one(db)
            .await?
        }
        Viewer::Family(token) => {
            sqlx::query_scalar!(
                r#"
select exists (
    select 1 from student_jig
    where jig_id = $1 and family_token = $2 and state = $3 and family_expires_at > now()
) as "exists!"
"#,
                jig.0,
                token.0,
                StudentJigState::Approved as i16,
            )
            .fetch_one(db)
            .await?
        }
    };
    Ok(if allowed {
        Access::Student
    } else {
        Access::Refused
    })
}
