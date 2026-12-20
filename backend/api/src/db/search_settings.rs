//! Search settings (the activity-text translation switch), edited by admins.

use shared::domain::admin::{
    ContentTranslationEstimate, SearchSettingsResponse, UpdateSearchSettingsRequest,
    CONTENT_TRANSLATION_USD_PER_MILLION_CHARS,
};
use sqlx::PgPool;

use crate::algolia::content::{normalize_languages, TRANSLATION_EXCERPT_CHARS};

/// Defaults used when the singleton row is missing (translation off).
fn default_settings() -> (bool, Vec<String>, i64, i64) {
    (false, vec!["en".to_owned(), "iw".to_owned()], 5_000_000, 0)
}

pub async fn get(db: &PgPool) -> sqlx::Result<SearchSettingsResponse> {
    let mut conn = db.acquire().await?;

    let row = sqlx::query!(
        //language=SQL
        r#"
select content_translation_enabled     as "enabled",
       content_translation_languages   as "languages",
       content_translation_char_budget as "char_budget",
       content_translation_chars_used  as "chars_used"
from search_settings
where singleton
"#
    )
    .fetch_optional(&mut *conn)
    .await?;

    let (enabled, languages, char_budget, chars_used) = match row {
        Some(row) => (row.enabled, row.languages, row.char_budget, row.chars_used),
        None => default_settings(),
    };

    let languages = normalize_languages(&languages);

    // Characters still to translate for the current language list: the
    // excerpt (at most TRANSLATION_EXCERPT_CHARS) of every published JIG whose
    // translations don't match its text and these languages. Each language is
    // one call; the detection call stands in for the source language, which
    // isn't translated.
    let estimate = sqlx::query!(
        //language=SQL
        r#"
select count(*)                                          as "jig_count!",
       coalesce(sum(least(length(ct.text), $2)), 0)::int8 as "chars!"
from jig_data_content_text "ct"
         inner join jig on jig.live_id = ct.jig_data_id
where jig.published_at is not null
  and ct.text <> ''
  and ct.translated_hash is distinct from (ct.text_hash || ':' || $1::text)
"#,
        languages.join(","),
        TRANSLATION_EXCERPT_CHARS as i32,
    )
    .fetch_one(&mut *conn)
    .await?;

    let chars = estimate.chars * languages.len() as i64;

    Ok(SearchSettingsResponse {
        content_translation_enabled: enabled,
        content_translation_languages: languages,
        content_translation_char_budget: char_budget,
        content_translation_chars_used: chars_used,
        estimate: ContentTranslationEstimate {
            jig_count: estimate.jig_count,
            chars,
            cost_usd: chars as f64 / 1_000_000.0 * CONTENT_TRANSLATION_USD_PER_MILLION_CHARS,
        },
    })
}

/// Why an update was rejected.
pub enum UpdateError {
    InvalidLanguage,
    InvalidBudget,
    Sqlx(sqlx::Error),
}

impl From<sqlx::Error> for UpdateError {
    fn from(e: sqlx::Error) -> Self {
        Self::Sqlx(e)
    }
}

pub async fn update(db: &PgPool, req: UpdateSearchSettingsRequest) -> Result<(), UpdateError> {
    let languages = match &req.content_translation_languages {
        Some(languages) => {
            let normalized = normalize_languages(languages);
            // every requested code must be one of the 13 JIG languages
            let requested: std::collections::HashSet<String> = languages
                .iter()
                .map(|l| {
                    shared::domain::admin::jig_language_to_google(&l.trim().to_lowercase())
                        .to_owned()
                })
                .collect();
            if requested.len() != normalized.len() {
                return Err(UpdateError::InvalidLanguage);
            }
            Some(normalized)
        }
        None => None,
    };

    if req.content_translation_char_budget.map_or(false, |b| b < 0) {
        return Err(UpdateError::InvalidBudget);
    }

    let mut txn = db.begin().await?;

    // the row is created by the migration; recreate it if someone deleted it
    sqlx::query!(
        //language=SQL
        "insert into search_settings default values on conflict (singleton) do nothing"
    )
    .execute(&mut *txn)
    .await?;

    sqlx::query!(
        //language=SQL
        r#"
update search_settings
set content_translation_enabled     = coalesce($1, content_translation_enabled),
    content_translation_languages   = coalesce($2, content_translation_languages),
    content_translation_char_budget = coalesce($3, content_translation_char_budget),
    content_translation_chars_used  = case when $4 then 0 else content_translation_chars_used end,
    updated_at                      = now()
where singleton
"#,
        req.content_translation_enabled,
        languages.as_deref(),
        req.content_translation_char_budget,
        req.reset_chars_used,
    )
    .execute(&mut *txn)
    .await?;

    txn.commit().await?;

    Ok(())
}
