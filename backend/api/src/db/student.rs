//! KidZone: finding a class by its code, and student sessions.

use chrono::{Duration, Utc};
use rand::Rng;
use sha2::{Digest, Sha256};
use shared::domain::{
    class::{display_names, ClassAgeRange, StudentId},
    limits::LimitName,
    student::{ClassDoor, StudentAtDoor, StudentMe},
};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::{
    db::limits::{self, Limits},
    error::Student as Error,
    service::class_secret::{self, Key, Kind},
};

/// Signed out after this long without a request
pub fn idle_time(limits: &Limits) -> Duration {
    Duration::minutes(i64::from(limits.most(LimitName::StudentIdleMinutes)))
}

/// Signed out after this long whatever happens
pub fn longest_time(limits: &Limits) -> Duration {
    Duration::hours(i64::from(limits.most(LimitName::StudentSignedInHours)))
}

/// Wrong codes and passwords from one network are counted over this time. Their limit is
/// generous, because a whole school can share one address, but it keeps guessing a password to
/// about a day's work.
const NETWORK_WINDOW: Duration = Duration::minutes(15);

/// A visitor's network, as stored: see [`crate::extractor::Network`].
pub type NetworkHash = [u8; 32];

/// Refuses a network with too many recent misses, before looking at what it sent. Refusing right
/// answers too is what makes the limit work.
pub async fn check_network(db: &PgPool, network: &NetworkHash) -> Result<(), Error> {
    let misses = sqlx::query_scalar!(
        r#"select count(*) as "count!" from student_sign_in_miss where network = $1 and at > $2"#,
        &network[..],
        Utc::now() - NETWORK_WINDOW,
    )
    .fetch_one(db)
    .await?;
    let most = limits::all(db).await?.most(LimitName::StudentNetworkMisses);
    (misses < i64::from(most))
        .then_some(())
        .ok_or(Error::NetworkWait)
}

pub async fn add_miss(db: &PgPool, network: &NetworkHash) -> sqlx::Result<()> {
    sqlx::query!(
        r#"
with old as (delete from student_sign_in_miss where at < now() - interval '1 day')
insert into student_sign_in_miss (network) values ($1)
"#,
        &network[..],
    )
    .execute(db)
    .await?;
    Ok(())
}

/// The class with this code, unless it's archived.
pub async fn door(db: &PgPool, code: i32) -> sqlx::Result<Option<ClassDoor>> {
    let rows = sqlx::query!(
        r#"
select class.name as class_name, s.id as "id?: StudentId", s.name as "name?",
       s.character as "character?"
from class
left join class_student s on s.class_id = class.id
where class.code = $1 and class.archived_at is null
order by s.idx
"#,
        code,
    )
    .fetch_all(db)
    .await?;

    let Some(name) = rows.first().map(|row| row.class_name.clone()) else {
        return Ok(None);
    };
    let students: Vec<_> = rows
        .into_iter()
        .filter_map(|row| Some((row.id?, row.name?, row.character?)))
        .collect();
    let names: Vec<String> = students.iter().map(|(_, name, _)| name.clone()).collect();
    Ok(Some(ClassDoor {
        name,
        students: students
            .into_iter()
            .zip(display_names(&names))
            .map(|((id, _, character), name)| StudentAtDoor {
                id,
                name,
                character,
            })
            .collect(),
    }))
}

pub async fn is_play_code(db: &PgPool, code: i32) -> sqlx::Result<bool> {
    sqlx::query_scalar!(
        r#"select exists(select 1 from jig_code where code = $1) as "exists!""#,
        code,
    )
    .fetch_one(db)
    .await
}

/// Checks a password and starts a session. Tries are counted under a lock on the student, so
/// sending many at once doesn't get around the wait.
pub async fn sign_in(
    db: &PgPool,
    key: &Key,
    code: i32,
    student: StudentId,
    password: &str,
) -> Result<String, Error> {
    let mut txn = db.begin().await?;
    let row = sqlx::query!(
        r#"
select s.password_enc, s.failed_tries, s.wait_until
from class_student s
join class on class.id = s.class_id
where s.id = $1 and class.code = $2 and class.archived_at is null
for update of s
"#,
        student.0,
        code,
    )
    .fetch_optional(&mut *txn)
    .await?
    .ok_or(Error::Wrong)?;

    if row.wait_until.is_some_and(|until| until > Utc::now()) {
        return Err(Error::StudentWait);
    }

    let right = class_secret::decrypt(key, Kind::Password, student, &row.password_enc)?;
    if right != password {
        let limits = limits::all(&mut *txn).await?;
        let tries = row.failed_tries + 1;
        let wait = i64::from(tries) >= i64::from(limits.most(LimitName::StudentPasswordTries));
        let minutes = i64::from(limits.most(LimitName::StudentPasswordWaitMinutes));
        sqlx::query!(
            "update class_student set failed_tries = $2, wait_until = $3 where id = $1",
            student.0,
            if wait { 0 } else { tries },
            wait.then(|| Utc::now() + Duration::minutes(minutes)),
        )
        .execute(&mut *txn)
        .await?;
        txn.commit().await?;
        return Err(if wait {
            Error::StudentWaitStarts
        } else {
            Error::Wrong
        });
    }

    let token = start_session(&mut txn, student).await?;
    txn.commit().await?;
    Ok(token)
}

/// Starts a session from a card's QR code. Works during a wait: the wait is for guessing, and a
/// card's token can't be guessed.
pub async fn sign_in_with_card(db: &PgPool, token: &str) -> Result<String, Error> {
    let mut txn = db.begin().await?;
    let student = sqlx::query_scalar!(
        r#"
select s.id as "id: StudentId"
from class_student s
join class on class.id = s.class_id
where s.card_token_hash = $1 and class.archived_at is null
for update of s
"#,
        class_secret::hash_card_token(token),
    )
    .fetch_optional(&mut *txn)
    .await?
    .ok_or(Error::Wrong)?;
    let token = start_session(&mut txn, student).await?;
    txn.commit().await?;
    Ok(token)
}

fn hash_token(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

async fn start_session(txn: &mut PgConnection, student: StudentId) -> anyhow::Result<String> {
    let bytes: [u8; 32] = rand::thread_rng().gen();
    let token = base64::encode_config(bytes, base64::URL_SAFE_NO_PAD);
    let limits = limits::all(&mut *txn).await?;

    sqlx::query!(
        "update class_student set failed_tries = 0, wait_until = null where id = $1",
        student.0
    )
    .execute(&mut *txn)
    .await?;
    sqlx::query!(
        "delete from student_session where student_id = $1 and (expires_at < now() or last_used < $2)",
        student.0,
        Utc::now() - idle_time(&limits),
    )
    .execute(&mut *txn)
    .await?;
    sqlx::query!(
        "insert into student_session (student_id, token_hash, expires_at) values ($1, $2, $3)",
        student.0,
        hash_token(&token),
        Utc::now() + longest_time(&limits),
    )
    .execute(&mut *txn)
    .await?;
    Ok(token)
}

/// The student a session belongs to and the session's id, if it still works. Counts as activity.
pub async fn use_session(db: &PgPool, token: &str) -> sqlx::Result<Option<(StudentId, Uuid)>> {
    let limits = limits::all(db).await?;
    let session = sqlx::query!(
        r#"
update student_session
set last_used = now()
from class_student s
join class on class.id = s.class_id
where student_session.token_hash = $1
  and student_session.expires_at > now()
  and student_session.last_used > $2
  and s.id = student_session.student_id
  and class.archived_at is null
returning s.id as "student: StudentId", student_session.id as session
"#,
        hash_token(token),
        Utc::now() - idle_time(&limits),
    )
    .fetch_optional(db)
    .await?;
    Ok(session.map(|row| (row.student, row.session)))
}

pub async fn sign_out(db: &PgPool, token: &str) -> sqlx::Result<()> {
    sqlx::query!(
        "delete from student_session where token_hash = $1",
        hash_token(token)
    )
    .execute(db)
    .await?;
    Ok(())
}

pub async fn me(db: &PgPool, student: StudentId) -> sqlx::Result<Option<StudentMe>> {
    let rows = sqlx::query!(
        r#"
select s.id as "id: StudentId", s.name, s.character, class.name as class_name,
       class.age_range as "age_range: ClassAgeRange"
from class_student s
join class on class.id = s.class_id
where s.class_id = (select class_id from class_student where id = $1)
order by s.idx
"#,
        student.0,
    )
    .fetch_all(db)
    .await?;
    let names: Vec<String> = rows.iter().map(|row| row.name.clone()).collect();
    Ok(rows
        .into_iter()
        .zip(display_names(&names))
        .find(|(row, _)| row.id == student)
        .map(|(row, name)| StudentMe {
            id: row.id,
            name,
            character: row.character,
            class_name: row.class_name,
            age_range: row.age_range,
        }))
}

/// Signs out one student everywhere, for a new password.
pub async fn end_sessions(txn: &mut PgConnection, student: StudentId) -> sqlx::Result<()> {
    sqlx::query!(
        "delete from student_session where student_id = $1",
        student.0
    )
    .execute(txn)
    .await?;
    Ok(())
}

/// Signs out a whole class, for archiving.
pub async fn end_class_sessions(txn: &mut PgConnection, class: Uuid) -> sqlx::Result<()> {
    sqlx::query!(
        r#"
delete from student_session
where student_id in (select id from class_student where class_id = $1)
"#,
        class,
    )
    .execute(txn)
    .await?;
    Ok(())
}
