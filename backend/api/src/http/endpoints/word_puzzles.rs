//! Word Puzzles suggestions: words and crossword clues for a topic, from the Claude API.
//!
//! - Not configured (no `ANTHROPIC_API_KEY`), or hidden by an admin: 501, and the editor hides its suggestion controls.
//! - The API fails or times out: 502.
//! - More calls by one user in an hour than admins allow: 429. The counter is in memory, per instance.
//! - Answers are cleaned up and checked with the shared word rules; when too few words survive,
//!   one more call asks for the missing number.

use actix_web::web::{Data, Json, ServiceConfig};
use ji_core::settings::RuntimeSettings;
use once_cell::sync::Lazy;
use serde::Deserialize;
use shared::{
    api::{endpoints::word_puzzles, ApiEndpoint, PathParts},
    domain::{
        limits::LimitName,
        module::body::word_puzzles::{
            grid_form, strip_hebrew_marks, validate_word, validate_word_with_limits, AgeBand, Mode,
            WordLanguage, MAX_CLUE_CHARS, MAX_TOPIC_CHARS, SUGGESTION_LENGTH_LIMITS,
        },
        user::UserId,
        visibility::SiteFeature,
        word_puzzles::{
            SuggestCluesRequest, SuggestCluesResponse, SuggestWordsRequest, SuggestWordsResponse,
            SuggestedClue, MAX_CLUE_WORDS, MAX_SUGGEST_COUNT, MIN_SUGGEST_COUNT,
        },
    },
    error::ServiceKindError,
};
use sqlx::PgPool;
use std::{
    collections::{HashMap, HashSet, VecDeque},
    hash::Hash,
    sync::Mutex,
    time::{Duration, Instant},
};

use crate::{
    db,
    error::WordPuzzles as Error,
    extractor::TokenUser,
    service::claude::{extract_json, Claude, ModelError, SuggestionModel},
};

/// Suggestion calls are counted over this time
const RATE_WINDOW: Duration = Duration::from_secs(60 * 60);
/// Longest clue the prompt asks for
const CLUE_PROMPT_CHARS: usize = 60;
/// Most words in `exclude`
pub const MAX_EXCLUDE: usize = 50;
/// Longest `exclude` entry, in characters
pub const MAX_EXCLUDE_CHARS: usize = 40;

/// Calls per key, such as a user, within a sliding window.
pub struct RateLimiter<K = UserId> {
    window: Duration,
    calls: Mutex<HashMap<K, VecDeque<Instant>>>,
}

impl<K: Hash + Eq> RateLimiter<K> {
    /// A limiter of the calls in each `window`
    pub fn new(window: Duration) -> Self {
        Self {
            window,
            calls: Mutex::new(HashMap::new()),
        }
    }

    /// Count a call at `now`; `false` if the key had `most` already (the call isn't counted).
    pub fn allow(&self, key: K, now: Instant, most: usize) -> bool {
        let mut calls = self.calls.lock().unwrap_or_else(|e| e.into_inner());
        // forget keys with no recent calls, so the map doesn't grow forever
        calls.retain(|_, times| {
            times
                .back()
                .map_or(false, |last| now.duration_since(*last) < self.window)
        });
        let times = calls.entry(key).or_default();
        while times
            .front()
            .map_or(false, |first| now.duration_since(*first) >= self.window)
        {
            times.pop_front();
        }
        if times.len() >= most {
            false
        } else {
            times.push_back(now);
            true
        }
    }
}

static LIMITER: Lazy<RateLimiter> = Lazy::new(|| RateLimiter::new(RATE_WINDOW));

fn language_name(language: WordLanguage) -> &'static str {
    match language {
        WordLanguage::English => "English",
        WordLanguage::Hebrew => "Hebrew",
    }
}

fn age_label(age: AgeBand) -> &'static str {
    match age {
        AgeBand::Ages4To6 => "4 to 6",
        AgeBand::Ages7To9 => "7 to 9",
        AgeBand::Ages10To13 => "10 to 13",
    }
}

fn system_prompt(age: AgeBand, language: WordLanguage) -> String {
    format!(
        "You help teachers on Jigzi, a Jewish-education platform for children aged {age}. \
         Everything you write must be safe and appropriate for children of that age. \
         Write in {language} only. {niqqud}\
         Reply with only a JSON object in exactly the shape asked for: no code fences, no other text.",
        age = age_label(age),
        language = language_name(language),
        niqqud = match language {
            WordLanguage::Hebrew => "Do not use niqqud (vowel marks). ",
            WordLanguage::English => "",
        },
    )
}

fn words_prompt(topic: &str, count: usize, avoid: &[String]) -> String {
    let (min, max) = SUGGESTION_LENGTH_LIMITS;
    let avoid = if avoid.is_empty() {
        String::new()
    } else {
        format!(
            " Do not use any of these words: {}.",
            serde_json::to_string(avoid).unwrap_or_default()
        )
    };
    format!(
        "Suggest {count} words for a word search and crossword about the topic {topic}. \
         Each word must be a common noun or a short phrase closely tied to the topic, \
         with {min} to {max} letters (spaces and hyphens don't count), and no digits or symbols.\
         {avoid} Reply as {{\"words\": [\"...\"]}}.",
        topic = serde_json::to_string(topic).unwrap_or_default(),
    )
}

fn clues_prompt(
    topic: &str,
    words: &[String],
    language: WordLanguage,
    clue_language: WordLanguage,
) -> String {
    // The system prompt names the language of the clues only
    let other_language = if language == clue_language {
        String::new()
    } else {
        format!(
            "The words are in {} and the clues in {}: do not spell a word out in the letters of \
             the other language. ",
            language_name(language),
            language_name(clue_language),
        )
    };
    format!(
        "Write one crossword clue for each of these words about the topic {topic}: {words}. \
         Each clue is one short sentence of at most {CLUE_PROMPT_CHARS} characters \
         that does not contain the word or its root. {other_language}\
         Reply as {{\"clues\": [{{\"word\": \"...\", \"clue\": \"...\"}}]}}, \
         with each word exactly as given.",
        topic = serde_json::to_string(topic).unwrap_or_default(),
        words = serde_json::to_string(words).unwrap_or_default(),
    )
}

#[derive(Deserialize)]
struct WordsAnswer {
    #[serde(default)]
    words: Vec<String>,
}

#[derive(Deserialize)]
struct CluesAnswer {
    #[serde(default)]
    clues: Vec<SuggestedClue>,
}

/// A suggested word as returned: trimmed, Hebrew marks removed.
fn clean_word(word: &str, language: WordLanguage) -> String {
    let word = match language {
        WordLanguage::Hebrew => strip_hebrew_marks(word),
        WordLanguage::English => word.to_owned(),
    };
    word.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn check_topic(topic: &str) -> Result<String, Error> {
    let topic = topic.trim();
    if topic.is_empty() {
        return Err(Error::BadRequest("The topic is empty".to_owned()));
    }
    if topic.chars().count() > MAX_TOPIC_CHARS {
        return Err(Error::BadRequest(format!(
            "The topic is longer than {MAX_TOPIC_CHARS} characters"
        )));
    }
    Ok(topic.to_owned())
}

fn upstream(err: ModelError) -> Error {
    log::warn!("Word Puzzles suggestion failed: {err}");
    Error::BadGateway
}

/// The request checks for suggest-words; on success, the trimmed topic.
pub fn validate_words_request(req: &SuggestWordsRequest) -> Result<String, Error> {
    let topic = check_topic(&req.topic)?;
    if !(MIN_SUGGEST_COUNT..=MAX_SUGGEST_COUNT).contains(&req.count) {
        return Err(Error::BadRequest(format!(
            "count must be {MIN_SUGGEST_COUNT}–{MAX_SUGGEST_COUNT}"
        )));
    }
    if req.exclude.len() > MAX_EXCLUDE
        || req
            .exclude
            .iter()
            .any(|w| w.chars().count() > MAX_EXCLUDE_CHARS)
    {
        return Err(Error::BadRequest(format!(
            "exclude takes at most {MAX_EXCLUDE} words of at most {MAX_EXCLUDE_CHARS} characters"
        )));
    }
    Ok(topic)
}

/// Suggest words: validate, drop duplicates and excluded words, retry once for the rest.
pub async fn suggest_words<M: SuggestionModel>(
    model: &M,
    req: &SuggestWordsRequest,
) -> Result<Vec<String>, Error> {
    let topic = validate_words_request(req)?;
    let count = req.count as usize;
    let language = req.language;
    let system = system_prompt(req.age, language);
    let mut seen: HashSet<String> = req.exclude.iter().map(|w| grid_form(w, language)).collect();
    let mut words: Vec<String> = Vec::new();

    for attempt in 0..2 {
        let missing = count - words.len();
        if missing == 0 {
            break;
        }
        let mut avoid = req.exclude.clone();
        avoid.extend(words.iter().cloned());
        let answer = match model
            .complete(&system, &words_prompt(&topic, missing, &avoid))
            .await
        {
            Ok(answer) => answer,
            // a failed retry still returns the words we have
            Err(err) if attempt > 0 && !words.is_empty() => {
                log::warn!("Word Puzzles retry failed: {err}");
                break;
            }
            Err(err) => return Err(upstream(err)),
        };
        let suggested = extract_json::<WordsAnswer>(&answer)
            .map(|a| a.words)
            .unwrap_or_default();
        for word in suggested {
            let word = clean_word(&word, language);
            if let Ok(form) = validate_word_with_limits(&word, language, SUGGESTION_LENGTH_LIMITS) {
                if words.len() < count && seen.insert(form) {
                    words.push(word);
                }
            }
        }
    }
    if words.is_empty() {
        log::warn!("Word Puzzles: no usable suggested words");
        return Err(Error::BadGateway);
    }
    Ok(words)
}

/// A usable clue: not empty, not too long, in its language, and not giving the word away.
fn clean_clue(
    word: &str,
    clue: &str,
    language: WordLanguage,
    clue_language: WordLanguage,
) -> Option<String> {
    let clue = clean_word(clue, clue_language);
    if language != clue_language && !is_written_in(&clue, clue_language) {
        return None;
    }
    let form = grid_form(word, language).to_uppercase();
    // per word of the clue, so "No ill will" doesn't count as containing OIL, while Hebrew
    // prefixed forms (בנר for נר) still do
    let gives_away = !form.is_empty()
        && clue
            .split_whitespace()
            .any(|token| grid_form(token, language).to_uppercase().contains(&form));
    (!clue.is_empty() && clue.chars().count() <= MAX_CLUE_CHARS && !gives_away).then_some(clue)
}

/// Whether every letter is of the language's alphabet; English words may have accents.
fn is_written_in(text: &str, language: WordLanguage) -> bool {
    let is_hebrew = |c: char| ('\u{05d0}'..='\u{05ea}').contains(&c);
    let mut letters = text.chars().filter(|c| c.is_alphabetic());
    match language {
        WordLanguage::Hebrew => letters.all(is_hebrew),
        WordLanguage::English => !letters.any(is_hebrew),
    }
}

/// The request checks for suggest-clues; on success, the trimmed topic.
pub fn validate_clues_request(req: &SuggestCluesRequest) -> Result<String, Error> {
    let topic = check_topic(&req.topic)?;
    if req.words.is_empty() || req.words.len() > MAX_CLUE_WORDS {
        return Err(Error::BadRequest(format!("Send 1–{MAX_CLUE_WORDS} words")));
    }
    if let Some(bad) = req
        .words
        .iter()
        .find(|w| validate_word(w, req.language, Mode::Crossword).is_err())
    {
        return Err(Error::BadRequest(format!(
            "{bad:.40} is not a valid crossword word"
        )));
    }
    Ok(topic)
}

/// Suggest a clue per word, matched back to the words as sent; retry once for missing ones.
pub async fn suggest_clues<M: SuggestionModel>(
    model: &M,
    req: &SuggestCluesRequest,
) -> Result<Vec<SuggestedClue>, Error> {
    let topic = validate_clues_request(req)?;
    let language = req.language;
    let clue_language = req.clue_language.unwrap_or(language);
    let system = system_prompt(req.age, clue_language);
    let mut clues: HashMap<String, String> = HashMap::new();

    for attempt in 0..2 {
        let missing: Vec<String> = req
            .words
            .iter()
            .filter(|w| !clues.contains_key(&grid_form(w, language)))
            .cloned()
            .collect();
        if missing.is_empty() {
            break;
        }
        let answer = match model
            .complete(
                &system,
                &clues_prompt(&topic, &missing, language, clue_language),
            )
            .await
        {
            Ok(answer) => answer,
            Err(err) if attempt > 0 && !clues.is_empty() => {
                log::warn!("Word Puzzles clue retry failed: {err}");
                break;
            }
            Err(err) => return Err(upstream(err)),
        };
        for clue in extract_json::<CluesAnswer>(&answer)
            .map(|a| a.clues)
            .unwrap_or_default()
        {
            let form = grid_form(&clean_word(&clue.word, language), language);
            let Some(word) = missing.iter().find(|w| grid_form(w, language) == form) else {
                continue;
            };
            if let Some(text) = clean_clue(word, &clue.clue, language, clue_language) {
                clues.entry(form).or_insert(text);
            }
        }
    }
    if clues.is_empty() {
        log::warn!("Word Puzzles: no usable suggested clues");
        return Err(Error::BadGateway);
    }
    Ok(req
        .words
        .iter()
        .filter_map(|word| {
            clues
                .get(&grid_form(word, language))
                .map(|clue| SuggestedClue {
                    word: word.clone(),
                    clue: clue.clone(),
                })
        })
        .collect())
}

/// The checks before a call, in order: configured (501), a valid request (400), then the rate
/// limit (429). An invalid request costs no quota, so the editor can probe for 501 with an
/// empty topic.
fn begin<M>(
    model: Option<M>,
    valid: Result<String, Error>,
    (limiter, most): (&RateLimiter, usize),
    user: UserId,
) -> Result<M, Error> {
    let model = model.ok_or(Error::DisabledService(ServiceKindError::Claude))?;
    valid?;
    if !limiter.allow(user, Instant::now(), most) {
        return Err(Error::TooManyRequests);
    }
    Ok(model)
}

/// The model, if it's configured and no admin hid the suggestions from this person.
async fn model_for(
    db: &PgPool,
    settings: &RuntimeSettings,
    user: UserId,
) -> Result<Option<Claude>, Error> {
    let target = settings.remote_target();
    let feature = SiteFeature::AiWordSuggestions;
    let is_visible = db::visibility::has_feature(db, target, user, feature).await?;
    Ok(Claude::from_settings(settings).filter(|_| is_visible))
}

/// Suggestion calls that one user may make in an hour
async fn most_calls(db: &PgPool) -> sqlx::Result<usize> {
    let limits = db::limits::all(db).await?;
    Ok(limits.count(LimitName::WordPuzzlesSuggestionsPerHour))
}

async fn suggest_words_route(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    claims: TokenUser,
    req: Json<<word_puzzles::SuggestWords as ApiEndpoint>::Req>,
) -> Result<Json<<word_puzzles::SuggestWords as ApiEndpoint>::Res>, Error> {
    let model = begin(
        model_for(&db, &settings, claims.user_id()).await?,
        validate_words_request(&req),
        (&LIMITER, most_calls(&db).await?),
        claims.user_id(),
    )?;
    let words = suggest_words(&model, &req).await?;
    Ok(Json(SuggestWordsResponse { words }))
}

async fn suggest_clues_route(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    claims: TokenUser,
    req: Json<<word_puzzles::SuggestClues as ApiEndpoint>::Req>,
) -> Result<Json<<word_puzzles::SuggestClues as ApiEndpoint>::Res>, Error> {
    let model = begin(
        model_for(&db, &settings, claims.user_id()).await?,
        validate_clues_request(&req),
        (&LIMITER, most_calls(&db).await?),
        claims.user_id(),
    )?;
    let clues = suggest_clues(&model, &req).await?;
    Ok(Json(SuggestCluesResponse { clues }))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <word_puzzles::SuggestWords as ApiEndpoint>::Path::PATH,
        word_puzzles::SuggestWords::METHOD
            .route()
            .to(suggest_words_route),
    )
    .route(
        <word_puzzles::SuggestClues as ApiEndpoint>::Path::PATH,
        word_puzzles::SuggestClues::METHOD
            .route()
            .to(suggest_clues_route),
    );
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    /// Answers from a script, and records the prompts it got.
    struct FakeModel {
        answers: RefCell<VecDeque<Result<String, ModelError>>>,
        prompts: RefCell<Vec<String>>,
    }

    impl FakeModel {
        fn new(answers: Vec<Result<&str, ModelError>>) -> Self {
            Self {
                answers: RefCell::new(answers.into_iter().map(|a| a.map(str::to_owned)).collect()),
                prompts: RefCell::new(Vec::new()),
            }
        }

        fn calls(&self) -> usize {
            self.prompts.borrow().len()
        }
    }

    impl SuggestionModel for FakeModel {
        async fn complete(&self, _system: &str, user: &str) -> Result<String, ModelError> {
            self.prompts.borrow_mut().push(user.to_owned());
            self.answers
                .borrow_mut()
                .pop_front()
                .unwrap_or_else(|| Ok("{}".to_owned()))
        }
    }

    fn words_req(count: u8, language: WordLanguage, exclude: &[&str]) -> SuggestWordsRequest {
        SuggestWordsRequest {
            topic: "Hanukkah".into(),
            age: AgeBand::Ages7To9,
            language,
            count,
            exclude: exclude.iter().map(|s| s.to_string()).collect(),
        }
    }

    #[actix_rt::test]
    async fn valid_json() {
        let model = FakeModel::new(vec![Ok(
            r#"{"words": ["Candle", "Dreidel", "Latkes", "Gelt"]}"#,
        )]);
        let words = suggest_words(&model, &words_req(4, WordLanguage::English, &[]))
            .await
            .unwrap();
        assert_eq!(words, vec!["Candle", "Dreidel", "Latkes", "Gelt"]);
        assert_eq!(model.calls(), 1);
    }

    #[actix_rt::test]
    async fn json_in_prose_or_code_fences() {
        let model = FakeModel::new(vec![Ok(
            "Sure! Here you go:\n```json\n{\"words\": [\"Candle\", \"Gelt\", \"Oil\"]}\n```\nHave fun.",
        )]);
        let words = suggest_words(&model, &words_req(3, WordLanguage::English, &[]))
            .await
            .unwrap();
        assert_eq!(words, vec!["Candle", "Gelt", "Oil"]);
    }

    #[actix_rt::test]
    async fn invalid_json_then_retry() {
        let model = FakeModel::new(vec![
            Ok("I can't format JSON today"),
            Ok(r#"{"words": ["Candle", "Gelt", "Oil", "Menorah"]}"#),
        ]);
        let words = suggest_words(&model, &words_req(4, WordLanguage::English, &[]))
            .await
            .unwrap();
        assert_eq!(words.len(), 4);
        assert_eq!(model.calls(), 2);
    }

    #[actix_rt::test]
    async fn drops_invalid_duplicate_and_excluded_then_retries_once() {
        let model = FakeModel::new(vec![
            Ok(r#"{"words": ["Candle", "candle", "Ox", "Sufganiyot123", "Gelt", "Dreidel"]}"#),
            Ok(r#"{"words": ["Latkes", "Gelt"]}"#),
        ]);
        let words = suggest_words(&model, &words_req(4, WordLanguage::English, &["dreidel"]))
            .await
            .unwrap();
        // Candle, Gelt from the first answer; Latkes from the retry; never Dreidel (excluded)
        assert_eq!(words, vec!["Candle", "Gelt", "Latkes"]);
        assert_eq!(model.calls(), 2);
        // the retry asks for the missing number and avoids what we have
        let retry = &model.prompts.borrow()[1];
        assert!(retry.starts_with("Suggest 2 words"));
        assert!(retry.contains("Candle") && retry.contains("dreidel"));
    }

    #[actix_rt::test]
    async fn hebrew_niqqud_stripped() {
        let model = FakeModel::new(vec![Ok(
            r#"{"words": ["סְבִיבוֹן", "לְבִיבָה", "נֵרוֹת", "שַׁמָּשׁ", "cat"]}"#,
        )]);
        let words = suggest_words(&model, &words_req(4, WordLanguage::Hebrew, &[]))
            .await
            .unwrap();
        assert_eq!(words, vec!["סביבון", "לביבה", "נרות", "שמש"]);
    }

    #[test]
    fn not_configured_is_501() {
        let settings = RuntimeSettings::new(
            shared::config::RemoteTarget::Local,
            0,
            0,
            None,
            None,
            None,
            Box::new([0; 32]),
            None,
            None,
            None,
        );
        assert!(settings.anthropic_api_key.is_none());
        let limiter = RateLimiter::new(RATE_WINDOW);
        // not configured wins over a bad request
        let err = begin(
            Claude::from_settings(&settings),
            validate_words_request(&words_req(99, WordLanguage::English, &[])),
            (&limiter, 30),
            UserId::from_u128(1),
        )
        .err()
        .unwrap();
        assert!(matches!(
            err,
            Error::DisabledService(ServiceKindError::Claude)
        ));
        assert_eq!(err.status(), http::StatusCode::NOT_IMPLEMENTED);
    }

    #[actix_rt::test]
    async fn upstream_error_is_502() {
        let model = FakeModel::new(vec![Err(ModelError::Upstream("status 500".into()))]);
        let err = suggest_words(&model, &words_req(4, WordLanguage::English, &[]))
            .await
            .unwrap_err();
        assert_eq!(err.status(), http::StatusCode::BAD_GATEWAY);

        let model = FakeModel::new(vec![Err(ModelError::Timeout)]);
        let err = suggest_clues(
            &model,
            &SuggestCluesRequest {
                topic: "Hanukkah".into(),
                age: AgeBand::Ages7To9,
                language: WordLanguage::English,
                clue_language: None,
                words: vec!["Candle".into()],
            },
        )
        .await
        .unwrap_err();
        assert_eq!(err.status(), http::StatusCode::BAD_GATEWAY);
    }

    #[actix_rt::test]
    async fn failed_retry_returns_what_we_have() {
        let model = FakeModel::new(vec![
            Ok(r#"{"words": ["Candle"]}"#),
            Err(ModelError::Timeout),
        ]);
        let words = suggest_words(&model, &words_req(4, WordLanguage::English, &[]))
            .await
            .unwrap();
        assert_eq!(words, vec!["Candle"]);
    }

    #[actix_rt::test]
    async fn nothing_usable_is_502() {
        let model = FakeModel::new(vec![Ok("not json"), Ok("still not json")]);
        let err = suggest_words(&model, &words_req(4, WordLanguage::English, &[]))
            .await
            .unwrap_err();
        assert_eq!(err.status(), http::StatusCode::BAD_GATEWAY);
        assert_eq!(model.calls(), 2);

        let model = FakeModel::new(vec![Ok(r#"{"clues": []}"#), Ok("I can't help")]);
        let err = suggest_clues(
            &model,
            &SuggestCluesRequest {
                topic: "Hanukkah".into(),
                age: AgeBand::Ages7To9,
                language: WordLanguage::English,
                clue_language: None,
                words: vec!["Candle".into()],
            },
        )
        .await
        .unwrap_err();
        assert_eq!(err.status(), http::StatusCode::BAD_GATEWAY);
    }

    #[test]
    fn give_away_is_per_word() {
        assert!(clean_clue(
            "Oil",
            "No ill will at all",
            WordLanguage::English,
            WordLanguage::English
        )
        .is_some());
        assert!(clean_clue(
            "Oil",
            "Olive oil burns",
            WordLanguage::English,
            WordLanguage::English
        )
        .is_none());
        assert!(clean_clue(
            "נר",
            "מדליקים בנר",
            WordLanguage::Hebrew,
            WordLanguage::Hebrew
        )
        .is_none());
    }

    #[actix_rt::test]
    async fn bad_requests() {
        let model = FakeModel::new(vec![]);
        let mut req = words_req(4, WordLanguage::English, &[]);
        req.topic = "x".repeat(61);
        assert_eq!(
            suggest_words(&model, &req).await.unwrap_err().status(),
            http::StatusCode::BAD_REQUEST
        );
        let req = words_req(16, WordLanguage::English, &[]);
        assert_eq!(
            suggest_words(&model, &req).await.unwrap_err().status(),
            http::StatusCode::BAD_REQUEST
        );
        let many: Vec<String> = (0..51).map(|i| format!("word{i}")).collect();
        let many: Vec<&str> = many.iter().map(String::as_str).collect();
        let req = words_req(4, WordLanguage::English, &many);
        assert_eq!(
            suggest_words(&model, &req).await.unwrap_err().status(),
            http::StatusCode::BAD_REQUEST
        );
        let long = "x".repeat(41);
        let req = words_req(4, WordLanguage::English, &[long.as_str()]);
        assert_eq!(
            suggest_words(&model, &req).await.unwrap_err().status(),
            http::StatusCode::BAD_REQUEST
        );
        let bad_clue_words: [Vec<String>; 3] = [
            vec!["Candle".into(), "not a word!".into()],
            vec!["שלום".into()],
            vec!["x".repeat(13)],
        ];
        for words in bad_clue_words {
            let req = SuggestCluesRequest {
                topic: "Hanukkah".into(),
                age: AgeBand::Ages7To9,
                language: WordLanguage::English,
                clue_language: None,
                words,
            };
            assert_eq!(
                suggest_clues(&model, &req).await.unwrap_err().status(),
                http::StatusCode::BAD_REQUEST
            );
        }
        assert_eq!(model.calls(), 0);
    }

    #[actix_rt::test]
    async fn clues_matched_cleaned_and_retried() {
        let model = FakeModel::new(vec![
            Ok(r#"```json
{"clues": [
  {"word": "candle", "clue": "We light one more each night"},
  {"word": "Gelt", "clue": "Gelt is chocolate money"},
  {"word": "Nonsense", "clue": "Not asked for"}
]}
```"#),
            Ok(r#"{"clues": [{"word": "Gelt", "clue": "Chocolate coins"}]}"#),
        ]);
        let clues = suggest_clues(
            &model,
            &SuggestCluesRequest {
                topic: "Hanukkah".into(),
                age: AgeBand::Ages7To9,
                language: WordLanguage::English,
                clue_language: None,
                words: vec!["Candle".into(), "Gelt".into()],
            },
        )
        .await
        .unwrap();
        assert_eq!(
            clues,
            vec![
                SuggestedClue {
                    word: "Candle".into(),
                    clue: "We light one more each night".into()
                },
                SuggestedClue {
                    word: "Gelt".into(),
                    clue: "Chocolate coins".into()
                },
            ]
        );
        assert_eq!(model.calls(), 2);
    }

    #[actix_rt::test]
    async fn english_clues_for_hebrew_words() {
        let model = FakeModel::new(vec![
            Ok(r#"{"clues": [
  {"word": "נֵר", "clue": "We light one more each night"},
  {"word": "סביבון", "clue": "מסתובב בחנוכה"},
  {"word": "שמן", "clue": "It burned for eight days: שמן"}
]}"#),
            Ok(r#"{"clues": [{"word": "סביבון", "clue": "A spinning top"}]}"#),
        ]);
        let clues = suggest_clues(
            &model,
            &SuggestCluesRequest {
                topic: "Hanukkah".into(),
                age: AgeBand::Ages7To9,
                language: WordLanguage::Hebrew,
                clue_language: Some(WordLanguage::English),
                words: vec!["נר".into(), "סביבון".into(), "שמן".into()],
            },
        )
        .await
        .unwrap();
        // a clue in the wrong language is asked for again
        assert_eq!(
            clues.iter().map(|c| c.clue.as_str()).collect::<Vec<_>>(),
            vec!["We light one more each night", "A spinning top"]
        );
        assert!(model.prompts.borrow()[0].contains("words are in Hebrew and the clues in English"));
    }

    #[test]
    fn invalid_request_costs_no_quota() {
        let limiter = RateLimiter::new(Duration::from_secs(60));
        let user = UserId::from_u128(7);
        let mut probe = words_req(4, WordLanguage::English, &[]);
        probe.topic = String::new();
        for _ in 0..3 {
            let err = begin(
                Some(()),
                validate_words_request(&probe),
                (&limiter, 1),
                user,
            )
            .err()
            .unwrap();
            assert_eq!(err.status(), http::StatusCode::BAD_REQUEST);
        }
        // the one slot is still free
        let valid = words_req(4, WordLanguage::English, &[]);
        assert!(begin(
            Some(()),
            validate_words_request(&valid),
            (&limiter, 1),
            user
        )
        .is_ok());
        let err = begin(
            Some(()),
            validate_words_request(&valid),
            (&limiter, 1),
            user,
        )
        .err()
        .unwrap();
        assert_eq!(err.status(), http::StatusCode::TOO_MANY_REQUESTS);
    }

    #[test]
    fn rate_limit_per_user() {
        let limiter = RateLimiter::new(Duration::from_secs(60));
        let (a, b) = (UserId::from_u128(1), UserId::from_u128(2));
        let t0 = Instant::now();
        assert!(limiter.allow(a, t0, 3));
        assert!(limiter.allow(a, t0, 3));
        assert!(limiter.allow(a, t0, 3));
        assert!(!limiter.allow(a, t0, 3));
        assert!(limiter.allow(b, t0, 3));
        // An admin allows more, and then less
        assert!(limiter.allow(a, t0, 4));
        assert!(!limiter.allow(a, t0, 3));
        assert!(limiter.allow(a, t0 + Duration::from_secs(61), 3));
        assert_eq!(
            Error::TooManyRequests.status(),
            http::StatusCode::TOO_MANY_REQUESTS
        );
    }

    #[test]
    fn prompts_state_audience_and_shape() {
        let system = system_prompt(AgeBand::Ages4To6, WordLanguage::Hebrew);
        assert!(system.contains("Jewish-education"));
        assert!(system.contains("4 to 6"));
        assert!(system.contains("niqqud"));
        assert!(system.contains("only a JSON object"));
        let words = words_prompt("Hanukkah", 8, &[]);
        assert!(words.contains("common noun"));
        assert!(clues_prompt(
            "Hanukkah",
            &["Candle".into()],
            WordLanguage::English,
            WordLanguage::English
        )
        .contains("does not contain the word"));
    }
}
