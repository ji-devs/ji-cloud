//! ClassMate: a teacher's classes and their students.
//!
//! Every query names the teacher, so a class that belongs to someone else is simply not found.

use shared::domain::{
    class::{
        Class, ClassAgeRange, ClassCode, ClassId, ClassSummary, ClassValidationError, Student,
        StudentId, STUDENT_CHARACTERS,
    },
    limits::LimitName,
    module::ModuleKind,
    user::UserId,
};
use sqlx::{PgConnection, PgPool};
use std::collections::HashSet;
use uuid::Uuid;

use crate::{
    error::Class as Error,
    service::class_secret::{self, Key, Kind},
};

pub async fn list(db: &PgPool, teacher: UserId) -> sqlx::Result<Vec<ClassSummary>> {
    sqlx::query_as!(
        ClassSummaryRow,
        r#"
select id, name, code, age_range as "age_range: ClassAgeRange", archived_at, created_at,
       (select count(*) from class_student where class_id = class.id) as "student_count!"
from class
where teacher_id = $1
order by created_at desc, id
"#,
        teacher.0,
    )
    .fetch_all(db)
    .await
    .map(|rows| rows.into_iter().map(Into::into).collect())
}

struct ClassSummaryRow {
    id: Uuid,
    name: String,
    code: i32,
    age_range: ClassAgeRange,
    archived_at: Option<chrono::DateTime<chrono::Utc>>,
    created_at: chrono::DateTime<chrono::Utc>,
    student_count: i64,
}

impl From<ClassSummaryRow> for ClassSummary {
    fn from(row: ClassSummaryRow) -> Self {
        Self {
            id: ClassId(row.id),
            name: row.name,
            code: ClassCode(row.code),
            age_range: row.age_range,
            student_count: row.student_count as u32,
            archived_at: row.archived_at,
            created_at: row.created_at,
        }
    }
}

pub async fn get(
    conn: &mut PgConnection,
    key: &Key,
    teacher: UserId,
    id: ClassId,
) -> Result<Class, Error> {
    let row = sqlx::query!(
        r#"
select id, name, code, age_range as "age_range: ClassAgeRange", archived_at, created_at,
       modules as "modules: Vec<ModuleKind>"
from class
where id = $1 and teacher_id = $2
"#,
        id.0,
        teacher.0,
    )
    .fetch_optional(&mut *conn)
    .await?
    .ok_or(Error::NotFound)?;

    let students = students(conn, key, id).await?;

    Ok(Class {
        summary: ClassSummary {
            id,
            name: row.name,
            code: ClassCode(row.code),
            age_range: row.age_range,
            student_count: students.len() as u32,
            archived_at: row.archived_at,
            created_at: row.created_at,
        },
        modules: row.modules,
        students,
    })
}

async fn students(conn: &mut PgConnection, key: &Key, id: ClassId) -> anyhow::Result<Vec<Student>> {
    sqlx::query!(
        r#"
select id as "id: StudentId", name, character, password_enc, card_token_enc
from class_student
where class_id = $1
order by idx
"#,
        id.0,
    )
    .fetch_all(conn)
    .await?
    .into_iter()
    .map(|row| {
        Ok(Student {
            password: class_secret::decrypt(key, Kind::Password, row.id, &row.password_enc)?,
            card_token: class_secret::decrypt(key, Kind::CardToken, row.id, &row.card_token_enc)?,
            id: row.id,
            name: row.name,
            character: row.character,
        })
    })
    .collect()
}

/// Locks a class for a change, so two changes can't hand out the same password or position.
pub(super) async fn lock(
    txn: &mut PgConnection,
    teacher: UserId,
    id: ClassId,
) -> Result<(), Error> {
    let row = sqlx::query!(
        "select archived_at from class where id = $1 and teacher_id = $2 for update",
        id.0,
        teacher.0,
    )
    .fetch_optional(txn)
    .await?
    .ok_or(Error::NotFound)?;

    match row.archived_at {
        Some(_) => Err(Error::Archived),
        None => Ok(()),
    }
}

/// Names, age range and modules are already validated.
pub async fn create(
    db: &PgPool,
    key: &Key,
    teacher: UserId,
    name: &str,
    age_range: ClassAgeRange,
    modules: &[ModuleKind],
    names: &[String],
) -> Result<Class, Error> {
    let mut txn = db.begin().await?;

    let code = super::entry_code::reserve(&mut txn)
        .await?
        .ok_or_else(|| anyhow::anyhow!("all class codes are used"))?;

    let modules: Vec<i16> = modules.iter().map(|kind| *kind as i16).collect();
    let id = sqlx::query_scalar!(
        r#"
insert into class (teacher_id, name, code, age_range, modules)
values ($1, $2, $3, $4, $5)
returning id as "id: ClassId"
"#,
        teacher.0,
        name,
        code,
        age_range as i16,
        &modules[..],
    )
    .fetch_one(&mut *txn)
    .await?;

    insert_students(&mut txn, key, id, names).await?;
    let class = get(&mut txn, key, teacher, id).await?;
    txn.commit().await?;
    Ok(class)
}

pub async fn add_students(
    db: &PgPool,
    key: &Key,
    teacher: UserId,
    id: ClassId,
    names: &[String],
) -> Result<Class, Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, id).await?;
    insert_students(&mut txn, key, id, names).await?;
    let class = get(&mut txn, key, teacher, id).await?;
    txn.commit().await?;
    Ok(class)
}

async fn insert_students(
    txn: &mut PgConnection,
    key: &Key,
    class: ClassId,
    names: &[String],
) -> Result<(), Error> {
    let existing = students(txn, key, class).await?;
    let most = crate::db::limits::all(&mut *txn)
        .await?
        .most(LimitName::ClassStudents);
    if existing.len() + names.len() > most as usize {
        return Err(Error::BadRequest(
            ClassValidationError::TooManyStudents(most).to_string(),
        ));
    }

    let mut used: HashSet<String> = existing.into_iter().map(|s| s.password).collect();
    let first = sqlx::query_scalar!(
        r#"select coalesce(max(idx) + 1, 0) as "next!" from class_student where class_id = $1"#,
        class.0,
    )
    .fetch_one(&mut *txn)
    .await?;

    for (idx, name) in (first..).zip(names) {
        let id = StudentId(Uuid::new_v4());
        let secrets = Secrets::new(key, id, &used)?;
        sqlx::query!(
            r#"
insert into class_student
    (id, class_id, idx, name, character, password_enc, card_token_enc, card_token_hash)
values ($1, $2, $3, $4, $5, $6, $7, $8)
"#,
            id.0,
            class.0,
            idx,
            name,
            (idx % i32::from(STUDENT_CHARACTERS)) as i16,
            secrets.password_enc,
            secrets.card_token_enc,
            secrets.card_token_hash,
        )
        .execute(&mut *txn)
        .await?;
        used.insert(secrets.password);
    }
    Ok(())
}

/// A new password and card for one student.
struct Secrets {
    password: String,
    password_enc: String,
    card_token_enc: String,
    card_token_hash: Vec<u8>,
}

impl Secrets {
    fn new(key: &Key, student: StudentId, used: &HashSet<String>) -> anyhow::Result<Self> {
        let password = class_secret::new_password(used)
            .ok_or_else(|| anyhow::anyhow!("a class has used every password"))?;
        let token = class_secret::new_card_token();
        Ok(Self {
            password_enc: class_secret::encrypt(key, Kind::Password, student, &password)?,
            card_token_enc: class_secret::encrypt(key, Kind::CardToken, student, &token)?,
            card_token_hash: class_secret::hash_card_token(&token),
            password,
        })
    }
}

/// Missing values stay as they are.
pub async fn update(
    db: &PgPool,
    teacher: UserId,
    id: ClassId,
    name: Option<&str>,
    age_range: Option<ClassAgeRange>,
    modules: Option<&[ModuleKind]>,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, id).await?;
    let modules: Option<Vec<i16>> =
        modules.map(|modules| modules.iter().map(|kind| *kind as i16).collect());
    sqlx::query!(
        r#"
update class
set name = coalesce($2, name),
    age_range = coalesce($3, age_range),
    modules = coalesce($4, modules),
    updated_at = now()
where id = $1
"#,
        id.0,
        name,
        age_range.map(|age| age as i16),
        modules.as_deref(),
    )
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;
    Ok(())
}

pub async fn archive(db: &PgPool, teacher: UserId, id: ClassId) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, id).await?;
    sqlx::query!(
        "update class set archived_at = now(), updated_at = now() where id = $1",
        id.0
    )
    .execute(&mut *txn)
    .await?;
    super::student::end_class_sessions(&mut txn, id.0).await?;
    super::creation::close_class_links(&mut txn, id).await?;
    txn.commit().await?;
    Ok(())
}

pub async fn delete(db: &PgPool, teacher: UserId, id: ClassId) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    // The codes made for its JIGs, and the scores that go with them
    sqlx::query!(
        r#"
delete from jig_code
using class_given_jig given, class
where jig_code.code = given.code and given.class_id = class.id
  and class.id = $1 and class.teacher_id = $2
"#,
        id.0,
        teacher.0,
    )
    .execute(&mut *txn)
    .await?;
    let deleted = sqlx::query!(
        "delete from class where id = $1 and teacher_id = $2",
        id.0,
        teacher.0
    )
    .execute(&mut *txn)
    .await?
    .rows_affected();
    txn.commit().await?;
    (deleted > 0).then_some(()).ok_or(Error::NotFound)
}

pub async fn rename_student(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    student: StudentId,
    name: &str,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class).await?;
    let renamed = sqlx::query!(
        "update class_student set name = $3 where id = $1 and class_id = $2",
        student.0,
        class.0,
        name,
    )
    .execute(&mut *txn)
    .await?
    .rows_affected();
    txn.commit().await?;
    (renamed > 0).then_some(()).ok_or(Error::NotFound)
}

/// Allowed in an archived class too: a teacher must always be able to remove a child's data.
pub async fn delete_student(
    db: &PgPool,
    teacher: UserId,
    class: ClassId,
    student: StudentId,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    // The scores of what they played
    sqlx::query!(
        r#"
delete from jig_code_session
using class_given_jig_play play, class_student student, class
where jig_code_session.id = play.session_id and play.student_id = student.id
  and student.id = $1 and student.class_id = class.id
  and class.id = $2 and class.teacher_id = $3
"#,
        student.0,
        class.0,
        teacher.0,
    )
    .execute(&mut *txn)
    .await?;
    let deleted = sqlx::query!(
        r#"
delete from class_student
using class
where class_student.id = $1 and class.id = $2 and class.teacher_id = $3
  and class_student.class_id = class.id
"#,
        student.0,
        class.0,
        teacher.0,
    )
    .execute(&mut *txn)
    .await?
    .rows_affected();
    txn.commit().await?;
    (deleted > 0).then_some(()).ok_or(Error::NotFound)
}

/// Replaces a student's password and card, clears any wait for wrong tries, and signs them out.
pub async fn new_password(
    db: &PgPool,
    key: &Key,
    teacher: UserId,
    class: ClassId,
    student: StudentId,
) -> Result<Student, Error> {
    let mut txn = db.begin().await?;
    lock(&mut txn, teacher, class).await?;

    // The old password counts as used, so the new one is always different
    let used = students(&mut txn, key, class)
        .await?
        .into_iter()
        .map(|s| s.password)
        .collect();
    let secrets = Secrets::new(key, student, &used)?;
    let updated = sqlx::query!(
        r#"
update class_student
set password_enc = $3, card_token_enc = $4, card_token_hash = $5,
    failed_tries = 0, wait_until = null
where id = $1 and class_id = $2
"#,
        student.0,
        class.0,
        secrets.password_enc,
        secrets.card_token_enc,
        secrets.card_token_hash,
    )
    .execute(&mut *txn)
    .await?
    .rows_affected();
    if updated == 0 {
        return Err(Error::NotFound);
    }
    super::student::end_sessions(&mut txn, student).await?;

    let student = students(&mut txn, key, class)
        .await?
        .into_iter()
        .find(|s| s.id == student)
        .ok_or(Error::NotFound)?;
    txn.commit().await?;
    Ok(student)
}
