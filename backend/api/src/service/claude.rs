//! The Claude API (Anthropic Messages API), used for Word Puzzles word and clue suggestions.
//!
//! The call sits behind [`SuggestionModel`] so the suggestion logic is tested with a fake model;
//! tests never call the real API.

use ji_core::settings::RuntimeSettings;
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use std::time::Duration;

/// One HTTP client for every call, so connections are reused.
static CLIENT: Lazy<Option<reqwest::Client>> =
    Lazy::new(|| reqwest::Client::builder().timeout(TIMEOUT).build().ok());

/// The Messages API endpoint
pub const MESSAGES_URL: &str = "https://api.anthropic.com/v1/messages";
/// The API version header value
pub const ANTHROPIC_VERSION: &str = "2023-06-01";
/// Most tokens in one answer. Thinking shares this budget, so it is well above what the JSON
/// needs.
pub const MAX_TOKENS: u32 = 4096;
/// Thinking effort. Current models reject non-default sampling parameters (`temperature`), and
/// think by default; low effort keeps answers fast and inside [`MAX_TOKENS`].
pub const EFFORT: &str = "low";
/// How long one call may take
pub const TIMEOUT: Duration = Duration::from_secs(20);

/// Why a model call failed. Both become a 502 for the editor.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ModelError {
    /// The API answered with a non-2xx status, or an answer we couldn't read
    Upstream(String),
    /// The call took longer than [`TIMEOUT`]
    Timeout,
}

impl std::fmt::Display for ModelError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Upstream(message) => write!(f, "suggestion service error: {message}"),
            Self::Timeout => write!(f, "suggestion service timed out"),
        }
    }
}

/// A model that answers a system prompt and one user message with text.
pub trait SuggestionModel {
    /// Send the prompt; the answer's text.
    fn complete(
        &self,
        system: &str,
        user: &str,
    ) -> impl std::future::Future<Output = Result<String, ModelError>>;
}

/// The Claude API client.
pub struct Claude {
    client: reqwest::Client,
    api_key: String,
    model: String,
}

impl Claude {
    /// A client, or `None` when no API key is configured (the routes then return 501).
    pub fn new(api_key: Option<&str>, model: &str) -> Option<Self> {
        let api_key = api_key.map(str::trim).filter(|key| !key.is_empty())?;
        let client = CLIENT.as_ref()?.clone();
        Some(Self {
            client,
            api_key: api_key.to_owned(),
            model: model.trim().to_owned(),
        })
    }

    /// A client from the runtime settings (`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`).
    pub fn from_settings(settings: &RuntimeSettings) -> Option<Self> {
        Self::new(
            settings.anthropic_api_key.as_deref(),
            &settings.anthropic_model,
        )
    }
}

#[derive(Serialize)]
struct MessagesRequest<'a> {
    model: &'a str,
    max_tokens: u32,
    output_config: OutputConfig,
    system: &'a str,
    messages: [Message<'a>; 1],
}

#[derive(Serialize)]
struct OutputConfig {
    effort: &'static str,
}

#[derive(Serialize)]
struct Message<'a> {
    role: &'static str,
    content: &'a str,
}

#[derive(Deserialize)]
struct MessagesResponse {
    #[serde(default)]
    content: Vec<ContentBlock>,
    #[serde(default)]
    stop_reason: Option<String>,
}

#[derive(Deserialize)]
struct ContentBlock {
    #[serde(rename = "type")]
    kind: String,
    #[serde(default)]
    text: Option<String>,
}

impl SuggestionModel for Claude {
    async fn complete(&self, system: &str, user: &str) -> Result<String, ModelError> {
        let body = MessagesRequest {
            model: &self.model,
            max_tokens: MAX_TOKENS,
            output_config: OutputConfig { effort: EFFORT },
            system,
            messages: [Message {
                role: "user",
                content: user,
            }],
        };
        let response = self
            .client
            .post(MESSAGES_URL)
            .header("x-api-key", &self.api_key)
            .header("anthropic-version", ANTHROPIC_VERSION)
            .json(&body)
            .send()
            .await
            .map_err(map_reqwest_error)?;
        let status = response.status();
        if !status.is_success() {
            // the error body says why; it never contains the key
            let detail = response.text().await.unwrap_or_default();
            log::warn!("Claude API returned {status}: {detail:.300}");
            return Err(ModelError::Upstream(format!("status {status}")));
        }
        let response: MessagesResponse = response.json().await.map_err(map_reqwest_error)?;
        // a truncated or refused answer is usually unusable: say why
        if let Some(reason) = response
            .stop_reason
            .as_deref()
            .filter(|reason| *reason != "end_turn")
        {
            log::warn!("Claude API stopped with {reason}");
        }
        Ok(response
            .content
            .into_iter()
            .filter(|block| block.kind == "text")
            .filter_map(|block| block.text)
            .collect::<Vec<_>>()
            .join(""))
    }
}

/// reqwest errors carry the URL but never the headers, so the key can't leak through them.
fn map_reqwest_error(err: reqwest::Error) -> ModelError {
    if err.is_timeout() {
        ModelError::Timeout
    } else {
        ModelError::Upstream(err.without_url().to_string())
    }
}

/// The JSON object in a model's answer: code fences and any prose around the object are
/// dropped. `None` if there is no object that parses.
pub fn extract_json<T: serde::de::DeserializeOwned>(text: &str) -> Option<T> {
    let start = text.find('{')?;
    let end = text.rfind('}')?;
    if end < start {
        return None;
    }
    serde_json::from_str(&text[start..=end]).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Deserialize, Debug, PartialEq)]
    struct Words {
        words: Vec<String>,
    }

    #[test]
    fn extracts_plain_fenced_and_wrapped_json() {
        let expected = Some(Words {
            words: vec!["Candle".into(), "Gelt".into()],
        });
        assert_eq!(extract_json(r#"{"words":["Candle","Gelt"]}"#), expected);
        assert_eq!(
            extract_json("```json\n{\"words\": [\"Candle\", \"Gelt\"]}\n```"),
            expected
        );
        assert_eq!(
            extract_json("Here are some words:\n{\"words\": [\"Candle\", \"Gelt\"]}\nEnjoy!"),
            expected
        );
        assert_eq!(extract_json::<Words>("no json here"), None);
        assert_eq!(extract_json::<Words>("} backwards {"), None);
        assert_eq!(extract_json::<Words>(r#"{"words": [unquoted]}"#), None);
    }

    #[test]
    fn no_key_means_not_configured() {
        assert!(Claude::new(None, "claude-sonnet-5-5").is_none());
        assert!(Claude::new(Some("  "), "claude-sonnet-5-5").is_none());
        assert!(Claude::new(Some("key"), "claude-sonnet-5-5").is_some());
    }

    #[test]
    fn request_body_shape() {
        let body = MessagesRequest {
            model: "claude-sonnet-5-5",
            max_tokens: MAX_TOKENS,
            output_config: OutputConfig { effort: EFFORT },
            system: "sys",
            messages: [Message {
                role: "user",
                content: "hi",
            }],
        };
        let json = serde_json::to_value(&body).unwrap();
        assert_eq!(json["model"], "claude-sonnet-5-5");
        assert_eq!(json["max_tokens"], 4096);
        assert_eq!(json["output_config"]["effort"], "low");
        assert!(json.get("temperature").is_none());
        assert!(json.get("thinking").is_none());
        assert_eq!(json["messages"][0]["role"], "user");
        assert_eq!(json["system"], "sys");
    }
}
