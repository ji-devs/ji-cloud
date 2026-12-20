//! Search inside JIGs: activity text for the JIG index.
//!
//! * [`compute_segments`] extracts the text of each activity of a live JIG.
//! * [`ContentFields`] are the per-activity fields added to the Algolia record,
//!   and [`fit_record`] keeps the record under [`MAX_RECORD_BYTES`].
//! * [`select_match`] turns a search hit's snippet/highlight results into the
//!   snippet and matched activity shown on the result card.
//!
//! Nothing here logs activity text.

use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use shared::domain::{
    jig::{SNIPPET_HIGHLIGHT_POST_TAG, SNIPPET_HIGHLIGHT_PRE_TAG},
    module::{body::Body, ModuleKind},
    search::hebrew::{
        contains_arabic_letters, contains_hebrew_letters, content_he_variants, hebrew_variants,
        strip_niqqud,
    },
};
use uuid::Uuid;

/// Maximum size of one serialized JIG record. Algolia rejects records over the
/// plan's limit ("Record is too big"); 10 KB is safe on every plan.
pub(crate) const MAX_RECORD_BYTES: usize = 9_500;

/// Characters of activity text sent for translation per JIG (decision Q4).
pub(crate) const TRANSLATION_EXCERPT_CHARS: usize = 400;

/// Algolia language codes for `indexLanguages` / `queryLanguages`: the JIG
/// languages except Yiddish (Algolia has no `yi`). Google's `iw` is `he` here.
pub(crate) const ALGOLIA_LANGUAGES: [&str; 12] = [
    "en", "he", "es", "pt", "ru", "fr", "nl", "sv", "ar", "de", "hu", "it",
];

/// Query languages when the query gives no hint (decision Q5).
pub(crate) const DEFAULT_QUERY_LANGUAGES: [&str; 2] = ["en", "he"];

/// One activity's text, as stored in `jig_data_content_text.segments`.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub(crate) struct Segment {
    pub module_id: Uuid,
    /// Survives publishing (the module id doesn't), so search results resolve
    /// the live module through it.
    pub stable_id: Uuid,
    /// The activity's number as the editor and player show it (cover = 1).
    pub position: u32,
    pub kind: ModuleKind,
    pub text: String,
}

/// A module of a live JIG, as read from `jig_data_module`.
pub(crate) struct ModuleRow {
    pub id: Uuid,
    pub stable_id: Uuid,
    pub kind: ModuleKind,
    pub contents: serde_json::Value,
}

/// Extracts the text of each activity. `modules` must be in JIG order. A
/// module whose body doesn't parse is skipped (never fails the batch).
pub(crate) fn compute_segments(modules: Vec<ModuleRow>) -> Vec<Segment> {
    modules
        .into_iter()
        .enumerate()
        .filter_map(|(index, module)| {
            let body = Body::transform_response_kind(module.contents, module.kind).ok()?;
            let text = body.searchable_text().join("\n");
            if text.is_empty() {
                return None;
            }
            Some(Segment {
                module_id: module.id,
                stable_id: module.stable_id,
                position: index as u32 + 1,
                kind: module.kind,
                text,
            })
        })
        .collect()
}

/// All segments' text joined with newlines.
pub(crate) fn joined_text(segments: &[Segment]) -> String {
    segments
        .iter()
        .map(|s| s.text.as_str())
        .collect::<Vec<_>>()
        .join("\n")
}

pub(crate) fn text_hash(text: &str) -> String {
    format!("{:x}", Sha256::digest(text.as_bytes()))
}

/// Normalizes a language list (Google codes): `he` → `iw`, lowercase, sorted,
/// deduplicated, limited to the 13 JIG languages.
pub(crate) fn normalize_languages<S: AsRef<str>>(languages: &[S]) -> Vec<String> {
    let mut out: Vec<String> = languages
        .iter()
        .map(|l| l.as_ref().trim().to_lowercase())
        .map(|l| shared::domain::admin::jig_language_to_google(&l).to_owned())
        .filter(|l| shared::domain::admin::CONTENT_TRANSLATION_LANGUAGES.contains(&l.as_str()))
        .collect();
    out.sort();
    out.dedup();
    out
}

/// `translated_hash` for a text hash and a normalized language list.
pub(crate) fn translated_hash(text_hash: &str, languages: &[String]) -> String {
    format!("{}:{}", text_hash, languages.join(","))
}

/// The text hash a `translated_hash` was made from.
pub(crate) fn translated_hash_source(translated_hash: &str) -> Option<&str> {
    translated_hash.split_once(':').map(|(hash, _)| hash)
}

/// The first ~`max_chars` characters of `text`, cut at a word boundary.
pub(crate) fn translation_excerpt(text: &str, max_chars: usize) -> String {
    let text = text.trim();
    match text.char_indices().nth(max_chars) {
        None => text.to_owned(),
        Some((cut, _)) => {
            let head = &text[..cut];
            // the next char is the first one left out: if it's whitespace we
            // already end on a word boundary
            let ends_on_boundary = text[cut..].starts_with(char::is_whitespace);
            let head = if ends_on_boundary {
                head
            } else {
                match head.rfind(char::is_whitespace) {
                    Some(space) if space > 0 => &head[..space],
                    _ => head,
                }
            };
            head.trim_end().to_owned()
        }
    }
}

/// Where a content entry came from, retrieved with each hit.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub(crate) struct ContentModuleRef {
    pub module_id: Uuid,
    pub stable_id: Uuid,
    pub position: u32,
    pub kind: ModuleKind,
}

/// The activity-text fields of a JIG record. `content_text`,
/// `content_he_variants` and `content_modules` are aligned: entry `i` of each
/// belongs to the same activity.
#[derive(Serialize, Debug, Clone, Default, PartialEq)]
pub(crate) struct ContentFields {
    pub content_text: Vec<String>,
    pub content_he_variants: Vec<String>,
    pub content_modules: Vec<ContentModuleRef>,
    /// Translated excerpts (empty while translation is off).
    pub translated_content_text: Vec<String>,
    /// Hebrew variants of the Hebrew translated excerpt, if any.
    pub translated_content_he_variants: String,
}

impl ContentFields {
    /// Builds the fields from the stored row. Translations are only used if
    /// they were made from the current text.
    pub fn new(
        segments: &[Segment],
        text_hash: &str,
        translated_excerpt: &HashMap<String, String>,
        translated_hash: Option<&str>,
    ) -> Self {
        let translations_current =
            translated_hash.and_then(translated_hash_source) == Some(text_hash);

        let (translated_content_text, translated_content_he_variants) = if translations_current {
            let mut languages: Vec<&String> = translated_excerpt.keys().collect();
            languages.sort();
            let texts = languages
                .iter()
                .filter_map(|lang| translated_excerpt.get(*lang))
                .filter(|text| !text.trim().is_empty())
                .cloned()
                .collect();
            let he_variants = translated_excerpt
                .get("iw")
                .or_else(|| translated_excerpt.get("he"))
                .map(|text| content_he_variants(text))
                .unwrap_or_default();
            (texts, he_variants)
        } else {
            (Vec::new(), String::new())
        };

        Self {
            content_text: segments.iter().map(|s| s.text.clone()).collect(),
            content_he_variants: segments
                .iter()
                .map(|s| content_he_variants(&s.text))
                .collect(),
            content_modules: segments
                .iter()
                .map(|s| ContentModuleRef {
                    module_id: s.module_id,
                    stable_id: s.stable_id,
                    position: s.position,
                    kind: s.kind,
                })
                .collect(),
            translated_content_text,
            translated_content_he_variants,
        }
    }

    fn insert_into(&self, map: &mut serde_json::Map<String, serde_json::Value>) {
        if let Ok(serde_json::Value::Object(fields)) = serde_json::to_value(self) {
            map.extend(fields);
        }
    }

    fn remove_activity(&mut self, index: usize) {
        self.content_text.remove(index);
        self.content_he_variants.remove(index);
        self.content_modules.remove(index);
    }
}

/// Serialized size of a record as sent to Algolia (fields plus `objectID`).
fn record_size(map: &serde_json::Map<String, serde_json::Value>, object_id: &str) -> usize {
    // `"objectID":"<id>",` adds the id plus 14 bytes of JSON
    serde_json::to_vec(map).map_or(usize::MAX, |v| v.len()) + object_id.len() + 14
}

/// Shortens `text` by at least `bytes` bytes, cutting at a word boundary.
fn shorten(text: &mut String, bytes: usize) {
    let target = text.len().saturating_sub(bytes.max(1));
    if target == 0 {
        text.clear();
        return;
    }
    let mut cut = target;
    while !text.is_char_boundary(cut) {
        cut -= 1;
    }
    let cut = match text[..cut].rfind(char::is_whitespace) {
        Some(space) if space > 0 => space,
        _ => cut,
    };
    text.truncate(cut);
    let trimmed_len = text.trim_end().len();
    text.truncate(trimmed_len);
}

/// Result of [`fit_record`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct FitResult {
    pub size: usize,
    pub trimmed: bool,
}

/// Adds the content fields to `base` (the existing record fields) and trims
/// the content until the record fits in `max_bytes`:
/// 1. drop translated excerpts (and their Hebrew variants);
/// 2. shorten `content_he_variants`, from the last activity backwards;
/// 3. shorten `content_text`, from the last activity backwards, at word
///    boundaries; an activity whose text is gone is removed from all three
///    aligned arrays.
/// The existing fields are never touched (if they alone are too big the
/// record is sent as is and Algolia decides).
pub(crate) fn fit_record(
    mut base: serde_json::Map<String, serde_json::Value>,
    object_id: &str,
    mut content: ContentFields,
    max_bytes: usize,
) -> (serde_json::Map<String, serde_json::Value>, FitResult) {
    let measure = |content: &ContentFields, base: &serde_json::Map<String, serde_json::Value>| {
        let mut map = base.clone();
        content.insert_into(&mut map);
        record_size(&map, object_id)
    };

    let mut size = measure(&content, &base);
    let mut trimmed = false;

    // 1. translated excerpts
    if size > max_bytes && !content.translated_content_he_variants.is_empty() {
        content.translated_content_he_variants.clear();
        trimmed = true;
        size = measure(&content, &base);
    }
    while size > max_bytes && !content.translated_content_text.is_empty() {
        content.translated_content_text.pop();
        trimmed = true;
        size = measure(&content, &base);
    }

    // 2. Hebrew variants, last activity first
    let mut i = content.content_he_variants.len();
    while size > max_bytes && i > 0 {
        let entry = &mut content.content_he_variants[i - 1];
        if entry.is_empty() {
            i -= 1;
            continue;
        }
        shorten(entry, size - max_bytes);
        trimmed = true;
        size = measure(&content, &base);
    }

    // 3. activity text, last activity first
    while size > max_bytes && !content.content_text.is_empty() {
        let last = content.content_text.len() - 1;
        shorten(&mut content.content_text[last], size - max_bytes);
        if content.content_text[last].is_empty() {
            content.remove_activity(last);
        }
        trimmed = true;
        size = measure(&content, &base);
    }

    content.insert_into(&mut base);
    (base, FitResult { size, trimmed })
}

/// Query languages for a search (decision Q5): the language filter if it's
/// one Algolia supports, else Hebrew letters → `he`, Arabic letters → `ar`,
/// else English and Hebrew.
pub(crate) fn query_languages(language_filter: Option<&str>, query: &str) -> Vec<&'static str> {
    if let Some(language) = language_filter {
        let language = language.trim().to_lowercase();
        let language = if language == "iw" {
            "he".to_owned()
        } else {
            language
        };
        if let Some(found) = ALGOLIA_LANGUAGES.iter().find(|l| **l == language) {
            return vec![*found];
        }
    }
    if contains_hebrew_letters(query) {
        vec!["he"]
    } else if contains_arabic_letters(query) {
        vec!["ar"]
    } else {
        DEFAULT_QUERY_LANGUAGES.to_vec()
    }
}

#[derive(Deserialize, Debug, Clone, Copy, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub(crate) enum MatchLevel {
    #[default]
    None,
    Partial,
    Full,
}

#[derive(Deserialize, Debug, Clone, Default)]
pub(crate) struct SnippetValue {
    #[serde(default)]
    pub value: String,
    #[serde(rename = "matchLevel", default)]
    pub match_level: MatchLevel,
}

/// `_snippetResult` of a JIG hit.
#[derive(Deserialize, Debug, Clone, Default)]
pub(crate) struct JigSnippetResult {
    #[serde(default)]
    pub content_text: Vec<SnippetValue>,
    #[serde(default)]
    pub content_he_variants: Vec<SnippetValue>,
    #[serde(default)]
    pub translated_content_text: Vec<SnippetValue>,
    #[serde(default)]
    pub translated_content_he_variants: Option<SnippetValue>,
}

/// A JIG search hit.
#[derive(Deserialize, Debug, Clone)]
pub(crate) struct JigHit {
    #[serde(rename = "objectID")]
    pub object_id: String,
    #[serde(rename = "_snippetResult", default)]
    pub snippet_result: Option<JigSnippetResult>,
    #[serde(rename = "_highlightResult", default)]
    pub highlight_result: Option<HashMap<String, serde_json::Value>>,
    #[serde(default)]
    pub content_modules: Vec<ContentModuleRef>,
}

/// Why a JIG matched inside its activities.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct SearchMatch {
    /// HTML-escaped excerpt; only the highlight tags are markup.
    pub snippet: Option<String>,
    /// The first activity that matched, and how many others did.
    pub activity: Option<(ContentModuleRef, u32)>,
}

fn any_full_match(value: &serde_json::Value) -> bool {
    match value {
        serde_json::Value::Array(items) => items.iter().any(any_full_match),
        serde_json::Value::Object(map) => match map.get("matchLevel") {
            Some(level) => level.as_str() == Some("full"),
            None => map.values().any(any_full_match),
        },
        _ => false,
    }
}

/// Picks the snippet and matched activity for a hit (decisions Q7, Q11).
///
/// `highlight_result` only covers the existing (non-content) fields: when one
/// of them matched every query word, the match is explained by them and no
/// snippet is shown.
pub(crate) fn select_match(hit: &JigHit, query: &str) -> Option<SearchMatch> {
    select_raw_match(hit, query).map(|found| SearchMatch {
        snippet: found
            .snippet
            .map(|raw| render_snippet(&raw))
            .filter(|s| !s.is_empty()),
        activity: found.activity,
    })
}

/// Algolia's highlight tags (see `search_jig`): private-use characters that
/// can't be confused with anything an author wrote, unlike `<mark>`.
pub(crate) const QUERY_PRE_TAG: &str = "\u{E000}";
pub(crate) const QUERY_POST_TAG: &str = "\u{E001}";

/// Turns a raw Algolia snippet (unescaped text, highlighted with
/// [`QUERY_PRE_TAG`]/[`QUERY_POST_TAG`]) into the API's form: HTML-escaped
/// text whose only markup is `<mark>`…`</mark>` around the matched words.
pub(crate) fn render_snippet(raw: &str) -> String {
    let escaped = escape_html(raw);
    let mut out = String::with_capacity(escaped.len() + 16);
    let mut open = false;
    for c in escaped.chars() {
        match c {
            '\u{E000}' if !open => {
                out.push_str(SNIPPET_HIGHLIGHT_PRE_TAG);
                open = true;
            }
            '\u{E001}' if open => {
                out.push_str(SNIPPET_HIGHLIGHT_POST_TAG);
                open = false;
            }
            // stray or nested tags are dropped
            '\u{E000}' | '\u{E001}' => {}
            c => out.push(c),
        }
    }
    if open {
        out.push_str(SNIPPET_HIGHLIGHT_POST_TAG);
    }
    out
}

fn escape_html(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for c in text.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            c => out.push(c),
        }
    }
    out
}

/// [`select_match`] on raw (unescaped, Algolia-tagged) snippets.
fn select_raw_match(hit: &JigHit, query: &str) -> Option<SearchMatch> {
    let (pre_tag, post_tag) = (QUERY_PRE_TAG, QUERY_POST_TAG);
    let snippets = hit.snippet_result.as_ref()?;

    if hit
        .highlight_result
        .as_ref()
        .map_or(false, |h| h.values().any(any_full_match))
    {
        return None;
    }

    let level =
        |list: &[SnippetValue], i: usize| list.get(i).map_or(MatchLevel::None, |s| s.match_level);
    let count = snippets
        .content_text
        .len()
        .max(snippets.content_he_variants.len());
    let activity_level = |i: usize| {
        level(&snippets.content_text, i).max_level(level(&snippets.content_he_variants, i))
    };

    let best = (0..count)
        .find(|i| activity_level(*i) == MatchLevel::Full)
        .or_else(|| (0..count).find(|i| activity_level(*i) == MatchLevel::Partial));

    if let Some(i) = best {
        let more_count = (0..count)
            .filter(|j| *j != i && activity_level(*j) != MatchLevel::None)
            .count() as u32;

        let snippet = snippets.content_text.get(i).map(|s| {
            if s.match_level != MatchLevel::None {
                s.value.clone()
            } else {
                // matched only through a Hebrew variant (prefix or niqqud):
                // highlight the words whose variants match the query
                highlight_variant_matches(&s.value, query, pre_tag, post_tag)
            }
        });

        return Some(SearchMatch {
            snippet: snippet.filter(|s| !s.is_empty()),
            activity: hit.content_modules.get(i).cloned().map(|m| (m, more_count)),
        });
    }

    // Translated excerpts can span several activities: snippet only.
    let translated = &snippets.translated_content_text;
    let translated_best = translated
        .iter()
        .find(|s| s.match_level == MatchLevel::Full)
        .or_else(|| {
            translated
                .iter()
                .find(|s| s.match_level == MatchLevel::Partial)
        });
    if let Some(s) = translated_best {
        return Some(SearchMatch {
            snippet: Some(s.value.clone()).filter(|s| !s.is_empty()),
            activity: None,
        });
    }

    if snippets
        .translated_content_he_variants
        .as_ref()
        .map_or(false, |s| s.match_level != MatchLevel::None)
    {
        // the Hebrew translation matched through a variant
        let hebrew = translated
            .iter()
            .find(|s| contains_hebrew_letters(&s.value));
        if let Some(s) = hebrew {
            return Some(SearchMatch {
                snippet: Some(highlight_variant_matches(
                    &s.value, query, pre_tag, post_tag,
                ))
                .filter(|s| !s.is_empty()),
                activity: None,
            });
        }
    }

    None
}

trait MaxLevel {
    fn max_level(self, other: Self) -> Self;
}

impl MaxLevel for MatchLevel {
    fn max_level(self, other: Self) -> Self {
        let rank = |l: Self| match l {
            Self::None => 0,
            Self::Partial => 1,
            Self::Full => 2,
        };
        if rank(other) > rank(self) {
            other
        } else {
            self
        }
    }
}

fn is_hebrew_char(c: char) -> bool {
    ('\u{0591}'..='\u{05C7}').contains(&c) || ('\u{05D0}'..='\u{05EA}').contains(&c)
}

/// Wraps the Hebrew words of `text` (a raw Algolia snippet without
/// highlights; escaped later by [`render_snippet`]) whose niqqud-free or
/// prefix-stripped forms match a query word.
/// The last query word may match as a prefix (Algolia's prefix search).
pub(crate) fn highlight_variant_matches(
    text: &str,
    query: &str,
    pre_tag: &str,
    post_tag: &str,
) -> String {
    let query = strip_niqqud(query);
    let query_words: Vec<&str> = query
        .split(|c: char| !is_hebrew_char(c))
        .filter(|w| !w.is_empty())
        .collect();
    if query_words.is_empty() {
        return text.to_owned();
    }
    let last = query_words.len() - 1;

    let matches = |word: &str| {
        let mut forms: HashSet<String> = hebrew_variants(word).into_iter().collect();
        forms.insert(strip_niqqud(word));
        forms.iter().any(|form| {
            query_words
                .iter()
                .enumerate()
                .any(|(i, q)| form.as_str() == *q || (i == last && form.starts_with(q)))
        })
    };

    let mut out = String::with_capacity(text.len() + 16);
    let mut word = String::new();
    let flush = |word: &mut String, out: &mut String| {
        if word.is_empty() {
            return;
        }
        if matches(word) {
            out.push_str(pre_tag);
            out.push_str(word);
            out.push_str(post_tag);
        } else {
            out.push_str(word);
        }
        word.clear();
    };
    for c in text.chars() {
        if is_hebrew_char(c) {
            word.push(c);
        } else {
            flush(&mut word, &mut out);
            out.push(c);
        }
    }
    flush(&mut word, &mut out);
    out
}

/// A JIG's stored content text, as the indexing job needs it.
pub(crate) struct StoredContent {
    pub segments: Vec<Segment>,
    pub text_hash: String,
    pub translated_excerpt: HashMap<String, String>,
    pub translated_hash: Option<String>,
}

/// Makes sure every live `jig_data` in `jig_data_ids` has an up-to-date
/// `jig_data_content_text` row (inserting or updating it when the extracted
/// segments changed) and returns the rows. Translations are kept when the
/// text changes; [`ContentFields::new`] ignores them until they are redone.
pub(crate) async fn ensure_content_rows(
    txn: &mut sqlx::PgConnection,
    jig_data_ids: &[Uuid],
) -> sqlx::Result<HashMap<Uuid, StoredContent>> {
    let modules = sqlx::query!(
        //language=SQL
        r#"
select jig_data_id,
       id,
       stable_id,
       kind      as "kind: ModuleKind",
       contents
from jig_data_module
where jig_data_id = any ($1)
order by jig_data_id, "index"
"#,
        jig_data_ids
    )
    .fetch_all(&mut *txn)
    .await?;

    let mut modules_by_jig: HashMap<Uuid, Vec<ModuleRow>> = HashMap::new();
    for module in modules {
        modules_by_jig
            .entry(module.jig_data_id)
            .or_default()
            .push(ModuleRow {
                id: module.id,
                stable_id: module.stable_id,
                kind: module.kind,
                contents: module.contents,
            });
    }

    let existing = sqlx::query!(
        //language=SQL
        r#"
select jig_data_id,
       text_hash,
       segments,
       translated_excerpt,
       translated_hash
from jig_data_content_text
where jig_data_id = any ($1)
"#,
        jig_data_ids
    )
    .fetch_all(&mut *txn)
    .await?;

    let mut existing: HashMap<Uuid, StoredContent> = existing
        .into_iter()
        .map(|row| {
            (
                row.jig_data_id,
                StoredContent {
                    // an undecodable value is treated as stale and rewritten
                    segments: serde_json::from_value(row.segments).unwrap_or_default(),
                    text_hash: row.text_hash,
                    translated_excerpt: serde_json::from_value(row.translated_excerpt)
                        .unwrap_or_default(),
                    translated_hash: row.translated_hash,
                },
            )
        })
        .collect();

    let mut out = HashMap::with_capacity(jig_data_ids.len());

    for jig_data_id in jig_data_ids {
        let segments = compute_segments(modules_by_jig.remove(jig_data_id).unwrap_or_default());
        let text = joined_text(&segments);
        let hash = text_hash(&text);

        match existing.remove(jig_data_id) {
            Some(stored) if stored.text_hash == hash && stored.segments == segments => {
                out.insert(*jig_data_id, stored);
            }
            stored => {
                sqlx::query!(
                    //language=SQL
                    r#"
insert into jig_data_content_text (jig_data_id, text, text_hash, segments, updated_at)
values ($1, $2, $3, $4, now())
on conflict (jig_data_id) do update
    set text       = excluded.text,
        text_hash  = excluded.text_hash,
        segments   = excluded.segments,
        updated_at = now()
"#,
                    jig_data_id,
                    &text,
                    &hash,
                    serde_json::to_value(&segments).unwrap_or_default(),
                )
                .execute(&mut *txn)
                .await?;

                let (translated_excerpt, translated_hash) = stored
                    .map(|s| (s.translated_excerpt, s.translated_hash))
                    .unwrap_or_default();

                out.insert(
                    *jig_data_id,
                    StoredContent {
                        segments,
                        text_hash: hash,
                        translated_excerpt,
                        translated_hash,
                    },
                );
            }
        }
    }

    Ok(out)
}

/// Record-size statistics for one indexing batch (logged; no content).
#[derive(Debug, Default)]
pub(crate) struct BatchStats {
    pub count: usize,
    pub total_size: usize,
    pub max_size: usize,
    pub trimmed: usize,
    pub over_limit: usize,
}

impl BatchStats {
    pub fn add(&mut self, fit: FitResult) {
        self.count += 1;
        self.total_size += fit.size;
        self.max_size = self.max_size.max(fit.size);
        if fit.trimmed {
            self.trimmed += 1;
        }
        if fit.size > MAX_RECORD_BYTES {
            self.over_limit += 1;
        }
    }

    pub fn average(&self) -> usize {
        if self.count == 0 {
            0
        } else {
            self.total_size / self.count
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn segment(position: u32, text: &str) -> Segment {
        Segment {
            module_id: Uuid::new_v4(),
            stable_id: Uuid::new_v4(),
            position,
            kind: ModuleKind::Memory,
            text: text.to_owned(),
        }
    }

    fn base_record() -> serde_json::Map<String, serde_json::Value> {
        match json!({
            "name": "My JIG",
            "description": "A description that must never be trimmed",
            "translated_name": ["My JIG"],
        }) {
            serde_json::Value::Object(map) => map,
            _ => unreachable!(),
        }
    }

    fn assert_aligned(map: &serde_json::Map<String, serde_json::Value>) -> usize {
        let len = |key: &str| map[key].as_array().unwrap().len();
        assert_eq!(len("content_text"), len("content_he_variants"));
        assert_eq!(len("content_text"), len("content_modules"));
        len("content_text")
    }

    #[test]
    fn small_records_are_untouched() {
        let segments = vec![segment(2, "hello world"), segment(3, "והספר על השולחן")];
        let fields = ContentFields::new(&segments, "h", &HashMap::new(), None);
        let (map, fit) = fit_record(base_record(), "id", fields.clone(), MAX_RECORD_BYTES);

        assert!(!fit.trimmed);
        assert_eq!(assert_aligned(&map), 2);
        assert_eq!(map["content_text"], json!(fields.content_text));
        assert!(map["content_he_variants"][1]
            .as_str()
            .unwrap()
            .contains("ספר"));
        assert_eq!(map["content_modules"][0]["position"], json!(2));
    }

    #[test]
    fn cap_is_enforced_and_existing_fields_are_kept() {
        let long_en = "lorem ipsum dolor sit amet ".repeat(60);
        let long_he = "והספר בשבת לתורה ".repeat(60);
        let segments: Vec<Segment> = (0..12)
            .map(|i| segment(i + 2, if i % 2 == 0 { &long_en } else { &long_he }))
            .collect();
        let translations = HashMap::from([
            ("en".to_owned(), "translated text ".repeat(25)),
            ("iw".to_owned(), "טקסט מתורגם ".repeat(25)),
        ]);
        let fields = ContentFields::new(&segments, "h", &translations, Some("h:en,iw"));
        assert!(!fields.translated_content_text.is_empty());

        let base = base_record();
        let (map, fit) = fit_record(
            base.clone(),
            "0b0e9d5e-0000-0000-0000-000000000000",
            fields,
            MAX_RECORD_BYTES,
        );

        assert!(fit.trimmed);
        assert!(fit.size <= MAX_RECORD_BYTES, "size {}", fit.size);
        assert_eq!(
            record_size(&map, "0b0e9d5e-0000-0000-0000-000000000000"),
            fit.size
        );
        for (key, value) in &base {
            assert_eq!(&map[key], value, "existing field {} changed", key);
        }
        // translations go first
        assert_eq!(map["translated_content_text"], json!([]));
        let kept = assert_aligned(&map);
        assert!(kept >= 1);
        // activities are trimmed from the end: the first one is intact
        assert_eq!(map["content_text"][0], json!(long_en));
        // the kept activities are the first ones, in order
        for i in 0..kept {
            assert_eq!(map["content_modules"][i]["position"], json!(i as u32 + 2));
        }
    }

    #[test]
    fn dropped_activities_leave_the_arrays_aligned() {
        let segments: Vec<Segment> = (0..30)
            .map(|i| segment(i + 1, &format!("activity {} {}", i, "word ".repeat(80))))
            .collect();
        let fields = ContentFields::new(&segments, "h", &HashMap::new(), None);
        let (map, fit) = fit_record(base_record(), "id", fields, 3_000);

        assert!(fit.size <= 3_000);
        let kept = assert_aligned(&map);
        assert!(kept < 30);
        for i in 0..kept {
            assert!(map["content_text"][i]
                .as_str()
                .unwrap()
                .starts_with(&format!("activity {} ", i)));
            assert_eq!(map["content_modules"][i]["position"], json!(i as u32 + 1));
        }
    }

    #[test]
    fn existing_fields_too_big_are_sent_as_is() {
        let mut base = base_record();
        base.insert("description".to_owned(), json!("x".repeat(20_000)));
        let segments = vec![segment(2, "hello world")];
        let fields = ContentFields::new(&segments, "h", &HashMap::new(), None);
        let (map, fit) = fit_record(base, "id", fields, MAX_RECORD_BYTES);

        assert!(fit.size > MAX_RECORD_BYTES);
        assert_eq!(map["description"].as_str().unwrap().len(), 20_000);
        assert_eq!(assert_aligned(&map), 0);
    }

    #[test]
    fn shorten_cuts_at_word_boundaries() {
        let mut text = "one two three four".to_owned();
        shorten(&mut text, 3);
        assert_eq!(text, "one two three");
        let mut hebrew = "שלום עולם ומלואו".to_owned();
        shorten(&mut hebrew, 2);
        assert_eq!(hebrew, "שלום עולם");
        let mut all = "abc".to_owned();
        shorten(&mut all, 10);
        assert_eq!(all, "");
    }

    #[test]
    fn stale_translations_are_not_indexed() {
        let segments = vec![segment(2, "hello")];
        let translations = HashMap::from([("iw".to_owned(), "שלום".to_owned())]);
        let stale = ContentFields::new(&segments, "new", &translations, Some("old:en,iw"));
        assert!(stale.translated_content_text.is_empty());
        assert!(stale.translated_content_he_variants.is_empty());

        let current = ContentFields::new(&segments, "new", &translations, Some("new:en,iw"));
        assert_eq!(current.translated_content_text, vec!["שלום".to_owned()]);

        let none = ContentFields::new(&segments, "new", &translations, None);
        assert!(none.translated_content_text.is_empty());
    }

    #[test]
    fn excerpt_is_cut_at_a_word_boundary() {
        assert_eq!(translation_excerpt("short text", 400), "short text");
        assert_eq!(translation_excerpt("hello world again", 8), "hello");
        assert_eq!(translation_excerpt("hello world again", 11), "hello world");
        let hebrew = "שלום ".repeat(200);
        let excerpt = translation_excerpt(&hebrew, 400);
        assert!(excerpt.chars().count() <= 400);
        assert!(excerpt.ends_with("שלום"));
        assert_eq!(translation_excerpt("averyveryverylongword", 5), "avery");
    }

    #[test]
    fn languages_are_normalized() {
        assert_eq!(
            normalize_languages(&["iw", "en", "he", "EN", "xx"]),
            vec!["en".to_owned(), "iw".to_owned()]
        );
        let langs = normalize_languages(&["iw", "en"]);
        assert_eq!(translated_hash("abc", &langs), "abc:en,iw");
        assert_eq!(translated_hash_source("abc:en,iw"), Some("abc"));
        assert_eq!(translated_hash_source("abc:partial"), Some("abc"));
    }

    #[test]
    fn query_languages_follow_q5() {
        assert_eq!(query_languages(Some("he"), "book"), vec!["he"]);
        assert_eq!(query_languages(Some("iw"), "book"), vec!["he"]);
        assert_eq!(query_languages(Some("es"), "libro"), vec!["es"]);
        // Yiddish isn't an Algolia language: fall back to the query's script
        assert_eq!(query_languages(Some("yi"), "ספר"), vec!["he"]);
        // untrusted values never reach Algolia
        assert_eq!(query_languages(Some("en&x=1"), "book"), vec!["en", "he"]);
        assert_eq!(query_languages(None, "ספר"), vec!["he"]);
        assert_eq!(query_languages(None, "كتاب"), vec!["ar"]);
        assert_eq!(query_languages(None, "book"), vec!["en", "he"]);
    }

    #[test]
    fn segments_number_activities_like_the_editor() {
        use shared::domain::module::body::{
            _groups::design::{BaseContent, Sticker, Text},
            cover, ModuleAssist,
        };
        let text = |value: &str| {
            let body = cover::ModuleData {
                content: Some(cover::Content {
                    base: BaseContent {
                        instructions: ModuleAssist::new(Some("INSTRUCTIONS".to_owned()), None),
                        stickers: vec![Sticker::Text(Text::from_str(value))],
                        ..Default::default()
                    },
                    ..Default::default()
                }),
            };
            serde_json::to_value(body).unwrap()
        };
        let modules = vec![
            ModuleRow {
                id: Uuid::new_v4(),
                stable_id: Uuid::new_v4(),
                kind: ModuleKind::Cover,
                contents: text("Cover title"),
            },
            ModuleRow {
                id: Uuid::new_v4(),
                stable_id: Uuid::new_v4(),
                kind: ModuleKind::Cover,
                contents: json!({"content": null}),
            },
            ModuleRow {
                id: Uuid::new_v4(),
                stable_id: Uuid::new_v4(),
                kind: ModuleKind::Cover,
                contents: json!({"garbage": true, "content": 5}),
            },
            ModuleRow {
                id: Uuid::new_v4(),
                stable_id: Uuid::new_v4(),
                kind: ModuleKind::Cover,
                contents: text("Fourth"),
            },
        ];
        let segments = compute_segments(modules);

        assert_eq!(segments.len(), 2);
        assert_eq!(segments[0].position, 1);
        assert_eq!(segments[0].text, "Cover title");
        assert_eq!(segments[1].position, 4);
        assert_eq!(joined_text(&segments), "Cover title\nFourth");
        assert!(!joined_text(&segments).contains("INSTRUCTIONS"));
    }

    /// A raw Algolia snippet value; `<mark>` in the fixture stands for the
    /// query tags Algolia actually returns.
    fn snippet(value: &str, level: MatchLevel) -> SnippetValue {
        SnippetValue {
            value: value
                .replace("<mark>", QUERY_PRE_TAG)
                .replace("</mark>", QUERY_POST_TAG),
            match_level: level,
        }
    }

    #[test]
    fn snippets_are_escaped_and_only_our_tags_are_markup() {
        let raw = format!(
            "a <b>&\"'{}x{} <mark>y</mark>{}",
            QUERY_PRE_TAG, QUERY_POST_TAG, QUERY_POST_TAG
        );
        assert_eq!(
            render_snippet(&raw),
            "a &lt;b&gt;&amp;&quot;&#39;<mark>x</mark> &lt;mark&gt;y&lt;/mark&gt;"
        );
        // an unclosed tag is closed
        assert_eq!(
            render_snippet(&format!("{}z", QUERY_PRE_TAG)),
            "<mark>z</mark>"
        );
    }

    fn module_ref(position: u32) -> ContentModuleRef {
        ContentModuleRef {
            module_id: Uuid::new_v4(),
            stable_id: Uuid::new_v4(),
            position,
            kind: ModuleKind::Memory,
        }
    }

    fn hit(
        highlight: serde_json::Value,
        content: Vec<SnippetValue>,
        variants: Vec<SnippetValue>,
        translated: Vec<SnippetValue>,
    ) -> JigHit {
        let modules = (0..content.len())
            .map(|i| module_ref(i as u32 + 2))
            .collect();
        JigHit {
            object_id: Uuid::new_v4().to_string(),
            snippet_result: Some(JigSnippetResult {
                content_text: content,
                content_he_variants: variants,
                translated_content_text: translated,
                translated_content_he_variants: None,
            }),
            highlight_result: Some(serde_json::from_value(highlight).unwrap()),
            content_modules: modules,
        }
    }

    use MatchLevel::{Full, None as NoMatch, Partial};

    #[test]
    fn first_full_match_wins_and_others_are_counted() {
        let hit = hit(
            json!({"name": {"value": "x", "matchLevel": "none"}}),
            vec![
                snippet("a", NoMatch),
                snippet("b <mark>apple</mark>", Partial),
                snippet("c <mark>apple</mark> <mark>pie</mark>", Full),
                snippet("d", NoMatch),
            ],
            vec![snippet("", NoMatch); 4],
            vec![],
        );
        let found = select_match(&hit, "apple pie").unwrap();
        assert_eq!(
            found.snippet.as_deref(),
            Some("c <mark>apple</mark> <mark>pie</mark>")
        );
        let (module, more) = found.activity.unwrap();
        assert_eq!(module.position, 4);
        assert_eq!(more, 1);
    }

    #[test]
    fn partial_match_is_used_when_there_is_no_full_one() {
        let hit = hit(
            json!({}),
            vec![
                snippet("x", NoMatch),
                snippet("<mark>apple</mark>", Partial),
            ],
            vec![snippet("", NoMatch), snippet("", NoMatch)],
            vec![],
        );
        let found = select_match(&hit, "apple pie").unwrap();
        assert_eq!(found.activity.unwrap().0.position, 3);
    }

    #[test]
    fn title_match_means_no_snippet() {
        let hit = hit(
            json!({
                "name": {"value": "<mark>Apple</mark>", "matchLevel": "full"},
                "translated_name": [{"value": "x", "matchLevel": "none"}]
            }),
            vec![snippet("<mark>apple</mark>", Full)],
            vec![snippet("", NoMatch)],
            vec![],
        );
        assert_eq!(select_match(&hit, "apple"), None);

        // nested array highlight results count too
        let hit2 = JigHit {
            highlight_result: Some(
                serde_json::from_value(json!({
                    "translated_name": [{"value": "x", "matchLevel": "full"}]
                }))
                .unwrap(),
            ),
            ..hit
        };
        assert_eq!(select_match(&hit2, "apple"), None);
    }

    #[test]
    fn variant_only_match_highlights_the_prefixed_word() {
        let hit = hit(
            json!({}),
            vec![snippet("הילד לקח והספר מהשולחן", NoMatch)],
            vec![snippet("ספר", Full)],
            vec![],
        );
        let found = select_match(&hit, "ספר").unwrap();
        assert_eq!(
            found.snippet.as_deref(),
            Some("הילד לקח <mark>והספר</mark> מהשולחן")
        );
        assert_eq!(found.activity.unwrap().1, 0);
    }

    #[test]
    fn niqqud_variant_match_is_highlighted() {
        let text = "אָמַר שָׁלוֹם לכולם";
        let out = highlight_variant_matches(text, "שלום", "<mark>", "</mark>");
        assert_eq!(out, "אָמַר <mark>שָׁלוֹם</mark> לכולם");
    }

    #[test]
    fn translated_only_match_has_a_snippet_but_no_activity() {
        let hit = hit(
            json!({}),
            vec![snippet("x", NoMatch)],
            vec![snippet("", NoMatch)],
            vec![snippet("the <mark>book</mark>", Full)],
        );
        let found = select_match(&hit, "book").unwrap();
        assert_eq!(found.snippet.as_deref(), Some("the <mark>book</mark>"));
        assert!(found.activity.is_none());
    }

    #[test]
    fn no_content_match_means_no_snippet() {
        let hit = hit(
            json!({"description": {"value": "<mark>a</mark>", "matchLevel": "partial"}}),
            vec![snippet("x", NoMatch)],
            vec![snippet("", NoMatch)],
            vec![],
        );
        assert_eq!(select_match(&hit, "a"), None);
    }

    #[test]
    fn hits_deserialize_from_algolia_json() {
        let module_id = Uuid::new_v4();
        let stable_id = Uuid::new_v4();
        let hit: JigHit = serde_json::from_value(json!({
            "objectID": "abc",
            "content_modules": [{"module_id": module_id, "stable_id": stable_id, "position": 2, "kind": "Memory"}],
            "_snippetResult": {
                "content_text": [{"value": "<mark>x</mark>", "matchLevel": "full"}],
                "content_he_variants": [{"value": "", "matchLevel": "none"}],
                "translated_content_he_variants": {"value": "", "matchLevel": "none"}
            },
            "_highlightResult": {
                "name": {"value": "n", "matchLevel": "none", "matchedWords": []},
                "category_names": [{"value": "c", "matchLevel": "none", "matchedWords": []}]
            }
        }))
        .unwrap();
        assert_eq!(hit.content_modules[0].module_id, module_id);
        let found = select_match(&hit, "x").unwrap();
        assert_eq!(found.activity.unwrap().0.stable_id, stable_id);

        // a hit without any of the new fields (e.g. before reindexing)
        let old: JigHit = serde_json::from_value(json!({"objectID": "abc"})).unwrap();
        assert_eq!(select_match(&old, "x"), None);
    }
}
