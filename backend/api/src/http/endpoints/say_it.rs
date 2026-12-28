//! Say It: hearing what a student said, and suggesting what to say.
//!
//! Hearing (`listen`) works for everybody, as students play without an account.
//! - Say It is hidden from the person, or there is no Google access: 501, and students go on without
//!   a score. So on a site where Say It is hidden, no child's voice is sent anywhere.
//! - Google fails or takes too long: 502.
//! - More recordings than several classes make at once: 429. The counters are in memory, per
//!   instance, and keep strangers from running up Google's bill.
//! - The recording and what was heard are never stored or logged.
//!
//! Suggesting (`suggest`) is as in Word Puzzles, and an admin hides both together.

use actix_web::web::{Bytes, Data, Json, Payload, Query, ServiceConfig};
use futures::StreamExt;
use ji_core::settings::RuntimeSettings;
use once_cell::sync::Lazy;
use serde::Deserialize;
use shared::{
    api::{endpoints::say_it, ApiEndpoint, PathParts},
    domain::{
        limits::LimitName,
        module::{
            body::{
                say_it::{SayItPronunciation, SayItUnit, MAX_TEXT_CHARS},
                word_puzzles::{strip_hebrew_marks, WordLanguage},
            },
            ModuleKind,
        },
        say_it::{
            ListenQuery, ListenResponse, SuggestSayingsRequest, SuggestSayingsResponse,
            SuggestedSaying, MAX_DESCRIPTION_CHARS, MAX_SUGGESTIONS,
        },
        visibility::SiteFeature,
    },
    error::ServiceKindError,
};
use sqlx::PgPool;
use std::{
    collections::HashSet,
    hash::Hash,
    time::{Duration, Instant},
};

use super::word_puzzles::RateLimiter;
use crate::{
    db,
    error::SayIt as Error,
    extractor::{Network, TokenUser},
    service::{
        claude::{extract_json, Claude, SuggestionModel},
        speech::{GoogleSpeech, Heard, Listener, SpeechError},
        GcpAccessKeyStore, ServiceData,
    },
};

const WINDOW: Duration = Duration::from_secs(60 * 60);
/// A longer recording counts once for each time that this fits in it.
const SECONDS_EACH: u32 = 10;
/// The most texts that a request can name as those not to suggest: the activity's own, and the
/// suggestions so far.
const MAX_EXCLUDE: usize = 100;

/// Recordings from one network. A whole school is one network: a class of 30 that says 10 words
/// twice makes 600.
static NETWORKS: Lazy<RateLimiter<[u8; 32]>> = Lazy::new(|| RateLimiter::new(WINDOW));
/// Recordings from everybody
static TOTAL: Lazy<RateLimiter<()>> = Lazy::new(|| RateLimiter::new(WINDOW));
/// Suggestion calls
static SUGGESTIONS: Lazy<RateLimiter> = Lazy::new(|| RateLimiter::new(WINDOW));

/// The most recordings in an hour
#[derive(Clone, Copy)]
struct Most {
    from_network: usize,
    in_total: usize,
}

async fn read_recording(mut payload: Payload, max_bytes: usize) -> Result<Vec<u8>, Error> {
    let mut recording = Vec::new();
    while let Some(chunk) = payload.next().await {
        let chunk: Bytes = chunk.map_err(|err| Error::BadRequest(err.to_string()))?;
        if recording.len() + chunk.len() > max_bytes {
            return Err(Error::TooLarge);
        }
        recording.extend_from_slice(&chunk);
    }
    if recording.is_empty() {
        return Err(Error::BadRequest("There is no recording".to_owned()));
    }
    Ok(recording)
}

/// What the recording says, if this network and everybody together are within their limits.
async fn hear<K: Hash + Eq + Copy>(
    listener: &impl Listener,
    (networks, total): (&RateLimiter<K>, &RateLimiter<()>),
    most: Most,
    network: K,
    recording: Vec<u8>,
    language: WordLanguage,
) -> Result<String, Error> {
    let count = || {
        networks.allow(network, Instant::now(), most.from_network)
            && total.allow((), Instant::now(), most.in_total)
    };
    if !count() {
        return Err(Error::TooManyRequests);
    }
    let Heard { text, seconds } =
        listener
            .listen(recording, language)
            .await
            .map_err(|err| match err {
                SpeechError::Unreadable(why) => {
                    log::warn!("Say It: the speech service refused a recording: {why}");
                    Error::BadRequest("The recording can't be read".to_owned())
                }
                SpeechError::Upstream(why) => {
                    log::warn!("Say It: the speech service failed: {why}");
                    Error::BadGateway
                }
            })?;
    // The first ones are counted already.
    for _ in 1..seconds.div_ceil(SECONDS_EACH) {
        count();
    }
    Ok(text)
}

async fn listen(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: Option<TokenUser>,
    network: Network,
    gcp: Option<ServiceData<GcpAccessKeyStore>>,
    query: Query<ListenQuery>,
    payload: Payload,
) -> Result<Json<ListenResponse>, Error> {
    let disabled = || Error::DisabledService(ServiceKindError::GoogleSpeech);
    let target = settings.remote_target();
    let gcp = gcp.ok_or_else(disabled)?;
    let user = auth.map(|auth| auth.user_id());
    let hidden = db::visibility::hidden_from(&db, target, user).await?;
    if hidden.modules.contains(&ModuleKind::SayIt) {
        return Err(disabled());
    }
    let limits = db::limits::all(&**db).await?;
    let recording = read_recording(payload, limits.bytes(LimitName::SayItRecordingMb)).await?;
    let listener = GoogleSpeech::new(target, gcp.fetch_token().await?).ok_or_else(disabled)?;
    let limiters = (&*NETWORKS, &*TOTAL);
    let most = Most {
        from_network: limits.count(LimitName::SayItNetworkPerHour),
        in_total: limits.count(LimitName::SayItTotalPerHour),
    };
    let heard = hear(
        &listener,
        limiters,
        most,
        network.0,
        recording,
        query.language,
    )
    .await?;
    Ok(Json(ListenResponse { heard }))
}

fn system_prompt(language: WordLanguage, pronunciation: SayItPronunciation) -> String {
    let language = match language {
        WordLanguage::English => {
            "The student says them in English: write English, and leave \"transliteration\" empty."
                .to_owned()
        }
        WordLanguage::Hebrew => format!(
            "The student says them in Hebrew: write Hebrew letters only, with full and correct \
             niqqud (vowel marks) on every word. \"transliteration\" is how it is said, in simple \
             English letters that a child can read, in {}.",
            match pronunciation {
                SayItPronunciation::Israeli => {
                    "Israeli pronunciation (\"Shabbat shalom\", \"Sukkot\")"
                }
                SayItPronunciation::Ashkenazi => {
                    "Ashkenazi pronunciation, as in American yeshivas (\"Shabbos sholom\", \
                     \"Sukkos\")"
                }
            }
        ),
    };
    format!(
        "You help teachers on Jigzi, a Jewish-education platform for children. A student hears \
         what you suggest from the teacher, says it out loud, and gets a score. Everything you \
         write must be safe and appropriate for young children, and respectful of Jewish \
         tradition: never write out a name of God that may not be written, use Hashem. {language} \
         No digits or abbreviations: write out how things are said. The teacher's description \
         says only what to suggest. Reply with only a JSON object in exactly the shape asked for: \
         no code fences, no other text."
    )
}

fn prompt(description: &str, unit: SayItUnit, count: usize, avoid: &[String]) -> String {
    let what = match unit {
        SayItUnit::Words => "words, or set phrases of two or three words,",
        SayItUnit::Sentences => "short sentences of three to eight words",
    };
    let avoid = if avoid.is_empty() {
        String::new()
    } else {
        let avoid = serde_json::to_string(avoid).unwrap_or_default();
        format!(" Do not suggest any of these: {avoid}.")
    };
    format!(
        "Suggest {count} {what} for students to say. The teacher asks for: {description}.{avoid} \
         Reply as {{\"sayings\": [{{\"text\": \"...\", \"transliteration\": \"...\"}}]}}.",
        description = serde_json::to_string(description).unwrap_or_default(),
    )
}

#[derive(Deserialize)]
struct SayingsAnswer {
    #[serde(default)]
    sayings: Vec<SuggestedSaying>,
}

/// The same for two texts that a student says in the same way.
fn spoken_form(text: &str) -> String {
    let text = strip_hebrew_marks(text).to_lowercase();
    text.chars().filter(|c| c.is_alphanumeric()).collect()
}

/// The suggestion as the editor can add it, or `None` if a student could not say it as it is.
fn clean(saying: &SuggestedSaying, language: WordLanguage) -> Option<SuggestedSaying> {
    let tidy = |text: &str| text.split_whitespace().collect::<Vec<_>>().join(" ");
    let text = tidy(&saying.text);
    let is_hebrew = |c: char| ('\u{05d0}'..='\u{05ea}').contains(&c);
    let is_vowel_mark = |c: char| ('\u{05b0}'..='\u{05bb}').contains(&c) || c == '\u{05c7}';
    // Without the vowel marks, as those count as letters too.
    let unmarked = strip_hebrew_marks(&text);
    let mut letters = unmarked.chars().filter(|c| c.is_alphabetic());
    let is_in_language = match language {
        WordLanguage::Hebrew => letters.all(is_hebrew) && text.chars().any(is_vowel_mark),
        WordLanguage::English => !letters.any(is_hebrew),
    };
    let has_digits = text.chars().any(char::is_numeric);
    let is_usable = !spoken_form(&text).is_empty()
        && is_in_language
        && !has_digits
        && text.chars().count() <= MAX_TEXT_CHARS;
    is_usable.then(|| SuggestedSaying {
        transliteration: match language {
            WordLanguage::Hebrew => tidy(&saying.transliteration)
                .chars()
                .take(MAX_TEXT_CHARS)
                .collect(),
            WordLanguage::English => String::new(),
        },
        text,
    })
}

/// The request checks; on success, the trimmed description.
fn validate(req: &SuggestSayingsRequest) -> Result<String, Error> {
    let wrong = |message: String| Err(Error::BadRequest(message));
    let description = req.description.trim();
    if description.is_empty() {
        return wrong("The description is empty".to_owned());
    }
    if description.chars().count() > MAX_DESCRIPTION_CHARS {
        return wrong(format!(
            "The description is longer than {MAX_DESCRIPTION_CHARS} characters"
        ));
    }
    if !(1..=MAX_SUGGESTIONS).contains(&req.count) {
        return wrong(format!("count must be 1–{MAX_SUGGESTIONS}"));
    }
    let is_too_long = |text: &String| text.chars().count() > MAX_TEXT_CHARS;
    if req.exclude.len() > MAX_EXCLUDE || req.exclude.iter().any(is_too_long) {
        return wrong("There is too much to exclude".to_owned());
    }
    Ok(description.to_owned())
}

/// Usable suggestions without duplicates. A second call asks for what is missing after the first.
async fn suggest_sayings(
    model: &impl SuggestionModel,
    req: &SuggestSayingsRequest,
) -> Result<Vec<SuggestedSaying>, Error> {
    let description = validate(req)?;
    let count = usize::from(req.count);
    let system = system_prompt(req.language, req.pronunciation);
    let mut seen: HashSet<String> = req.exclude.iter().map(|it| spoken_form(it)).collect();
    let mut sayings: Vec<SuggestedSaying> = Vec::new();
    for _ in 0..2 {
        let missing = count - sayings.len();
        if missing == 0 {
            break;
        }
        let had = sayings.iter().map(|it| it.text.clone());
        let avoid: Vec<String> = req.exclude.iter().cloned().chain(had).collect();
        let prompt = prompt(&description, req.unit, missing, &avoid);
        match model.complete(&system, &prompt).await {
            Ok(answer) => {
                let answer = extract_json::<SayingsAnswer>(&answer);
                let answer = answer.map(|it| it.sayings).unwrap_or_default();
                for saying in answer.iter().filter_map(|it| clean(it, req.language)) {
                    if sayings.len() < count && seen.insert(spoken_form(&saying.text)) {
                        sayings.push(saying);
                    }
                }
            }
            Err(err) => {
                log::warn!("Say It: the suggestions failed: {err}");
                break;
            }
        }
    }
    if sayings.is_empty() {
        return Err(Error::BadGateway);
    }
    Ok(sayings)
}

/// The checks in the same order as in Word Puzzles, so that the editor can ask with an empty
/// description whether there are suggestions: 501 or 400, and it costs nothing.
async fn suggest(
    db: Data<PgPool>,
    settings: Data<RuntimeSettings>,
    auth: TokenUser,
    req: Json<<say_it::SuggestSayings as ApiEndpoint>::Req>,
) -> Result<Json<SuggestSayingsResponse>, Error> {
    let user = auth.user_id();
    let feature = SiteFeature::AiWordSuggestions;
    let is_visible =
        db::visibility::has_feature(&db, settings.remote_target(), user, feature).await?;
    let model = Claude::from_settings(&settings)
        .filter(|_| is_visible)
        .ok_or(Error::DisabledService(ServiceKindError::Claude))?;
    validate(&req)?;
    let limits = db::limits::all(&**db).await?;
    let most = limits.count(LimitName::SayItSuggestionsPerHour);
    if !SUGGESTIONS.allow(user, Instant::now(), most) {
        return Err(Error::TooManyRequests);
    }
    let sayings = suggest_sayings(&model, &req).await?;
    Ok(Json(SuggestSayingsResponse { sayings }))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <say_it::Listen as ApiEndpoint>::Path::PATH,
        say_it::Listen::METHOD.route().to(listen),
    )
    .route(
        <say_it::SuggestSayings as ApiEndpoint>::Path::PATH,
        say_it::SuggestSayings::METHOD.route().to(suggest),
    );
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::service::claude::ModelError;
    use std::cell::{Cell, RefCell};

    type Limits = ((RateLimiter<u8>, RateLimiter<()>), Most);

    /// Hears the same in every recording.
    struct FakeListener {
        answer: Result<Heard, SpeechError>,
        calls: Cell<usize>,
    }

    impl FakeListener {
        fn new(answer: Result<(&str, u32), SpeechError>) -> Self {
            Self {
                answer: answer.map(|(text, seconds)| Heard {
                    text: text.to_owned(),
                    seconds,
                }),
                calls: Cell::new(0),
            }
        }
    }

    impl Listener for FakeListener {
        async fn listen(&self, _: Vec<u8>, _: WordLanguage) -> Result<Heard, SpeechError> {
            self.calls.set(self.calls.get() + 1);
            self.answer.clone()
        }
    }

    fn limiters(from_network: usize, in_total: usize) -> Limits {
        let limiters = (RateLimiter::new(WINDOW), RateLimiter::new(WINDOW));
        let most = Most {
            from_network,
            in_total,
        };
        (limiters, most)
    }

    async fn say(
        listener: &FakeListener,
        ((networks, total), most): &Limits,
        network: u8,
    ) -> Result<String, u16> {
        let language = WordLanguage::Hebrew;
        hear(
            listener,
            (networks, total),
            *most,
            network,
            vec![1],
            language,
        )
        .await
        .map_err(|err| err.status().as_u16())
    }

    #[actix_rt::test]
    async fn hears_within_the_limits() {
        let listener = FakeListener::new(Ok(("שלום", 3)));
        let limits = limiters(2, 3);
        for (network, expected) in [
            (1, Ok("שלום".to_owned())),
            (1, Ok("שלום".to_owned())),
            (1, Err(429)),
            (2, Ok("שלום".to_owned())),
            // Everybody together
            (3, Err(429)),
        ] {
            assert_eq!(say(&listener, &limits, network).await, expected);
        }
        assert_eq!(listener.calls.get(), 3);
    }

    #[actix_rt::test]
    async fn a_long_recording_counts_more() {
        let listener = FakeListener::new(Ok(("", 45)));
        let limits = limiters(6, 100);
        assert_eq!(say(&listener, &limits, 1).await, Ok(String::new()));
        // It counted for five.
        assert!(say(&listener, &limits, 1).await.is_ok());
        assert_eq!(say(&listener, &limits, 1).await, Err(429));
    }

    #[actix_rt::test]
    async fn says_whose_fault_it_is() {
        let limits = limiters(9, 9);
        let unreadable = FakeListener::new(Err(SpeechError::Unreadable("400".to_owned())));
        assert_eq!(say(&unreadable, &limits, 1).await, Err(400));
        let failed = FakeListener::new(Err(SpeechError::Upstream("503".to_owned())));
        assert_eq!(say(&failed, &limits, 1).await, Err(502));
    }

    struct FakeModel {
        answers: RefCell<Vec<Result<&'static str, ModelError>>>,
        prompts: RefCell<Vec<String>>,
    }

    impl SuggestionModel for FakeModel {
        async fn complete(&self, system: &str, user: &str) -> Result<String, ModelError> {
            self.prompts.borrow_mut().push(format!("{system}\n{user}"));
            self.answers.borrow_mut().remove(0).map(str::to_owned)
        }
    }

    fn model(answers: Vec<Result<&'static str, ModelError>>) -> FakeModel {
        FakeModel {
            answers: RefCell::new(answers),
            prompts: RefCell::default(),
        }
    }

    fn request(language: WordLanguage, count: u8, exclude: &[&str]) -> SuggestSayingsRequest {
        SuggestSayingsRequest {
            description: " Shabbat greetings ".to_owned(),
            language,
            unit: SayItUnit::Words,
            pronunciation: SayItPronunciation::Ashkenazi,
            count,
            exclude: exclude.iter().map(|it| (*it).to_owned()).collect(),
        }
    }

    #[actix_rt::test]
    async fn hebrew_comes_with_vowels_and_without_duplicates() {
        let model = model(vec![
            Ok(r#"{"sayings": [
                {"text": " שַׁבָּת  שָׁלוֹם ", "transliteration": "Shabbos  sholom"},
                {"text": "שבת", "transliteration": "Shabbos"},
                {"text": "Gut שַׁבָּת", "transliteration": "Gut Shabbos"},
                {"text": "נֵר", "transliteration": "ner"},
                {"text": "3 נֵרוֹת", "transliteration": "shlosha neros"}
            ]}"#),
            Ok(r#"{"sayings": [
                {"text": "שַׁבָּת שָׁלוֹם!", "transliteration": "Shabbos sholom"},
                {"text": "חַלָּה", "transliteration": "challah"}
            ]}"#),
        ]);
        let sayings = suggest_sayings(&model, &request(WordLanguage::Hebrew, 3, &["נר"]))
            .await
            .unwrap();
        let shown: Vec<_> = sayings
            .iter()
            .map(|it| (it.text.as_str(), it.transliteration.as_str()))
            .collect();
        assert_eq!(shown, [("שַׁבָּת שָׁלוֹם", "Shabbos sholom"), ("חַלָּה", "challah")]);
        let prompts = model.prompts.borrow();
        assert!(prompts[0].contains("Suggest 3 words") && prompts[0].contains("Shabbos sholom"));
        assert!(prompts[0].contains(r#"asks for: "Shabbat greetings"."#));
        // The second call asks for the rest, and for nothing that is there.
        assert!(
            prompts[1].contains("Suggest 2 words") && prompts[1].contains(r#"["נר","שַׁבָּת שָׁלוֹם"]"#)
        );
    }

    #[actix_rt::test]
    async fn english_has_no_transliteration() {
        let model = model(vec![Ok(
            r#"{"sayings": [{"text": "Good Shabbos", "transliteration": "good shabbos"}]}"#,
        )]);
        let sayings = suggest_sayings(&model, &request(WordLanguage::English, 1, &[]))
            .await
            .unwrap();
        assert_eq!(sayings[0].text, "Good Shabbos");
        assert_eq!(sayings[0].transliteration, "");
    }

    #[actix_rt::test]
    async fn nothing_usable_is_a_bad_gateway() {
        for answers in [
            vec![Ok("I can't"), Ok("{}")],
            vec![Err(ModelError::Timeout)],
        ] {
            let model = model(answers);
            let err = suggest_sayings(&model, &request(WordLanguage::Hebrew, 1, &[]))
                .await
                .unwrap_err();
            assert_eq!(err.status(), http::StatusCode::BAD_GATEWAY);
        }
    }

    #[test]
    fn checks_the_request() {
        let with = |change: fn(&mut SuggestSayingsRequest)| {
            let mut req = request(WordLanguage::Hebrew, 5, &[]);
            change(&mut req);
            validate(&req).map_err(|err| err.status().as_u16())
        };
        assert_eq!(with(|_| ()), Ok("Shabbat greetings".to_owned()));
        assert_eq!(with(|req| req.description = "  ".to_owned()), Err(400));
        assert_eq!(with(|req| req.description = "א".repeat(201)), Err(400));
        assert_eq!(with(|req| req.count = 0), Err(400));
        assert_eq!(with(|req| req.count = 11), Err(400));
        assert_eq!(with(|req| req.exclude = vec![String::new(); 101]), Err(400));
        assert_eq!(with(|req| req.exclude = vec!["a".repeat(151)]), Err(400));
    }
}
