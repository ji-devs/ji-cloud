//! Tracing alphabets: languages added by teachers for the Tracing module.

use shared::domain::{
    jig::TextDirection,
    module::body::tracing::{Guide, LetterCase, Stroke},
    tracing_alphabet::{
        AlphabetSource, TracingAlphabet, TracingAlphabetCreateRequest, TracingAlphabetId,
        TracingAlphabetSummary, TracingAlphabetUpdateRequest, TracingGlyph,
    },
    user::{UserId, UserScope},
};
use sqlx::{types::Json, PgConnection, PgPool};

/// Whether the user is an admin.
pub async fn is_admin(db: &PgPool, user_id: UserId) -> sqlx::Result<bool> {
    sqlx::query!(
        r#"select exists(select 1 from user_scope where user_id = $1 and scope = $2) as "admin!""#,
        user_id.0,
        UserScope::Admin as i16,
    )
    .fetch_one(db)
    .await
    .map(|row| row.admin)
}

/// Visible alphabets (and hidden ones when `include_hidden`), by name.
pub async fn list(
    db: &PgPool,
    user_id: UserId,
    is_admin: bool,
    include_hidden: bool,
) -> sqlx::Result<Vec<TracingAlphabetSummary>> {
    let rows = sqlx::query!(
        r#"
select a.id as "id: TracingAlphabetId",
       a.name,
       a.direction as "direction: TextDirection",
       a.has_case,
       a.created_by as "created_by: UserId",
       a.hidden,
       (select count(*) from tracing_glyph g where g.alphabet_id = a.id) as "glyph_count!",
       (select count(*) from tracing_glyph g
            where g.alphabet_id = a.id and jsonb_array_length(g.strokes) > 0) as "ready_count!"
from tracing_alphabet a
where not a.hidden or $1
order by lower(a.name), a.created_at
"#,
        include_hidden,
    )
    .fetch_all(db)
    .await?;

    Ok(rows
        .into_iter()
        .map(|row| TracingAlphabetSummary {
            id: row.id,
            name: row.name,
            direction: row.direction,
            has_case: row.has_case,
            glyph_count: row.glyph_count as u16,
            ready_count: row.ready_count as u16,
            can_edit: is_admin || row.created_by == user_id,
            created_by: row.created_by,
            hidden: row.hidden,
        })
        .collect())
}

/// Who created an alphabet, and whether it is hidden. `None` if it doesn't exist.
pub async fn owner(db: &PgPool, id: TracingAlphabetId) -> sqlx::Result<Option<(UserId, bool)>> {
    sqlx::query!(
        r#"select created_by as "created_by: UserId", hidden from tracing_alphabet where id = $1"#,
        id.0,
    )
    .fetch_optional(db)
    .await
    .map(|row| row.map(|row| (row.created_by, row.hidden)))
}

/// A full alphabet with its glyphs.
pub async fn get(db: &PgPool, id: TracingAlphabetId) -> sqlx::Result<Option<TracingAlphabet>> {
    let Some(alphabet) = sqlx::query!(
        r#"
select id as "id: TracingAlphabetId",
       name,
       direction as "direction: TextDirection",
       source as "source: AlphabetSource",
       has_case,
       created_by as "created_by: UserId",
       hidden,
       created_at,
       coalesce(updated_at, created_at) as "updated_at!"
from tracing_alphabet
where id = $1
"#,
        id.0,
    )
    .fetch_optional(db)
    .await?
    else {
        return Ok(None);
    };

    let glyphs = sqlx::query!(
        r#"
select idx,
       label,
       letter_case as "letter_case: LetterCase",
       guide as "guide: Json<Guide>",
       strokes as "strokes: Json<Vec<Stroke>>",
       lane_width
from tracing_glyph
where alphabet_id = $1
order by idx
"#,
        id.0,
    )
    .fetch_all(db)
    .await?
    .into_iter()
    .map(|row| TracingGlyph {
        label: row.label,
        order: row.idx as u16,
        case: row.letter_case,
        guide: row.guide.0,
        strokes: row.strokes.0,
        lane_width: row.lane_width,
    })
    .collect();

    Ok(Some(TracingAlphabet {
        id: alphabet.id,
        name: alphabet.name,
        direction: alphabet.direction,
        source: alphabet.source,
        has_case: alphabet.has_case,
        glyphs,
        created_by: alphabet.created_by,
        hidden: alphabet.hidden,
        created_at: alphabet.created_at,
        updated_at: alphabet.updated_at,
    }))
}

/// Create an alphabet and its glyphs (without strokes). Names and labels are stored trimmed.
pub async fn create(
    txn: &mut PgConnection,
    created_by: UserId,
    req: &TracingAlphabetCreateRequest,
) -> sqlx::Result<TracingAlphabetId> {
    let id = sqlx::query!(
        r#"
insert into tracing_alphabet (name, direction, source, has_case, created_by)
values ($1, $2, $3, $4, $5)
returning id as "id: TracingAlphabetId"
"#,
        req.name.trim(),
        req.direction as i16,
        req.source as i16,
        req.has_case,
        created_by.0,
    )
    .fetch_one(&mut *txn)
    .await?
    .id;

    for (idx, glyph) in req.glyphs.iter().enumerate() {
        sqlx::query!(
            r#"
insert into tracing_glyph (alphabet_id, idx, label, letter_case, guide, lane_width)
values ($1, $2, $3, $4, $5, $6)
"#,
            id.0,
            idx as i16,
            glyph.label.trim(),
            glyph.case.map(|c| c as i16),
            Json(&glyph.guide) as _,
            glyph.lane_width,
        )
        .execute(&mut *txn)
        .await?;
    }

    Ok(id)
}

/// Change name, direction or case. Returns false if the alphabet doesn't exist.
pub async fn update(
    db: &PgPool,
    id: TracingAlphabetId,
    req: &TracingAlphabetUpdateRequest,
) -> sqlx::Result<bool> {
    let res = sqlx::query!(
        r#"
update tracing_alphabet
set name = coalesce($2, name),
    direction = coalesce($3, direction),
    has_case = coalesce($4, has_case),
    updated_at = now()
where id = $1
"#,
        id.0,
        req.name.as_deref().map(str::trim),
        req.direction.map(|d| d as i16),
        req.has_case,
    )
    .execute(db)
    .await?;
    Ok(res.rows_affected() > 0)
}

/// Set one glyph's strokes and lane width. Returns false if the glyph doesn't exist.
pub async fn update_glyph(
    db: &PgPool,
    id: TracingAlphabetId,
    idx: u16,
    strokes: &[Stroke],
    lane_width: f32,
) -> sqlx::Result<bool> {
    let mut txn = db.begin().await?;
    let res = sqlx::query!(
        r#"
update tracing_glyph set strokes = $3, lane_width = $4
where alphabet_id = $1 and idx = $2
"#,
        id.0,
        idx as i16,
        Json(strokes) as _,
        lane_width,
    )
    .execute(&mut *txn)
    .await?;
    if res.rows_affected() > 0 {
        sqlx::query!(
            "update tracing_alphabet set updated_at = now() where id = $1",
            id.0
        )
        .execute(&mut *txn)
        .await?;
    }
    txn.commit().await?;
    Ok(res.rows_affected() > 0)
}

/// Delete an alphabet (its glyphs go with it). Returns false if it didn't exist.
pub async fn delete(db: &PgPool, id: TracingAlphabetId) -> sqlx::Result<bool> {
    let res = sqlx::query!("delete from tracing_alphabet where id = $1", id.0)
        .execute(db)
        .await?;
    Ok(res.rows_affected() > 0)
}

/// Hide or show an alphabet for everyone. Returns false if it doesn't exist.
pub async fn set_hidden(db: &PgPool, id: TracingAlphabetId, hidden: bool) -> sqlx::Result<bool> {
    let res = sqlx::query!(
        "update tracing_alphabet set hidden = $2, updated_at = now() where id = $1",
        id.0,
        hidden,
    )
    .execute(db)
    .await?;
    Ok(res.rows_affected() > 0)
}
