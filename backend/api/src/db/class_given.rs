//! ClassMate: JIGs a teacher gives to a class, and the students' plays of them.

use shared::domain::{
    audio::AudioId,
    class::{ClassId, GivenJig, GivenJigId, GivenJigPreview, StudentId},
    jig::{codes::JigCode, JigId, JigPlayerSettings, TextDirection},
    module::{LiteModule, ModuleId, ModuleKind, StableModuleId},
    student::StudentGivenJig,
    user::UserId,
    UpdateNullable,
};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use super::{class::lock, jig::codes};
use crate::{
    error::{Class as Error, JigCode as CodeError, Student as StudentError},
    extractor::IPAddress,
};

struct Row {
    id: GivenJigId,
    title: String,
    /// `None` when the JIG can't be played now
    jig_id: Option<JigId>,
    module_id: Option<ModuleId>,
    module_stable_id: Option<StableModuleId>,
    module_kind: Option<ModuleKind>,
    code: Option<i32>,
    code_expires_at: Option<chrono::DateTime<chrono::Utc>>,
    instructions: String,
    instructions_audio: Option<AudioId>,
    played_count: i64,
    /// By the student asked about
    played: bool,
}

impl Row {
    fn preview(&self) -> Option<GivenJigPreview> {
        let module = match (self.module_id, self.module_stable_id, self.module_kind) {
            (Some(id), Some(stable_id), Some(kind)) => Some(LiteModule {
                id,
                stable_id,
                kind,
                is_complete: true,
            }),
            _ => None,
        };
        self.jig_id.map(|id| GivenJigPreview { id, module })
    }
}

impl From<Row> for GivenJig {
    fn from(row: Row) -> Self {
        Self {
            jig: row.preview(),
            id: row.id,
            title: row.title,
            code: row.code.map(JigCode),
            code_expires_at: row.code_expires_at,
            instructions: row.instructions,
            instructions_audio: row.instructions_audio,
            played_count: row.played_count as u32,
        }
    }
}

/// The caller has checked who may see the class.
async fn rows(
    conn: &mut PgConnection,
    class: Uuid,
    student: Option<StudentId>,
) -> sqlx::Result<Vec<Row>> {
    sqlx::query_as!(
        Row,
        r#"
select given.id as "id: GivenJigId",
       coalesce(live.display_name, given.title) as "title!",
       jig.id as "jig_id?: JigId",
       module.id as "module_id?: ModuleId",
       module.stable_id as "module_stable_id?: StableModuleId",
       module.kind as "module_kind?: ModuleKind",
       given.code,
       jig_code.expires_at as "code_expires_at?",
       given.instructions,
       given.instructions_audio as "instructions_audio: AudioId",
       (select count(distinct play.student_id) from class_given_jig_play play
        where play.given_id = given.id and play.finished_at is not null) as "played_count!",
       exists(select 1 from class_given_jig_play play
              where play.given_id = given.id and play.finished_at is not null
                and play.student_id = $2) as "played!"
from class_given_jig given
left join jig on jig.id = given.jig_id
             and jig.published_at is not null
             and not exists (select 1 from jig_admin_data admin
                             where admin.jig_id = jig.id and admin.blocked)
left join jig_data live on live.id = jig.live_id
left join lateral (
    select id, stable_id, kind from jig_data_module
    where jig_data_id = live.id order by "index" limit 1
) module on true
left join jig_code on jig_code.code = given.code
where given.class_id = $1
order by given.created_at desc, given.id
"#,
        class,
        student.map(|student| student.0),
    )
    .fetch_all(conn)
    .await
}

pub async fn list(db: &PgPool, teacher: UserId, class: ClassId) -> Result<Vec<GivenJig>, Error> {
    let mut conn = db.acquire().await?;
    sqlx::query!(
        "select id from class where id = $1 and teacher_id = $2",
        class.0,
        teacher.0,
    )
    .fetch_optional(&mut *conn)
    .await?
    .ok_or(Error::NotFound)?;
    let rows = rows(&mut conn, class.0, None).await?;
    Ok(rows.into_iter().map(Into::into).collect())
}

async fn one(conn: &mut PgConnection, class: ClassId, id: GivenJigId) -> Result<GivenJig, Error> {
    rows(conn, class.0, None)
        .await?
        .into_iter()
        .find(|row| row.id == id)
        .map(Into::into)
        .ok_or(Error::NotFound)
}

/// Gives a published JIG that is the teacher's own or public.
pub async fn give(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    jig: JigId,
) -> Result<GivenJig, Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class).await?;

    let row = sqlx::query!(
        r#"
select live.display_name, live.direction as "direction: TextDirection", live.scoring,
       live.drag_assist,
       exists(select 1 from class_given_jig where class_id = $3 and jig_id = $1) as "given!"
from jig
join jig_data live on live.id = jig.live_id
where jig.id = $1 and jig.published_at is not null
  and (jig.author_id = $2 or live.privacy_level = 0)
  and not exists (select 1 from jig_admin_data admin where admin.jig_id = jig.id and admin.blocked)
"#,
        jig.0,
        teacher.0,
        class.0,
    )
    .fetch_optional(&mut *txn)
    .await?
    .ok_or(Error::NotFound)?;
    if row.given {
        return Err(Error::BadRequest(
            "The class already has this JIG".to_owned(),
        ));
    }

    let settings = JigPlayerSettings {
        direction: row.direction,
        scoring: row.scoring,
        drag_assist: row.drag_assist,
    };
    let code = make_code(&mut txn, teacher, class, jig, &settings).await?;
    let id = sqlx::query_scalar!(
        r#"
insert into class_given_jig (class_id, jig_id, title, code) values ($1, $2, $3, $4)
returning id as "id: GivenJigId"
"#,
        class.0,
        jig.0,
        row.display_name,
        code,
    )
    .fetch_one(&mut *txn)
    .await?;
    let given = one(&mut txn, class, id).await?;
    txn.commit().await?;
    Ok(given)
}

/// A play code named after the class, so the teacher can tell it apart in their list of codes.
async fn make_code(
    txn: &mut PgConnection,
    teacher: UserId,
    class: ClassId,
    jig: JigId,
    settings: &JigPlayerSettings,
) -> Result<i32, Error> {
    let name = sqlx::query_scalar!("select name from class where id = $1", class.0)
        .fetch_one(&mut *txn)
        .await?;
    let code = codes::insert(txn, teacher, jig, Some(&name), settings)
        .await
        .map_err(|err| anyhow::anyhow!("couldn't make a play code: {err:?}"))?;
    Ok(code.index.0)
}

pub async fn update(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    id: GivenJigId,
    instructions: &str,
    audio: UpdateNullable<AudioId>,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class).await?;
    let updated = sqlx::query!(
        r#"
update class_given_jig
set instructions = $3,
    instructions_audio = case when $4 then instructions_audio else $5 end
where id = $1 and class_id = $2
"#,
        id.0,
        class.0,
        instructions,
        audio.is_keep(),
        match audio {
            UpdateNullable::Change(audio) => Some(audio.0),
            UpdateNullable::Keep | UpdateNullable::Unset => None,
        },
    )
    .execute(&mut *txn)
    .await
    .map_err(|err| match err.as_database_error() {
        // Such as a student's recording, which isn't in the teachers' library
        Some(db_err) if db_err.is_foreign_key_violation() => {
            Error::BadRequest("That recording can't be used".to_owned())
        }
        _ => err.into(),
    })?
    .rows_affected();
    txn.commit().await?;
    (updated > 0).then_some(()).ok_or(Error::NotFound)
}

pub async fn take_back(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    id: GivenJigId,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class).await?;
    let code = sqlx::query_scalar!(
        "delete from class_given_jig where id = $1 and class_id = $2 returning code",
        id.0,
        class.0,
    )
    .fetch_optional(&mut *txn)
    .await?
    .ok_or(Error::NotFound)?;
    sqlx::query!("delete from jig_code where code = $1", code)
        .execute(&mut *txn)
        .await?;
    txn.commit().await?;
    Ok(())
}

/// The old code and its scores stay in the teacher's list of codes.
pub async fn new_code(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    id: GivenJigId,
) -> Result<GivenJig, Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class).await?;
    let row = sqlx::query!(
        r#"
select jig_code.jig_id as "jig_id: JigId", jig_code.direction as "direction: TextDirection",
       jig_code.scoring, jig_code.drag_assist
from class_given_jig given
join jig_code on jig_code.code = given.code
where given.id = $1 and given.class_id = $2
"#,
        id.0,
        class.0,
    )
    .fetch_optional(&mut *txn)
    .await?
    .ok_or(Error::NotFound)?;
    let settings = JigPlayerSettings {
        direction: row.direction,
        scoring: row.scoring,
        drag_assist: row.drag_assist,
    };
    let code = make_code(&mut txn, teacher, class, row.jig_id, &settings).await?;
    sqlx::query!(
        "update class_given_jig set code = $2 where id = $1",
        id.0,
        code
    )
    .execute(&mut *txn)
    .await?;
    let given = one(&mut txn, class, id).await?;
    txn.commit().await?;
    Ok(given)
}

/// What a student can play now.
pub async fn list_for_student(
    db: &PgPool,
    student: StudentId,
) -> sqlx::Result<Vec<StudentGivenJig>> {
    let mut conn = db.acquire().await?;
    let class = sqlx::query_scalar!(
        "select class_id from class_student where id = $1",
        student.0
    )
    .fetch_one(&mut *conn)
    .await?;
    let rows = rows(&mut conn, class, Some(student)).await?;
    Ok(rows
        .into_iter()
        .filter_map(|row| {
            Some(StudentGivenJig {
                jig: row.preview()?,
                id: row.id,
                title: row.title,
                code: row.code.map(JigCode),
                instructions: row.instructions,
                instructions_audio: row.instructions_audio,
                played: row.played,
            })
        })
        .collect())
}

/// Starts a play for a signed-in student. Finishing it (`codes::complete_session`) marks the JIG
/// as played by them, so the browser never says who is playing.
pub async fn play(
    db: &PgPool,
    student: StudentId,
    id: GivenJigId,
    ip_address: IPAddress,
) -> Result<(JigId, JigPlayerSettings, Uuid), StudentError> {
    let code = list_for_student(db, student)
        .await?
        .into_iter()
        .find(|given| given.id == id)
        .and_then(|given| given.code)
        .ok_or(StudentError::NotFound)?;
    let play = codes::start_session(db, code, ip_address)
        .await
        .map_err(|err| match err {
            // Taken back a moment ago
            CodeError::ResourceNotFound => StudentError::NotFound,
            err => anyhow::anyhow!("couldn't start a play: {err:?}").into(),
        })?;
    sqlx::query!(
        "insert into class_given_jig_play (given_id, student_id, session_id) values ($1, $2, $3)",
        id.0,
        student.0,
        play.2,
    )
    .execute(db)
    .await?;
    Ok(play)
}
