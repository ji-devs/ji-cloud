pub(crate) mod account;
pub(crate) mod agent;
pub(crate) mod ai_creator;
pub(crate) mod animation;
pub(crate) mod audio;
pub(crate) mod billing;
pub(crate) mod category;
pub(crate) mod circle;
pub(crate) mod class;
pub(crate) mod class_given;
pub(crate) mod connected_app;
pub(crate) mod course;
pub(crate) mod creation;
pub(crate) mod entry_code;
pub mod html_package;
pub mod image;
pub(crate) mod jig;
pub mod limits;
pub(crate) mod locale;
pub(crate) mod media;
pub(crate) mod meta;
pub(crate) mod pdf;
pub(crate) mod playlist;
pub(crate) mod resource;
pub(crate) mod search_language;
pub(crate) mod search_settings;
pub(crate) mod session;
pub(crate) mod student;
pub(crate) mod student_jig;
pub(crate) mod student_media;
pub(crate) mod tracing_alphabet;
pub(crate) mod user;
pub mod visibility;

use anyhow::Context;
use ji_core::config::DB_POOL_CONNECTIONS;
use shared::domain::{
    category::CategoryId,
    course::unit::CourseUnitId,
    jig::JigId,
    meta::{
        AffiliationId, AgeRangeId, AnimationStyleId, ImageStyleId, ImageTagIndex, ResourceTypeId,
        SubjectId,
    },
};
use sqlx::{
    postgres::{PgConnectOptions, PgPool, PgPoolOptions},
    AssertSqlSafe, PgConnection,
};
use std::fmt::Write as _;
use std::time::Duration;
use tracing::{instrument, Instrument};
use uuid::Uuid;

/// Mirrors the database schema for uploads for each media kind.
///
/// ## Tuple fields:
/// * `0`: media table
/// * `1`: upload status table
/// * `2`: column name in status table, usually {media}_id
pub const UPLOADS_DB_SCHEMA: &[(&str, &str, &str)] = &[
    ("image_metadata", "image_upload", "image_id"),
    ("user_image_library", "user_image_upload", "image_id"),
    ("user_audio_library", "user_audio_upload", "audio_id"),
    (
        "animation_metadata",
        "global_animation_upload",
        "animation_id",
    ),
    ("user_pdf_library", "user_pdf_upload", "pdf_id"),
];

/// Migrations that were applied on some databases and then withdrawn from the
/// repo. They are allowed to be missing; any other applied migration that is
/// missing from `./migrations` still stops the server.
///
/// - 20261220120000 (retranslate-assets-lost-on-republish): a translation
///   backfill that ran on sandbox (and on any local database that started
///   that build) and was withdrawn to keep Google Translate costs down.
///   `20261220150000` reverses it there. On such a local database the `sqlx`
///   CLI needs `sqlx migrate run --ignore-missing`, or recreate the database.
const WITHDRAWN_MIGRATIONS: &[i64] = &[20261220120000];

async fn run_migrations(pool: &PgPool) -> anyhow::Result<()> {
    let mut migrator = sqlx::migrate!("./migrations");

    let has_migrations_table: bool =
        sqlx::query_scalar("select to_regclass('_sqlx_migrations') is not null")
            .fetch_one(pool)
            .await?;

    if has_migrations_table {
        let known: Vec<i64> = migrator.iter().map(|m| m.version).collect();
        let missing: Vec<i64> = sqlx::query_scalar(
            "select version from _sqlx_migrations where not (version = any($1)) order by version",
        )
        .bind(&known)
        .fetch_all(pool)
        .await?
        .into_iter()
        .filter(|version| !WITHDRAWN_MIGRATIONS.contains(version))
        .collect();

        if !missing.is_empty() {
            anyhow::bail!(
                "migrations {missing:?} were applied to the database but are missing from ./migrations"
            );
        }

        // Only the withdrawn migrations can be missing now, so skip sqlx's own check.
        migrator.set_ignore_missing(true);
    }

    migrator.run(pool).await?;

    Ok(())
}

pub async fn get_pool(connect_options: PgConnectOptions) -> anyhow::Result<PgPool> {
    let pool = PgPoolOptions::new()
        .max_connections(DB_POOL_CONNECTIONS)
        .connect_with(connect_options)
        .await?;

    log::info!("Running migrations, if there are any");
    run_migrations(&pool).await?;
    log::info!("Migrations complete");

    Ok(pool)
}

pub async fn get_test_pool(
    _: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<PgPool> {
    // Not with the options of sqlx, whose pools share the 20 connections of one parent: a server that still runs when
    // its test ends keeps its share, and later tests would wait for one forever.
    let pool = PgPoolOptions::new()
        .max_connections(5)
        .idle_timeout(Some(Duration::from_secs(600)))
        .acquire_timeout(Duration::from_secs(30))
        .after_connect(|conn, _| {
            Box::pin(async move {
                // Postgres takes back what such a server holds, before it has none left. It can since version 14.
                sqlx::query(
                    "select set_config('idle_session_timeout', '20s', false)
                     where current_setting('server_version_num')::int >= 140000",
                )
                .execute(conn)
                .await?;
                Ok(())
            })
        })
        .connect_with(conn_opts)
        .await
        .context("failed to connect to DATABASE_URL")?;

    println!("Pool: {:?}", pool);

    log::info!("Running migrations, if there are any");
    run_migrations(&pool).await?;
    log::info!("Migrations complete");

    Ok(pool)
}

trait Metadata: Into<Uuid> + Copy {
    const TABLE: &'static str;
}

impl Metadata for JigId {
    const TABLE: &'static str = "jig";
}

impl Metadata for AffiliationId {
    const TABLE: &'static str = "affiliation";
}

impl Metadata for ResourceTypeId {
    const TABLE: &'static str = "resource_type";
}

impl Metadata for ImageStyleId {
    const TABLE: &'static str = "style";
}

impl Metadata for AnimationStyleId {
    const TABLE: &'static str = "style";
}

impl Metadata for AgeRangeId {
    const TABLE: &'static str = "age_range";
}

impl Metadata for CategoryId {
    const TABLE: &'static str = "category";
}

impl Metadata for SubjectId {
    const TABLE: &'static str = "subject";
}

impl Metadata for CourseUnitId {
    const TABLE: &'static str = "unit";
}

#[instrument(skip(conn, meta))]
async fn recycle_metadata<'a, T: Metadata>(
    conn: &mut PgConnection,
    table: &str,
    id: Uuid,
    meta: &[T],
) -> sqlx::Result<()> {
    // [Ty] Necessary because for reasons unknown to me, I cannot pass T::TABLE directly into the
    // the info_span! macro as an argument.
    let table_name_suffix = T::TABLE;

    sqlx::query(AssertSqlSafe(format!(
        "delete from {0}_{1} where {0}_id = $1",
        table, table_name_suffix
    )))
    .bind(id)
    .execute(&mut *conn)
    .instrument(tracing::info_span!(
        "delete {}_{}",
        table,
        table_name_suffix
    ))
    .await?;

    for meta in meta.chunks(i16::MAX as usize - 1) {
        let query = generate_metadata_insert(table, T::TABLE, meta.len());

        let mut query = sqlx::query(AssertSqlSafe(query)).bind(id);

        for meta in meta {
            let uuid: Uuid = meta.clone().into();
            query = query.bind(uuid);
        }

        query
            .execute(&mut *conn)
            .instrument(tracing::info_span!("insert metadata"))
            .await?;
    }

    Ok(())
}

fn generate_metadata_insert(base_table: &str, meta_kind: &str, binds: usize) -> String {
    debug_assert_ne!(binds, 0);
    debug_assert_ne!(binds, i16::MAX as usize);

    tracing::debug!("Table {}_{}", base_table, meta_kind);

    let mut s = format!(
        "insert into {0}_{1} ({0}_id, {1}_id) values($1, $2)",
        base_table, meta_kind
    );

    for i in 1..binds {
        write!(s, ", ($1, ${})", i + 2).expect("write to String shouldn't fail");
    }

    s
}

trait TagIndex: Into<i16> + Copy {}

impl TagIndex for ImageTagIndex {}

async fn recycle_tags<T: TagIndex>(
    conn: &mut PgConnection,
    table: &str,
    id: Uuid,
    tag_index: &[T],
) -> sqlx::Result<()> {
    sqlx::query(AssertSqlSafe(format!(
        "delete from {0}_tag_join where {0}_id = $1",
        table,
    )))
    .bind(id)
    .execute(&mut *conn)
    .await?;

    for chunk in tag_index.chunks(i16::MAX as usize - 1) {
        let query = generate_tag_insert(table, chunk.len());

        let mut query = sqlx::query(AssertSqlSafe(query)).bind(id);

        for tag in chunk {
            let tag: i16 = tag.clone().into();
            query = query.bind(tag);
        }

        query.execute(&mut *conn).await?;
    }

    Ok(())
}

fn generate_tag_insert(base_table: &str, binds: usize) -> String {
    debug_assert_ne!(binds, 0);
    debug_assert_ne!(binds, i16::MAX as usize);

    let mut s = format!(
        "insert into {0}_tag_join ({0}_id, tag_index) values($1, $2)",
        base_table,
    );

    for i in 1..binds {
        write!(s, ", ($1, ${})", i + 2).expect("write to String shouldn't fail");
    }

    s
}

pub(crate) const fn nul_if_empty<T>(arr: &[T]) -> Option<&[T]> {
    if arr.is_empty() {
        None
    } else {
        Some(arr)
    }
}
