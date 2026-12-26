//! Whether a search can keep to the English texts. The translations into every language are searched together, so that
//! an English word also finds what has the same word in another language: `monster` is Swedish for `pattern`.

use shared::domain::user::UserId;
use sqlx::PgPool;

/// What is searched.
#[derive(Clone, Copy, Debug)]
pub enum Searched {
    Pictures,
    Jigs,
}

/// Only plain Latin letters, without the accents and the scripts of other languages.
fn looks_english(query: &str) -> bool {
    query.is_ascii() && query.contains(|it: char| it.is_ascii_alphabetic())
}

/// Whether the words are English, as far as one can tell from their letters and the language of who searches, and
/// everything in the index has its English texts apart from the others.
pub async fn is_english(
    db: &PgPool,
    query: &str,
    searcher: Option<UserId>,
    searched: Searched,
) -> bool {
    // Without an answer everything is searched.
    check(db, query, searcher, searched)
        .await
        .unwrap_or_else(|error| {
            log::error!("failed to look up the language of a search: {:?}", error);
            false
        })
}

async fn check(
    db: &PgPool,
    query: &str,
    searcher: Option<UserId>,
    searched: Searched,
) -> sqlx::Result<bool> {
    if !looks_english(query) {
        return Ok(false);
    }

    let has_other_language = sqlx::query_scalar!(
        //language=SQL
        r#"select exists (select 1 from user_profile where user_id = $1 and language_app not like 'en%') as "exists!""#,
        searcher.map(|it| it.0),
    )
    .fetch_one(db)
    .await?;
    if has_other_language {
        return Ok(false);
    }

    // Those that the indexing job passes over don't count: they would wait for ever.
    let is_waiting = match searched {
        Searched::Pictures => {
            sqlx::query_scalar!(
                //language=SQL
                r#"
select exists (
    select 1
    from image_metadata
             inner join image_upload on image_upload.image_id = image_metadata.id
    where last_synced_at = '1970-01-01'
      and (updated_at is not null or publish_at < now())
      and processed_at is not null
) as "exists!"
"#
            )
            .fetch_one(db)
            .await?
        }
        Searched::Jigs => {
            sqlx::query_scalar!(
                //language=SQL
                r#"
select exists (
    select 1
    from jig_data
             inner join jig on jig.live_id = jig_data.id
    where last_synced_at = '1970-01-01'
      and (jig_data.updated_at is not null or jig.published_at < now())
) as "exists!"
"#
            )
            .fetch_one(db)
            .await?
        }
    };

    Ok(!is_waiting)
}

#[cfg(test)]
mod tests {
    use super::looks_english;

    #[test]
    fn only_plain_latin_letters_look_english() {
        assert!(looks_english("monster"));
        assert!(looks_english("Tu Bishvat 2"));
        for query in ["", "12", "café", "חנוכה", "shalom שלום"] {
            assert!(!looks_english(query), "{query}");
        }
    }
}
