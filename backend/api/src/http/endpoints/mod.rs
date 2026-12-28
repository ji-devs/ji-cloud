pub mod account;
pub mod additional_resource;
pub mod admin;
pub mod agent;
pub mod ai_creator;
pub mod animation;
pub mod assess_review;
pub mod audio;
pub mod billing;
pub mod category;
pub mod circle;
pub mod class;
pub mod connected_app;
pub mod course;
pub mod creation;
pub mod html_package;
pub mod image;
pub mod jig;
pub mod limits;
pub mod locale;
pub mod media;
pub mod meta;
pub mod module;
pub mod oauth_server;
pub mod pdf;
pub mod playlist;
pub mod resource;
pub mod say_it;
pub mod scheduler;
pub mod search;
pub mod session;
pub mod student;
pub mod student_jig;
pub mod student_picture;
pub mod tracing_alphabet;
pub mod user;
pub mod visibility;
pub mod word_puzzles;

use actix_web::web::{Bytes, Payload};
use futures::StreamExt;
use shared::media::FileKind;
use sqlx::PgExecutor;

use crate::{error, service::storage};

/// Reads an uploaded file, up to the size that admins allow for its kind.
async fn read_limited_payload(
    db: impl PgExecutor<'_>,
    mut payload: Payload,
    file_kind: FileKind,
) -> Result<Vec<u8>, error::Upload> {
    let mut data = Vec::new();
    let limit = storage::file_size_limit(&file_kind)
        .ok_or_else(|| anyhow::anyhow!("file type size limit undefined"))?;
    let limits = crate::db::limits::all(db).await?;

    while let Some(chunk) = payload.next().await {
        let chunk: Bytes = chunk?;
        if data.len() + chunk.len() > limits.bytes(limit) {
            return Err(error::Upload::FileTooLarge(limits.most(limit)));
        }
        data.extend_from_slice(&chunk);
    }

    Ok(data)
}
