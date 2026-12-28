//! JIGs that students make: one activity each, private to the student until they show it to their
//! teacher. Who can open one is decided in `db/jig/access.rs`.

use shared::{
    config::RemoteTarget,
    domain::{
        asset::DraftOrLive,
        class::{ClassId, StudentId},
        jig::{JigId, JigPlayerSettings},
        module::{ModuleBody, ModuleKind},
        student::{
            is_finished, FamilyToken, StudentJig, StudentJigListResponse, StudentJigState,
            StudentJigSummary,
        },
        user::UserId,
        visibility::SiteFeature,
    },
};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use super::{
    creation,
    jig::{create_jig_data, module, within_jig_limit, CreateJigError},
    student_media, visibility,
};
use crate::error::StudentJig as Error;

impl From<CreateJigError> for Error {
    fn from(err: CreateJigError) -> Self {
        match err {
            CreateJigError::LimitReached => Self::AskTeacher,
            CreateJigError::Sqlx(err) => err.into(),
            CreateJigError::DefaultModules(err) => err.into(),
            CreateJigError::InternalServerError(err) => Self::InternalServerError(err),
        }
    }
}

/// The student's teacher, and which of the class's activities its students can make now: none while
/// students can't make JIGs. They have what their teacher has, so an admin can try it with a class
/// of their own.
async fn offered(
    db: &PgPool,
    target: RemoteTarget,
    student: StudentId,
) -> Result<(UserId, Vec<ModuleKind>), Error> {
    let class = sqlx::query!(
        r#"
select class.teacher_id as "teacher: UserId", class.modules as "modules: Vec<ModuleKind>"
from class_student student
join class on class.id = student.class_id
where student.id = $1
"#,
        student.0,
    )
    .fetch_optional(db)
    .await?
    .ok_or(Error::NotFound)?;
    let hidden = visibility::hidden_from(db, target, Some(class.teacher)).await?;
    let mut modules = class.modules;
    if hidden.features.contains(&SiteFeature::KidsCreate) {
        modules.clear();
    }
    modules.retain(|kind| !hidden.modules.contains(kind));
    Ok((class.teacher, modules))
}

/// The student's JIGs, and what they can still make.
pub async fn list(
    db: &PgPool,
    target: RemoteTarget,
    student: StudentId,
) -> Result<StudentJigListResponse, Error> {
    let (teacher, modules) = offered(db, target, student).await?;
    let mut txn = db.begin().await?;
    let has_room = within_jig_limit(&mut txn, teacher, None).await?;
    txn.commit().await?;

    let rows = sqlx::query!(
        r#"
select student_jig.jig_id as "id: JigId",
       data.display_name as "title!",
       module.kind as "kind!: ModuleKind",
       student_jig.state as "state: StudentJigState",
       module.is_complete as "complete!",
       student_jig.updated_at,
       case when student_jig.family_expires_at > now() then student_jig.family_token end
           as "family_token: FamilyToken"
from student_jig
join jig on jig.id = student_jig.jig_id
join jig_data data on data.id = jig.draft_id
join jig_data_module module on module.jig_data_id = data.id
where student_jig.student_id = $1
order by student_jig.updated_at desc, student_jig.jig_id
"#,
        student.0,
    )
    .fetch_all(db)
    .await?;
    let ids: Vec<JigId> = rows.iter().map(|row| row.id).collect();
    let mut feedback = creation::feedback(db, &ids).await?;
    let jigs = rows
        .into_iter()
        .map(|row| StudentJigSummary {
            feedback: feedback.remove(&row.id).unwrap_or_default(),
            id: row.id,
            title: row.title,
            kind: row.kind,
            state: row.state,
            complete: row.complete,
            updated_at: row.updated_at,
            family_token: row.family_token,
        })
        .collect();
    Ok(StudentJigListResponse {
        jigs,
        can_create: has_room && !modules.is_empty(),
        modules,
    })
}

pub async fn get(db: &PgPool, student: StudentId, id: JigId) -> Result<StudentJig, Error> {
    let row = sqlx::query!(
        r#"
select data.display_name as title, module.kind as "kind!: ModuleKind", module.contents,
       module.is_complete, student_jig.state as "state: StudentJigState", student_jig.updated_at
from student_jig
join jig on jig.id = student_jig.jig_id
join jig_data data on data.id = jig.draft_id
join jig_data_module module on module.jig_data_id = data.id
where student_jig.jig_id = $1 and student_jig.student_id = $2
"#,
        id.0,
        student.0,
    )
    .fetch_optional(db)
    .await?
    .ok_or(Error::NotFound)?;
    Ok(StudentJig {
        summary: StudentJigSummary {
            id,
            title: row.title,
            kind: row.kind,
            state: row.state,
            complete: row.is_complete,
            updated_at: row.updated_at,
            // Only the list shows these
            feedback: Vec::new(),
            family_token: None,
        },
        body: ModuleBody::transform_response_kind(row.contents, row.kind)?,
    })
}

/// Counts toward the teacher's JIG limit, so a student can't create once the teacher's plan has
/// lapsed and they have as many JIGs as the free plan allows.
pub async fn create(
    db: &PgPool,
    target: RemoteTarget,
    student: StudentId,
    title: &str,
    body: &ModuleBody,
) -> Result<JigId, Error> {
    let (teacher, modules) = offered(db, target, student).await?;
    // Nothing at all to make: the student hears the same as when the teacher's plan has no room
    if modules.is_empty() {
        return Err(Error::AskTeacher);
    }
    if !modules.contains(&body.kind()) {
        return Err(Error::ModuleOff);
    }
    let mut txn = db.begin().await?;
    sqlx::query!(
        "select id from class_student where id = $1 for key share",
        student.0,
    )
    .fetch_optional(&mut *txn)
    .await?
    .ok_or(Error::NotFound)?;
    if !within_jig_limit(&mut txn, teacher, None).await? {
        return Err(Error::AskTeacher);
    }

    let mut data = [Uuid::nil(); 2];
    for (id, (copy, title)) in data
        .iter_mut()
        .zip([(DraftOrLive::Draft, title), (DraftOrLive::Live, "")])
    {
        let settings = JigPlayerSettings::default();
        *id = create_jig_data(&mut txn, title, &[], &[], &[], "en", "", &settings, copy).await?;
    }
    let [draft, live] = data;
    let id = sqlx::query_scalar!(
        r#"
insert into jig (creator_id, author_id, draft_id, live_id, gated)
values ($1, $1, $2, $3, true)
returning id as "id: JigId"
"#,
        teacher.0,
        draft,
        live,
    )
    .fetch_one(&mut *txn)
    .await?;
    sqlx::query!(
        "insert into jig_play_count (jig_id, play_count) values ($1, 0)",
        id.0
    )
    .execute(&mut *txn)
    .await?;
    module::insert(&mut txn, Some(draft), body, is_finished(body)).await?;
    sqlx::query!(
        "insert into student_jig (jig_id, student_id) values ($1, $2)",
        id.0,
        student.0,
    )
    .execute(&mut *txn)
    .await?;
    let (_, contents) = ModuleBody::map_module_contents(body)?;
    student_media::claim(&mut txn, student, id, &contents).await?;
    txn.commit().await?;
    Ok(id)
}

/// Finds and locks a student's JIG.
async fn lock(
    txn: &mut PgConnection,
    student: StudentId,
    id: JigId,
) -> Result<StudentJigState, Error> {
    sqlx::query_scalar!(
        r#"
select state as "state: StudentJigState" from student_jig
where jig_id = $1 and student_id = $2
for update
"#,
        id.0,
        student.0,
    )
    .fetch_optional(txn)
    .await?
    .ok_or(Error::NotFound)
}

/// Any save makes it a draft again and closes the family link, so other people only ever see what
/// the teacher approved, and the teacher only what the student showed them.
/// The class's modules aren't checked: turning one off doesn't take away what was already made.
pub async fn save(
    db: &PgPool,
    student: StudentId,
    id: JigId,
    title: &str,
    body: &ModuleBody,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, student, id).await?;
    let (kind, contents) = ModuleBody::map_module_contents(body)?;
    student_media::claim(&mut txn, student, id, &contents).await?;
    let saved = sqlx::query!(
        r#"
update jig_data_module module
set contents = $3, is_complete = $4, updated_at = now()
from jig
where jig.id = $1 and module.jig_data_id = jig.draft_id and module.kind = $2
"#,
        id.0,
        kind as i16,
        contents,
        is_finished(body),
    )
    .execute(&mut *txn)
    .await?
    .rows_affected();
    if saved == 0 {
        return Err(Error::BadRequest(
            "A JIG can't change to another activity".into(),
        ));
    }
    sqlx::query!(
        r#"
update jig_data set display_name = $2, updated_at = now()
from jig where jig.id = $1 and jig_data.id = jig.draft_id
"#,
        id.0,
        title,
    )
    .execute(&mut *txn)
    .await?;
    sqlx::query!(
        r#"
update student_jig
set state = $2, version = version + 1, submitted_at = null, updated_at = now(),
    family_token = null, family_expires_at = null
where jig_id = $1
"#,
        id.0,
        StudentJigState::Draft as i16,
    )
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;
    Ok(())
}

/// Shows it to the teacher. Doing it twice changes nothing.
pub async fn submit(db: &PgPool, student: StudentId, id: JigId) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    if lock(&mut txn, student, id).await? == StudentJigState::Draft {
        let complete = sqlx::query_scalar!(
            r#"
select module.is_complete from jig_data_module module
join jig on jig.draft_id = module.jig_data_id
where jig.id = $1
"#,
            id.0,
        )
        .fetch_one(&mut *txn)
        .await?;
        if !complete {
            return Err(Error::BadRequest("The JIG isn't finished".into()));
        }
        sqlx::query!(
            "update student_jig set state = $2, submitted_at = now() where jig_id = $1",
            id.0,
            StudentJigState::Submitted as i16,
        )
        .execute(&mut *txn)
        .await?;
    }
    txn.commit().await?;
    Ok(())
}

/// The JIG and everything in it go too: see the triggers in the migration.
pub async fn delete(db: &PgPool, student: StudentId, id: JigId) -> Result<(), Error> {
    let deleted = sqlx::query!(
        "delete from student_jig where jig_id = $1 and student_id = $2",
        id.0,
        student.0,
    )
    .execute(db)
    .await?
    .rows_affected();
    (deleted > 0).then_some(()).ok_or(Error::NotFound)
}

/// The version the student is about to play.
pub async fn version(db: &PgPool, student: StudentId, id: JigId) -> sqlx::Result<Option<i32>> {
    sqlx::query_scalar!(
        "select version from student_jig where jig_id = $1 and student_id = $2",
        id.0,
        student.0,
    )
    .fetch_optional(db)
    .await
}

/// The version a teacher is about to look at. Not found while it's a draft.
pub async fn version_for_teacher(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    id: JigId,
) -> sqlx::Result<Option<i32>> {
    sqlx::query_scalar!(
        r#"
select student_jig.version
from student_jig
join class_student student on student.id = student_jig.student_id
join class on class.id = student.class_id
where student_jig.jig_id = $1 and class.id = $2 and class.teacher_id = $3
  and student_jig.state <> $4
"#,
        id.0,
        class.0,
        teacher.0,
        StudentJigState::Draft as i16,
    )
    .fetch_optional(db)
    .await
}

/// The version a Jigzi admin is about to look at, and a record that they did.
pub async fn admin_view(db: &PgPool, admin: UserId, id: JigId) -> sqlx::Result<Option<i32>> {
    sqlx::query_scalar!(
        r#"
with view as (
    insert into student_jig_admin_view (jig_id, admin_id)
    select jig_id, $2 from student_jig where jig_id = $1 and state <> $3
    returning jig_id
)
select version from student_jig join view using (jig_id)
"#,
        id.0,
        admin.0,
        StudentJigState::Draft as i16,
    )
    .fetch_optional(db)
    .await
}
