//! Pictures and recordings that students add to their JIGs.

use std::collections::HashSet;

use shared::{
    domain::{class::StudentId, jig::JigId, limits::LimitName},
    media::{FileKind, MediaLibrary, PngImageFile},
};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

use crate::{
    error::StudentJig as Error,
    service::{s3, ServiceData},
};

#[derive(Clone, Copy, Debug, PartialEq, Eq, sqlx::Type)]
#[repr(i16)]
pub enum Kind {
    Picture = 0,
    Recording = 1,
}

pub async fn create(db: &PgPool, student: StudentId, kind: Kind) -> Result<Uuid, Error> {
    // It stops one student from filling the storage.
    let most = crate::db::limits::all(db)
        .await?
        .most(LimitName::StudentFiles);
    sqlx::query_scalar!(
        r#"
insert into student_media (student_id, kind)
select $1, $2 where (select count(*) from student_media where student_id = $1) < $3
returning id
"#,
        student.0,
        kind as i16,
        i64::from(most),
    )
    .fetch_optional(db)
    .await?
    .ok_or_else(|| Error::BadRequest("Too many files".into()))
}

/// After an upload that failed.
pub async fn delete(db: &PgPool, id: Uuid) -> sqlx::Result<()> {
    sqlx::query!("delete from student_media where id = $1", id)
        .execute(db)
        .await
        .map(drop)
}

/// Every file in an activity that comes from the `user` library. Pictures and recordings are
/// saved as `{ "id": …, "lib": "User" }`, wherever they are in it.
fn files_in(contents: &serde_json::Value, found: &mut HashSet<Uuid>) {
    match contents {
        serde_json::Value::Object(map) => {
            if map.get("lib").and_then(|lib| lib.as_str()) == Some("User") {
                let id = map.get("id").and_then(|id| id.as_str());
                // An unreadable id becomes one that nobody has, so it's refused
                found.insert(id.and_then(|id| id.parse().ok()).unwrap_or_default());
            }
            map.values().for_each(|value| files_in(value, found));
        }
        serde_json::Value::Array(items) => items.iter().for_each(|item| files_in(item, found)),
        _ => {}
    }
}

/// A video or another website in an activity. Students can't add those, and the studio has no way
/// to, but a request can be made up.
fn has_embed(contents: &serde_json::Value) -> bool {
    match contents {
        serde_json::Value::Object(map) => map.contains_key("Embed") || map.values().any(has_embed),
        serde_json::Value::Array(items) => items.iter().any(has_embed),
        _ => false,
    }
}

/// Ties the files in an activity to its JIG, so that they're deleted with it. Refuses files that
/// aren't this student's: anyone else's could be a teacher's or another child's. Refuses anything
/// from another website too.
pub async fn claim(
    txn: &mut PgConnection,
    student: StudentId,
    jig: JigId,
    contents: &serde_json::Value,
) -> Result<(), Error> {
    if has_embed(contents) {
        return Err(Error::BadRequest(
            "A JIG can't have a video or a website in it".into(),
        ));
    }
    let mut files = HashSet::new();
    files_in(contents, &mut files);
    let files: Vec<Uuid> = files.into_iter().collect();

    let claimed = sqlx::query!(
        r#"
update student_media set jig_id = $1, updated_at = now()
where id = any($2) and student_id = $3 and (jig_id is null or jig_id = $1)
"#,
        jig.0,
        &files,
        student.0,
    )
    .execute(&mut *txn)
    .await?
    .rows_affected();
    if claimed != files.len() as u64 {
        return Err(Error::BadRequest(
            "A picture or recording can't be used".into(),
        ));
    }
    sqlx::query!(
        r#"
update student_media set jig_id = null, updated_at = now()
where jig_id = $1 and not (id = any($2))
"#,
        jig.0,
        &files,
    )
    .execute(&mut *txn)
    .await?;
    Ok(())
}

/// Removes files that no JIG has used for a day.
pub async fn delete_unused(db: &PgPool) -> sqlx::Result<()> {
    sqlx::query!(
        "delete from student_media where jig_id is null and updated_at < now() - interval '1 day'"
    )
    .execute(db)
    .await
    .map(drop)
}

/// Deletes the files of rows that are gone. One that can't be deleted stays on the list for the
/// next time.
pub async fn delete_files(db: &PgPool, s3: &s3::Client) -> anyhow::Result<()> {
    let files = sqlx::query!(
        r#"select id, kind as "kind: Kind" from student_media_to_delete order by at limit 1000"#
    )
    .fetch_all(db)
    .await?;
    for file in files {
        let kinds: &[FileKind] = match file.kind {
            Kind::Picture => &[
                FileKind::ImagePng(PngImageFile::Original),
                FileKind::ImagePng(PngImageFile::Resized),
                FileKind::ImagePng(PngImageFile::Thumbnail),
            ],
            Kind::Recording => &[FileKind::AudioMp3],
        };
        let mut deleted = true;
        for kind in kinds {
            if let Err(e) = s3
                .try_delete_media(MediaLibrary::User, *kind, file.id)
                .await
            {
                log::error!("couldn't delete a student's file: {e:?}");
                deleted = false;
            }
        }
        if deleted {
            sqlx::query!("delete from student_media_to_delete where id = $1", file.id)
                .execute(db)
                .await?;
        }
    }
    Ok(())
}

/// Deletes the files of whatever was just removed, without keeping anyone waiting. The scheduled
/// clean-up takes care of any that are missed.
pub fn delete_files_soon(db: &PgPool, s3: Option<ServiceData<s3::Client>>) {
    let Some(s3) = s3 else {
        return;
    };
    let db = db.clone();
    actix_web::rt::spawn(async move {
        if let Err(e) = delete_files(&db, &s3).await {
            log::error!("couldn't delete students' files: {e:?}");
        }
    });
}
