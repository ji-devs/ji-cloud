//! What a teacher does with the JIGs their students show them: look, say something, approve, stop
//! sharing, delete. Approving gives the student a link for their family, which lasts a year.
//!
//! A teacher never finds a draft here, not even in a count.

use std::collections::HashMap;

use shared::domain::{
    class::{ClassId, StudentId},
    jig::JigId,
    module::{body::ModuleAssist, ModuleBody, ModuleKind},
    student::{
        instructions_mut, ClassCreation, FamilyToken, FeedbackId, FeedbackSticker,
        StudentJigFeedback, StudentJigState,
    },
    user::UserId,
};
use sqlx::{PgConnection, PgPool};

use crate::error::Class as Error;

/// The class's JIGs, the last one shown first.
pub async fn list(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
) -> Result<Vec<ClassCreation>, Error> {
    let exists = sqlx::query_scalar!(
        r#"select exists (select 1 from class where id = $1 and teacher_id = $2) as "exists!""#,
        class.0,
        teacher.0,
    )
    .fetch_one(db)
    .await?;
    if !exists {
        return Err(Error::NotFound);
    }
    let rows = sqlx::query!(
        r#"
select student_jig.jig_id as "id: JigId",
       student_jig.student_id as "student_id: StudentId",
       data.display_name as "title!",
       module.kind as "kind!: ModuleKind",
       student_jig.state as "state: StudentJigState",
       coalesce(student_jig.submitted_at, student_jig.updated_at) as "shown_at!",
       coalesce(student_jig.submitted_at > student_jig.approved_at, false) as "changed!",
       case when student_jig.family_expires_at > now() then student_jig.family_token end
           as "family_token: FamilyToken"
from student_jig
join class_student student on student.id = student_jig.student_id
join jig on jig.id = student_jig.jig_id
join jig_data data on data.id = jig.draft_id
join jig_data_module module on module.jig_data_id = data.id
where student.class_id = $1 and student_jig.state <> $2
order by "shown_at!" desc, student_jig.jig_id
"#,
        class.0,
        StudentJigState::Draft as i16,
    )
    .fetch_all(db)
    .await?;
    let ids: Vec<JigId> = rows.iter().map(|row| row.id).collect();
    let mut feedback = feedback(db, &ids).await?;
    Ok(rows
        .into_iter()
        .map(|row| ClassCreation {
            feedback: feedback.remove(&row.id).unwrap_or_default(),
            id: row.id,
            student_id: row.student_id,
            title: row.title,
            kind: row.kind,
            state: row.state,
            shown_at: row.shown_at,
            changed: row.changed,
            family_token: row.family_token,
        })
        .collect())
}

/// What the teacher said about each JIG, in the order they said it.
pub async fn feedback(
    db: &PgPool,
    jigs: &[JigId],
) -> sqlx::Result<HashMap<JigId, Vec<StudentJigFeedback>>> {
    let ids: Vec<_> = jigs.iter().map(|id| id.0).collect();
    let rows = sqlx::query!(
        r#"
select id as "id: FeedbackId", jig_id as "jig_id: JigId", sticker as "sticker: FeedbackSticker",
       comment, created_at
from student_jig_feedback
where jig_id = any($1)
order by created_at, id
"#,
        &ids,
    )
    .fetch_all(db)
    .await?;
    let mut feedback: HashMap<_, Vec<_>> = HashMap::new();
    for row in rows {
        feedback
            .entry(row.jig_id)
            .or_default()
            .push(StudentJigFeedback {
                id: row.id,
                sticker: row.sticker,
                comment: row.comment,
                created_at: row.created_at,
            });
    }
    Ok(feedback)
}

struct Shown {
    version: i32,
    archived: bool,
}

/// Finds and locks a JIG that was shown to this teacher. The class is locked first, as when it's
/// archived, which closes the links in it: the other way round, the two could wait for each other.
async fn lock(
    txn: &mut PgConnection,
    teacher: UserId,
    class: ClassId,
    id: JigId,
) -> Result<Shown, Error> {
    let archived = sqlx::query_scalar!(
        r#"
select archived_at is not null as "archived!" from class
where id = $1 and teacher_id = $2
for share
"#,
        class.0,
        teacher.0,
    )
    .fetch_optional(&mut *txn)
    .await?
    .ok_or(Error::NotFound)?;
    let version = sqlx::query_scalar!(
        r#"
select student_jig.version from student_jig
join class_student student on student.id = student_jig.student_id
where student_jig.jig_id = $1 and student.class_id = $2 and student_jig.state <> $3
for update of student_jig
"#,
        id.0,
        class.0,
        StudentJigState::Draft as i16,
    )
    .fetch_optional(&mut *txn)
    .await?
    .ok_or(Error::NotFound)?;
    Ok(Shown { version, archived })
}

/// Approves the version the teacher looked at, and makes a new family link. Refused when the
/// student changed the JIG since. Doing it twice keeps the link, unless that ran out.
pub async fn approve(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    id: JigId,
    version: i32,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    let shown = lock(&mut txn, teacher, class, id).await?;
    if shown.archived {
        return Err(Error::Archived);
    }
    if shown.version != version {
        return Err(Error::Outdated);
    }
    sqlx::query!(
        r#"
update student_jig
set state = $2, approved_at = now(), family_token = gen_random_uuid(), family_expires_at = now() + interval '1 year'
where jig_id = $1 and (state <> $2 or family_expires_at is null or family_expires_at < now())
"#,
        id.0,
        StudentJigState::Approved as i16,
    )
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;
    Ok(())
}

/// Closes the family link for good. The teacher can still see the JIG, and approve it again.
pub async fn stop_sharing(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    id: JigId,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class, id).await?;
    sqlx::query!(
        r#"
update student_jig set state = $2, family_token = null, family_expires_at = null
where jig_id = $1
"#,
        id.0,
        StudentJigState::Submitted as i16,
    )
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;
    Ok(())
}

/// The JIG and everything in it go too: see the triggers in the migration.
pub async fn delete(db: &PgPool, teacher: UserId, class: ClassId, id: JigId) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class, id).await?;
    sqlx::query!("delete from student_jig where jig_id = $1", id.0)
        .execute(&mut *txn)
        .await?;
    txn.commit().await?;
    Ok(())
}

pub async fn add_feedback(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    id: JigId,
    sticker: Option<FeedbackSticker>,
    comment: &str,
) -> Result<StudentJigFeedback, Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class, id).await?;
    let feedback = sqlx::query_as!(
        StudentJigFeedback,
        r#"
insert into student_jig_feedback (jig_id, sticker, comment) values ($1, $2, $3)
returning id as "id: FeedbackId", sticker as "sticker: FeedbackSticker", comment, created_at
"#,
        id.0,
        sticker.map(|sticker| sticker as i16),
        comment,
    )
    .fetch_one(&mut *txn)
    .await?;
    txn.commit().await?;
    Ok(feedback)
}

pub async fn delete_feedback(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    id: JigId,
    feedback: FeedbackId,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class, id).await?;
    let deleted = sqlx::query!(
        "delete from student_jig_feedback where id = $1 and jig_id = $2",
        feedback.0,
        id.0,
    )
    .execute(&mut *txn)
    .await?
    .rows_affected();
    txn.commit().await?;
    (deleted > 0).then_some(()).ok_or(Error::NotFound)
}

/// Closes the links of a class that's being archived.
pub async fn close_class_links(txn: &mut PgConnection, class: ClassId) -> sqlx::Result<()> {
    sqlx::query!(
        r#"
update student_jig set family_token = null, family_expires_at = null
from class_student student
where student.id = student_jig.student_id and student.class_id = $1
"#,
        class.0,
    )
    .execute(txn)
    .await?;
    Ok(())
}

pub struct FamilyJig {
    pub id: JigId,
    pub title: String,
    /// The student's full name. Only the first name may leave the server.
    pub student: String,
    pub instructions: Option<ModuleAssist>,
    pub version: i32,
}

/// The JIG a family link opens, if it still opens one.
pub async fn family(db: &PgPool, token: FamilyToken) -> anyhow::Result<Option<FamilyJig>> {
    let row = sqlx::query!(
        r#"
select student_jig.jig_id as "id: JigId", data.display_name as title, student.name as student,
       student_jig.version, module.kind as "kind!: ModuleKind", module.contents
from student_jig
join class_student student on student.id = student_jig.student_id
join jig on jig.id = student_jig.jig_id
join jig_data data on data.id = jig.draft_id
join jig_data_module module on module.jig_data_id = data.id
where student_jig.family_token = $1 and student_jig.state = $2
  and student_jig.family_expires_at > now()
"#,
        token.0,
        StudentJigState::Approved as i16,
    )
    .fetch_optional(db)
    .await?;
    let Some(row) = row else {
        return Ok(None);
    };
    let mut body = ModuleBody::transform_response_kind(row.contents, row.kind)?;
    Ok(Some(FamilyJig {
        id: row.id,
        title: row.title,
        student: row.student,
        instructions: instructions_mut(&mut body).cloned(),
        version: row.version,
    }))
}
