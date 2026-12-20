//! Activity-text translation for search (decisions Q3/Q4).
//!
//! Built, but **off by default**: every run first reads the admin setting
//! (`search_settings.content_translation_enabled`) and returns straight away
//! when it is off or missing, before any other work and without calling
//! Google Translate.
//!
//! When on, for each published JIG whose content text isn't translated for
//! the current text and language list, the job:
//! 1. reuses translations already made from the same text (they are carried
//!    over to the new live row when a JIG is republished, see
//!    `db::jig::carry_over_content_text`), so an unchanged republish or an
//!    unchanged language costs nothing;
//! 2. otherwise sends only the first ~400 characters of the text (cut at a
//!    word boundary): one detection call, then one translation per missing
//!    target language, skipping the detected source language;
//! 3. checks `chars_used + len <= char_budget` before every call and stops
//!    the run when the budget is reached; the characters sent are added to
//!    `chars_used` in the same transaction as the results;
//! 4. stores the results, which marks the row for reindexing.
//!
//! The job logic is generic over [`ContentTranslator`] and
//! [`ContentTranslationStore`] so it is unit-tested with stubs. Activity text
//! is never logged.

use std::collections::HashMap;

use uuid::Uuid;

use crate::algolia::content::{
    normalize_languages, translated_hash, translated_hash_source, translation_excerpt,
    TRANSLATION_EXCERPT_CHARS,
};

/// The admin setting, as read at the start of each run.
#[derive(Debug, Clone)]
pub(crate) struct ContentTranslationSettings {
    pub enabled: bool,
    pub languages: Vec<String>,
    pub char_budget: i64,
    pub chars_used: i64,
}

/// A content-text row that isn't translated for its current text and the
/// current language list.
#[derive(Debug, Clone)]
pub(crate) struct PendingContentTranslation {
    pub jig_data_id: Uuid,
    pub text: String,
    pub text_hash: String,
    pub translated_excerpt: HashMap<String, String>,
    pub translated_hash: Option<String>,
}

/// Google Translate, or a stub in tests.
pub(crate) trait ContentTranslator {
    /// The detected language (Google code), `None` if undetermined.
    async fn detect_language(&self, text: &str) -> anyhow::Result<Option<String>>;

    async fn translate(&self, text: &str, source: &str, target: &str) -> anyhow::Result<String>;
}

/// The database, or an in-memory stub in tests.
pub(crate) trait ContentTranslationStore {
    /// `None` when there is no settings row (treated as off).
    async fn settings(&mut self) -> anyhow::Result<Option<ContentTranslationSettings>>;

    /// Rows whose `translated_hash` isn't `{text_hash}:{languages}`.
    async fn pending(
        &mut self,
        languages: &[String],
        limit: i64,
    ) -> anyhow::Result<Vec<PendingContentTranslation>>;

    /// Stores translations (and adds the characters spent getting them to
    /// `chars_used`) in the run's transaction. `translated_hash` is `None`
    /// when the row isn't finished (budget reached or an error): the
    /// translations made so far are kept and reused next time.
    async fn save(
        &mut self,
        jig_data_id: Uuid,
        translated_excerpt: &HashMap<String, String>,
        translated_hash: Option<&str>,
        chars_spent: i64,
    ) -> anyhow::Result<()>;
}

/// What a run did (counts only).
#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub(crate) struct ContentTranslationRun {
    pub disabled: bool,
    pub rows: usize,
    pub reused: usize,
    pub translated: usize,
    pub failed: usize,
    pub chars_spent: i64,
    pub budget_reached: bool,
}

/// Google and our JIG languages use different codes for Hebrew.
fn same_language(a: &str, b: &str) -> bool {
    let base = |code: &str| -> String {
        let code = code.split(['-', '_']).next().unwrap_or(code).to_lowercase();
        if code == "he" {
            "iw".to_owned()
        } else {
            code
        }
    };
    base(a) == base(b)
}

/// One run of the job. Returns immediately (no other work, no translator
/// calls) when translation is off.
pub(crate) async fn run<S, T>(
    store: &mut S,
    translator: &T,
    batch_size: i64,
) -> anyhow::Result<ContentTranslationRun>
where
    S: ContentTranslationStore,
    T: ContentTranslator,
{
    let settings = match store.settings().await? {
        Some(settings) if settings.enabled => settings,
        _ => {
            return Ok(ContentTranslationRun {
                disabled: true,
                ..Default::default()
            })
        }
    };

    let languages = normalize_languages(&settings.languages);
    let mut summary = ContentTranslationRun::default();
    if languages.is_empty() {
        return Ok(summary);
    }

    let mut chars_used = settings.chars_used;
    let budget = settings.char_budget;

    for row in store.pending(&languages, batch_size).await? {
        summary.rows += 1;
        let complete_hash = translated_hash(&row.text_hash, &languages);

        // 1. Reuse what was already translated from this exact text.
        let mut translations: HashMap<String, String> = if row
            .translated_hash
            .as_deref()
            .and_then(translated_hash_source)
            == Some(row.text_hash.as_str())
        {
            row.translated_excerpt
                .iter()
                .filter(|(lang, _)| languages.contains(lang))
                .map(|(lang, text)| (lang.clone(), text.clone()))
                .collect()
        } else {
            HashMap::new()
        };

        let missing: Vec<&String> = languages
            .iter()
            .filter(|lang| !translations.contains_key(*lang))
            .collect();

        let excerpt = translation_excerpt(&row.text, TRANSLATION_EXCERPT_CHARS);
        if missing.is_empty() || excerpt.is_empty() {
            store
                .save(row.jig_data_id, &translations, Some(&complete_hash), 0)
                .await?;
            summary.reused += 1;
            continue;
        }

        let len = excerpt.chars().count() as i64;
        let mut spent = 0_i64;

        // 2. Detect the source language (a billed call too).
        if chars_used + len > budget {
            summary.budget_reached = true;
            break;
        }
        let source = translator.detect_language(&excerpt).await;
        chars_used += len;
        spent += len;

        let source = match source {
            Ok(Some(source)) => source,
            Ok(None) => {
                // Undetermined language: nothing sensible to translate. Mark
                // it done so it isn't paid for again on every run.
                store
                    .save(row.jig_data_id, &translations, Some(&complete_hash), spent)
                    .await?;
                summary.translated += 1;
                summary.chars_spent += spent;
                continue;
            }
            Err(error) => {
                log::error!(
                    "content translation: language detection failed for jig_data {}: {}",
                    row.jig_data_id,
                    error
                );
                store
                    .save(row.jig_data_id, &translations, None, spent)
                    .await?;
                summary.failed += 1;
                summary.chars_spent += spent;
                // Likely an outage or a bad key: stop the run rather than
                // paying for a failing call on every row.
                break;
            }
        };

        // 3. Translate into each missing language except the source.
        let mut finished = true;
        for lang in missing {
            if same_language(lang, &source) {
                // the original text is already indexed
                continue;
            }
            if chars_used + len > budget {
                summary.budget_reached = true;
                finished = false;
                break;
            }
            match translator.translate(&excerpt, &source, lang).await {
                Ok(text) => {
                    chars_used += len;
                    spent += len;
                    translations.insert(lang.clone(), text);
                }
                Err(error) => {
                    log::error!(
                        "content translation: translation to {} failed for jig_data {}: {}",
                        lang,
                        row.jig_data_id,
                        error
                    );
                    finished = false;
                    summary.failed += 1;
                    break;
                }
            }
        }

        // 4. Store (and record the spend) in the run's transaction.
        let hash = finished.then_some(complete_hash.as_str());
        store
            .save(row.jig_data_id, &translations, hash, spent)
            .await?;
        summary.chars_spent += spent;
        if finished {
            summary.translated += 1;
        }

        if summary.budget_reached || !finished {
            // budget reached, or a translation failed (stop the run, as above)
            break;
        }
    }

    if summary.budget_reached {
        log::warn!(
            "content translation: character budget reached ({} of {} used); stopping until an admin raises it",
            chars_used,
            budget
        );
    }

    Ok(summary)
}

#[cfg(test)]
mod tests {
    use std::cell::RefCell;

    use super::*;
    use crate::algolia::content::text_hash;

    #[derive(Default)]
    struct StubTranslator {
        detected: Option<String>,
        calls: RefCell<Vec<String>>,
        fail_translate: bool,
        fail_detect: bool,
    }

    impl StubTranslator {
        fn detecting(lang: &str) -> Self {
            Self {
                detected: Some(lang.to_owned()),
                ..Default::default()
            }
        }

        fn calls(&self) -> Vec<String> {
            self.calls.borrow().clone()
        }
    }

    impl ContentTranslator for StubTranslator {
        async fn detect_language(&self, _text: &str) -> anyhow::Result<Option<String>> {
            self.calls.borrow_mut().push("detect".to_owned());
            if self.fail_detect {
                anyhow::bail!("stub failure");
            }
            Ok(self.detected.clone())
        }

        async fn translate(
            &self,
            text: &str,
            _source: &str,
            target: &str,
        ) -> anyhow::Result<String> {
            self.calls
                .borrow_mut()
                .push(format!("translate:{}", target));
            if self.fail_translate {
                anyhow::bail!("stub failure");
            }
            Ok(format!("[{}] {}", target, text))
        }
    }

    struct Saved {
        translations: HashMap<String, String>,
        hash: Option<String>,
    }

    struct StubStore {
        settings: Option<ContentTranslationSettings>,
        rows: Vec<PendingContentTranslation>,
        saved: HashMap<Uuid, Saved>,
        chars_used: i64,
        pending_calls: usize,
    }

    impl StubStore {
        fn new(
            settings: Option<ContentTranslationSettings>,
            rows: Vec<PendingContentTranslation>,
        ) -> Self {
            let chars_used = settings.as_ref().map_or(0, |s| s.chars_used);
            Self {
                settings,
                rows,
                saved: HashMap::new(),
                chars_used,
                pending_calls: 0,
            }
        }
    }

    impl ContentTranslationStore for StubStore {
        async fn settings(&mut self) -> anyhow::Result<Option<ContentTranslationSettings>> {
            Ok(self.settings.clone())
        }

        async fn pending(
            &mut self,
            languages: &[String],
            limit: i64,
        ) -> anyhow::Result<Vec<PendingContentTranslation>> {
            self.pending_calls += 1;
            // same filter as the SQL
            Ok(self
                .rows
                .iter()
                .filter(|row| {
                    row.translated_hash.as_deref()
                        != Some(translated_hash(&row.text_hash, languages).as_str())
                })
                .take(limit as usize)
                .cloned()
                .collect())
        }

        async fn save(
            &mut self,
            jig_data_id: Uuid,
            translated_excerpt: &HashMap<String, String>,
            translated_hash: Option<&str>,
            chars_spent: i64,
        ) -> anyhow::Result<()> {
            self.chars_used += chars_spent;
            self.saved.insert(
                jig_data_id,
                Saved {
                    translations: translated_excerpt.clone(),
                    hash: translated_hash.map(str::to_owned),
                },
            );
            Ok(())
        }
    }

    fn settings(enabled: bool, languages: &[&str], budget: i64) -> ContentTranslationSettings {
        ContentTranslationSettings {
            enabled,
            languages: languages.iter().map(|l| l.to_string()).collect(),
            char_budget: budget,
            chars_used: 0,
        }
    }

    fn row(text: &str) -> PendingContentTranslation {
        PendingContentTranslation {
            jig_data_id: Uuid::new_v4(),
            text: text.to_owned(),
            text_hash: text_hash(text),
            translated_excerpt: HashMap::new(),
            translated_hash: None,
        }
    }

    fn block_on<F: std::future::Future>(future: F) -> F::Output {
        tokio::runtime::Builder::new_current_thread()
            .build()
            .unwrap()
            .block_on(future)
    }

    #[test]
    fn disabled_makes_no_calls_and_no_other_work() {
        let translator = StubTranslator::detecting("en");
        let mut store = StubStore::new(
            Some(settings(false, &["en", "iw"], 5_000_000)),
            vec![row("hello world")],
        );

        let run = block_on(run(&mut store, &translator, 10)).unwrap();

        assert!(run.disabled);
        assert!(translator.calls().is_empty());
        assert_eq!(store.pending_calls, 0, "no rows are even read while off");
        assert!(store.saved.is_empty());
        assert_eq!(store.chars_used, 0);
    }

    #[test]
    fn missing_settings_row_means_disabled() {
        let translator = StubTranslator::detecting("en");
        let mut store = StubStore::new(None, vec![row("hello world")]);

        let run = block_on(run(&mut store, &translator, 10)).unwrap();

        assert!(run.disabled);
        assert!(translator.calls().is_empty());
        assert_eq!(store.pending_calls, 0);
    }

    #[test]
    fn enabled_translates_into_missing_languages_except_the_source() {
        let translator = StubTranslator::detecting("en");
        let row = row("hello world");
        let id = row.jig_data_id;
        let mut store = StubStore::new(Some(settings(true, &["en", "iw"], 5_000_000)), vec![row]);

        let run = block_on(run(&mut store, &translator, 10)).unwrap();

        assert_eq!(translator.calls(), vec!["detect", "translate:iw"]);
        let saved = &store.saved[&id];
        assert_eq!(saved.translations.len(), 1);
        assert!(saved.translations.contains_key("iw"));
        assert_eq!(
            saved.hash.as_deref(),
            Some(format!("{}:en,iw", text_hash("hello world")).as_str())
        );
        // detection + one translation of an 11-character excerpt
        assert_eq!(store.chars_used, 22);
        assert_eq!(run.chars_spent, 22);
    }

    #[test]
    fn google_iw_and_jig_he_are_the_same_language() {
        let translator = StubTranslator::detecting("he");
        let mut store = StubStore::new(
            Some(settings(true, &["en", "he"], 5_000_000)),
            vec![row("שלום עולם")],
        );

        block_on(run(&mut store, &translator, 10)).unwrap();

        assert_eq!(translator.calls(), vec!["detect", "translate:en"]);
    }

    #[test]
    fn only_the_excerpt_is_sent() {
        let translator = StubTranslator::detecting("en");
        let long = "word ".repeat(500);
        let row = row(&long);
        let id = row.jig_data_id;
        let mut store = StubStore::new(Some(settings(true, &["iw"], 5_000_000)), vec![row]);

        block_on(run(&mut store, &translator, 10)).unwrap();

        let sent = &store.saved[&id].translations["iw"];
        assert!(sent.chars().count() <= TRANSLATION_EXCERPT_CHARS + "[iw] ".len());
        assert!(store.chars_used <= 2 * TRANSLATION_EXCERPT_CHARS as i64);
    }

    #[test]
    fn budget_stops_calls() {
        let translator = StubTranslator::detecting("en");
        // 11 characters per call: the budget allows detection and nothing more
        let mut store = StubStore::new(
            Some(settings(true, &["iw", "es"], 15)),
            vec![row("hello world"), row("other words")],
        );

        let run = block_on(run(&mut store, &translator, 10)).unwrap();

        assert_eq!(translator.calls(), vec!["detect"]);
        assert!(run.budget_reached);
        assert!(store.chars_used <= 15);
        // the first row is saved unfinished (spend recorded), the second untouched
        assert_eq!(store.saved.len(), 1);
        assert!(store.saved.values().all(|s| s.hash.is_none()));
    }

    #[test]
    fn budget_already_used_makes_no_calls() {
        let translator = StubTranslator::detecting("en");
        let mut s = settings(true, &["iw"], 100);
        s.chars_used = 95;
        let mut store = StubStore::new(Some(s), vec![row("hello world")]);

        let run = block_on(run(&mut store, &translator, 10)).unwrap();

        assert!(translator.calls().is_empty());
        assert!(run.budget_reached);
        assert_eq!(store.chars_used, 95);
    }

    #[test]
    fn reuse_by_text_hash_makes_no_calls() {
        // A republished JIG with unchanged text: its translations were carried
        // over and are complete for this text and language list.
        let translator = StubTranslator::detecting("en");
        let mut carried = row("hello world");
        carried.translated_excerpt = HashMap::from([("iw".to_owned(), "שלום עולם".to_owned())]);
        carried.translated_hash = Some(format!("{}:en,iw", carried.text_hash));
        let mut store = StubStore::new(
            Some(settings(true, &["en", "iw"], 5_000_000)),
            vec![carried],
        );

        let run = block_on(run(&mut store, &translator, 10)).unwrap();

        assert!(translator.calls().is_empty());
        assert_eq!(run.rows, 0);
        assert_eq!(store.chars_used, 0);
    }

    #[test]
    fn reuse_of_unfinished_translations_from_the_same_text_makes_no_calls() {
        // A row whose stored translations (made from this exact text) already
        // cover every target language is finished without calling Google.
        let translator = StubTranslator::detecting("en");
        let mut partial = row("hello world");
        let id = partial.jig_data_id;
        partial.translated_excerpt = HashMap::from([
            ("iw".to_owned(), "שלום עולם".to_owned()),
            ("en".to_owned(), "hello world".to_owned()),
        ]);
        partial.translated_hash = Some(format!("{}:es,iw", partial.text_hash));
        let mut store = StubStore::new(
            Some(settings(true, &["en", "iw"], 5_000_000)),
            vec![partial],
        );

        let run = block_on(run(&mut store, &translator, 10)).unwrap();

        assert!(translator.calls().is_empty());
        assert_eq!(run.reused, 1);
        assert_eq!(
            store.saved[&id].hash.as_deref(),
            Some(format!("{}:en,iw", text_hash("hello world")).as_str())
        );
    }

    #[test]
    fn adding_a_language_only_translates_the_new_one() {
        let translator = StubTranslator::detecting("en");
        let mut known = row("hello world");
        known.translated_excerpt = HashMap::from([("iw".to_owned(), "שלום עולם".to_owned())]);
        known.translated_hash = Some(format!("{}:en,iw", known.text_hash));
        let mut store = StubStore::new(
            Some(settings(true, &["en", "iw", "es"], 5_000_000)),
            vec![known],
        );

        block_on(run(&mut store, &translator, 10)).unwrap();

        // the source (en) still needs a detection call to be skipped
        assert_eq!(translator.calls(), vec!["detect", "translate:es"]);
    }

    #[test]
    fn translations_of_old_text_are_not_reused() {
        let translator = StubTranslator::detecting("en");
        let mut changed = row("new text here");
        changed.translated_excerpt = HashMap::from([("iw".to_owned(), "old".to_owned())]);
        changed.translated_hash = Some(format!("{}:en,iw", text_hash("old text")));
        let mut store = StubStore::new(
            Some(settings(true, &["en", "iw"], 5_000_000)),
            vec![changed],
        );

        block_on(run(&mut store, &translator, 10)).unwrap();

        assert_eq!(translator.calls(), vec!["detect", "translate:iw"]);
    }

    #[test]
    fn a_failed_translation_records_the_spend_and_stops_the_run() {
        let translator = StubTranslator {
            detected: Some("en".to_owned()),
            fail_translate: true,
            ..Default::default()
        };
        let row = row("hello world");
        let id = row.jig_data_id;
        let mut store = StubStore::new(
            Some(settings(true, &["iw"], 5_000_000)),
            vec![row, self::row("second row")],
        );

        let run = block_on(run(&mut store, &translator, 10)).unwrap();

        assert_eq!(translator.calls(), vec!["detect", "translate:iw"]);
        assert_eq!(run.failed, 1);
        assert_eq!(store.saved.len(), 1, "the second row isn't attempted");
        assert_eq!(store.chars_used, 11, "the detection call is still counted");
        assert!(store.saved[&id].hash.is_none());
    }

    #[test]
    fn a_failed_detection_stops_the_run() {
        let translator = StubTranslator {
            fail_detect: true,
            ..Default::default()
        };
        let mut store = StubStore::new(
            Some(settings(true, &["iw"], 5_000_000)),
            vec![row("hello world"), row("second row")],
        );

        let run = block_on(run(&mut store, &translator, 10)).unwrap();

        assert_eq!(translator.calls(), vec!["detect"]);
        assert_eq!(run.failed, 1);
        assert_eq!(store.chars_used, 11);
        assert_eq!(store.saved.len(), 1);
    }
}
