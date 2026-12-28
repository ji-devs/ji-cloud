//! Google's Speech-to-Text, which writes down what a student said in Say It.
//!
//! - The recording goes to Google and is dropped as soon as the answer is there. It is never stored
//!   or logged, and neither is what was heard. Google keeps nothing either, unless somebody turns
//!   on data logging for the project: never do.
//! - The model is Chirp 2. The later ones count as generative AI, which Google's terms don't allow
//!   in something that children use.
//! - Google gets no hint of what the student should have said: with one, it hears that also in a
//!   recording of something else.
//!
//! The call sits behind [`Listener`], so that the endpoint is tested without Google.

use once_cell::sync::Lazy;
use serde::Deserialize;
use shared::{config::RemoteTarget, domain::module::body::word_puzzles::WordLanguage};
use std::time::Duration;

/// Chirp 2 runs in a few regions only.
const REGION: &str = "us-central1";
const MODEL: &str = "chirp_2";
/// A student waits for the answer.
const TIMEOUT: Duration = Duration::from_secs(20);

static CLIENT: Lazy<Option<reqwest::Client>> =
    Lazy::new(|| reqwest::Client::builder().timeout(TIMEOUT).build().ok());

/// What was heard in a recording.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Heard {
    /// The words. Empty if there were none.
    pub text: String,
    /// The length that Google bills
    pub seconds: u32,
}

/// Why nothing could be heard. It never holds what the student said.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SpeechError {
    /// It is no recording that Google can read, or a longer one than a minute. Or Google knows
    /// nothing of the model or the language, so it holds what Google says of it
    Unreadable(String),
    /// Google failed, refused, or took too long
    Upstream(String),
}

/// Something that writes down what a recording says.
pub trait Listener {
    fn listen(
        &self,
        recording: Vec<u8>,
        language: WordLanguage,
    ) -> impl std::future::Future<Output = Result<Heard, SpeechError>>;
}

/// Google's Speech-to-Text.
pub struct GoogleSpeech {
    client: reqwest::Client,
    url: String,
    access_token: String,
}

impl GoogleSpeech {
    pub fn new(target: RemoteTarget, access_token: String) -> Option<Self> {
        Some(Self {
            client: CLIENT.as_ref()?.clone(),
            url: recognize_url(target.google_project()),
            access_token,
        })
    }
}

fn recognize_url(project: &str) -> String {
    format!(
        "https://{REGION}-speech.googleapis.com/v2/projects/{project}/locations/{REGION}/recognizers/_:recognize"
    )
}

const fn language_code(language: WordLanguage) -> &'static str {
    match language {
        WordLanguage::Hebrew => "iw-IL",
        WordLanguage::English => "en-US",
    }
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct Answer {
    results: Vec<Part>,
    metadata: Metadata,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct Part {
    alternatives: Vec<Alternative>,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct Alternative {
    transcript: String,
}

#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
struct Metadata {
    total_billed_duration: String,
}

fn heard(answer: &Answer) -> Heard {
    let parts = answer.results.iter();
    let text: Vec<&str> = parts
        .filter_map(|part| part.alternatives.first())
        .flat_map(|best| best.transcript.split_whitespace())
        .collect();
    // Such as "3s"
    let billed = answer.metadata.total_billed_duration.trim_end_matches('s');
    Heard {
        text: text.join(" "),
        seconds: billed.parse::<f64>().map_or(0, |it| it.ceil() as u32),
    }
}

impl Listener for GoogleSpeech {
    async fn listen(
        &self,
        recording: Vec<u8>,
        language: WordLanguage,
    ) -> Result<Heard, SpeechError> {
        let upstream = |err: reqwest::Error| {
            // The reader's own message can quote the answer, and with it what the student said.
            let why = if err.is_decode() {
                "its answer can't be read".to_owned()
            } else {
                err.without_url().to_string()
            };
            SpeechError::Upstream(why)
        };
        let body = serde_json::json!({
            "config": {
                "model": MODEL,
                "languageCodes": [language_code(language)],
                "autoDecodingConfig": {},
            },
            "content": base64::encode(recording),
        });
        let response = self
            .client
            .post(&self.url)
            .bearer_auth(&self.access_token)
            .json(&body)
            .send()
            .await
            .map_err(upstream)?;
        match response.status() {
            status if status.is_success() => {
                Ok(heard(&response.json::<Answer>().await.map_err(upstream)?))
            }
            status => {
                // Why, such as a missing permission. It repeats nothing of the recording.
                let why = response.text().await.unwrap_or_default();
                let why = format!("{status}: {why:.300}");
                Err(match status {
                    reqwest::StatusCode::BAD_REQUEST => SpeechError::Unreadable(why),
                    _ => SpeechError::Upstream(why),
                })
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn read(answer: serde_json::Value) -> Heard {
        heard(&serde_json::from_value(answer).unwrap())
    }

    #[test]
    fn joins_what_was_heard() {
        let answer = serde_json::json!({
            "results": [
                { "alternatives": [{ "transcript": "שבת", "confidence": 0.9 }, { "transcript": "שבט" }], "languageCode": "iw-IL" },
                { "resultEndOffset": "2s" },
                { "alternatives": [{ "transcript": "  שלום " }] },
            ],
            "metadata": { "totalBilledDuration": "3s" },
        });
        assert_eq!(
            read(answer),
            Heard {
                text: "שבת שלום".to_owned(),
                seconds: 3
            }
        );
    }

    #[test]
    fn silence_is_no_error() {
        let nothing = Heard {
            text: String::new(),
            seconds: 0,
        };
        assert_eq!(read(serde_json::json!({})), nothing);
        assert_eq!(read(serde_json::json!({ "results": [{}] })), nothing);
    }

    #[test]
    fn asks_the_project_of_the_site() {
        assert_eq!(
            recognize_url(RemoteTarget::Sandbox.google_project()),
            "https://us-central1-speech.googleapis.com/v2/projects/ji-cloud-developer-sandbox/locations/us-central1/recognizers/_:recognize"
        );
    }
}
