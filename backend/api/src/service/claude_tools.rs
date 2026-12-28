//! The Claude Messages API with tools and images, used by the "Edit a copy with AI" image
//! assistant. Raw HTTP like [`super::claude`], with its own client (a longer timeout).
//!
//! Requests follow the rules for current models: `max_tokens` 16000, `output_config.effort`
//! medium, no `temperature`, no `thinking` parameter (thinking is on by default and billed as
//! output), and `tool_choice` `auto` only. The caller keeps each assistant `content` array as raw
//! JSON and sends it back unchanged inside the tool loop, thinking blocks included.
//!
//! The call sits behind [`ChatModel`] so the loop is tested with a fake; tests never call the
//! real API.

use ji_core::settings::RuntimeSettings;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{sync::LazyLock, time::Duration};

use super::claude::{extract_json, ANTHROPIC_VERSION, MESSAGES_URL};

/// Most tokens in one answer, thinking included
pub const MAX_TOKENS: u32 = 16_000;
/// Thinking effort
pub const EFFORT: &str = "medium";
/// How long one request may take
pub const TIMEOUT: Duration = Duration::from_secs(90);

/// One HTTP client for every call, so connections are reused.
static CLIENT: LazyLock<Option<reqwest::Client>> =
    LazyLock::new(|| reqwest::Client::builder().timeout(TIMEOUT).build().ok());

/// Prices in micro-dollars per token, (input, output), from
/// <https://platform.claude.com/docs/en/about-claude/pricing>. An unknown model costs 0 (with a
/// warning).
pub const PRICES: &[(&str, i64, i64)] = &[
    ("claude-fable-5-2", 8, 40),
    ("claude-fable-5-1", 10, 50),
    ("claude-fable-5", 10, 50),
    ("claude-opus-5-5", 4, 20),
    ("claude-opus-5", 5, 25),
    ("claude-opus-4-8", 5, 25),
    ("claude-opus-4-7", 5, 25),
    ("claude-opus-4-6", 5, 25),
    ("claude-sonnet-5-5", 2, 10),
    ("claude-sonnet-5", 2, 10),
    ("claude-sonnet-4-6", 3, 15),
    ("claude-haiku-5-5", 0, 0), // $0.10 / $0.50 per million: below 1 µ$/token, see `cost_micro_usd`
    ("claude-haiku-4-5", 1, 5),
];

/// The cost of `input` and `output` tokens on `model`, in micro-dollars.
#[must_use]
pub fn cost_micro_usd(model: &str, input: u64, output: u64) -> i64 {
    let model = model.trim();
    // prices under one micro-dollar a token, in micro-dollars per million tokens
    if model == "claude-haiku-5-5" {
        return ((input as i64) * 100_000 + (output as i64) * 500_000) / 1_000_000;
    }
    if let Some((_, input_price, output_price)) = PRICES.iter().find(|(name, ..)| *name == model) {
        (input as i64) * input_price + (output as i64) * output_price
    } else {
        log::warn!("no price for Claude model {model}: its cost is recorded as 0");
        0
    }
}

/// One request: a system prompt, the conversation so far and the tools.
#[derive(Clone, Debug)]
pub struct ChatRequest {
    /// The system prompt
    pub system: String,
    /// The messages, as raw JSON (assistant content arrays sent back unchanged)
    pub messages: Vec<Value>,
    /// The tool definitions
    pub tools: Vec<Value>,
}

/// One answer.
#[derive(Clone, Debug)]
pub struct ChatResponse {
    /// The assistant's content array, raw, to send back unchanged
    pub content: Value,
    /// Why it stopped: `end_turn`, `tool_use`, `refusal`, `max_tokens`, `pause_turn`, …
    pub stop_reason: String,
    /// Input tokens billed
    pub input_tokens: u64,
    /// Output tokens billed (thinking included)
    pub output_tokens: u64,
}

impl ChatResponse {
    /// The `tool_use` blocks, in order
    #[must_use]
    pub fn tool_uses(&self) -> Vec<ToolUse> {
        self.content
            .as_array()
            .into_iter()
            .flatten()
            .filter(|block| block["type"] == "tool_use")
            .filter_map(|block| {
                Some(ToolUse {
                    id: block["id"].as_str()?.to_owned(),
                    name: block["name"].as_str()?.to_owned(),
                    input: block["input"].clone(),
                })
            })
            .collect()
    }

    /// The text blocks, joined
    #[must_use]
    pub fn text(&self) -> String {
        self.content
            .as_array()
            .into_iter()
            .flatten()
            .filter(|block| block["type"] == "text")
            .filter_map(|block| block["text"].as_str())
            .collect::<Vec<_>>()
            .join("")
            .trim()
            .to_owned()
    }
}

/// One `tool_use` block.
#[derive(Clone, Debug, PartialEq)]
pub struct ToolUse {
    /// Its id, to answer with a `tool_result`
    pub id: String,
    /// The tool's name
    pub name: String,
    /// Its input
    pub input: Value,
}

/// A `tool_result` block answering `tool_use_id`.
#[must_use]
pub fn tool_result(tool_use_id: &str, text: &str, is_error: bool) -> Value {
    let mut block = json!({
        "type": "tool_result",
        "tool_use_id": tool_use_id,
        "content": text,
    });
    if is_error {
        block["is_error"] = Value::Bool(true);
    }
    block
}

/// Why a request failed.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ChatError {
    /// The API answered with a non-2xx status (logged), or an answer we couldn't read
    Upstream(String),
    /// The request took longer than [`TIMEOUT`]
    Timeout,
}

impl ChatError {
    /// Plain words for the admin
    #[must_use]
    pub fn describe(&self) -> String {
        match self {
            Self::Upstream(message) => format!("The assistant service failed ({message})"),
            Self::Timeout => "The assistant took too long to answer".to_owned(),
        }
    }
}

/// A chat model with tools.
#[allow(async_fn_in_trait)]
pub trait ChatModel {
    /// The model's name, for pricing
    fn model(&self) -> &str;

    /// Send one request.
    async fn send(&self, request: &ChatRequest) -> Result<ChatResponse, ChatError>;
}

/// Why [`ask_json`] has no answer
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AskError {
    /// The API failed or timed out
    Upstream,
    /// Two replies that couldn't be used (no JSON in the asked shape, refusal, cut off)
    Invalid,
}

/// One question that is answered with a JSON object of type `T`. A reply that can't be used is
/// asked for once more. Adds what the calls cost to `cost`; `name` is for the log.
pub async fn ask_json<M: ChatModel, T: serde::de::DeserializeOwned>(
    model: &M,
    name: &str,
    system: String,
    content: Vec<Value>,
    cost: &mut i64,
) -> Result<T, AskError> {
    let mut request = ChatRequest {
        system,
        messages: vec![json!({ "role": "user", "content": &content })],
        tools: Vec::new(),
    };
    for attempt in 0..2 {
        let response = model.send(&request).await.map_err(|err| {
            log::warn!("{name}: the model call failed: {err:?}");
            AskError::Upstream
        })?;
        *cost += cost_micro_usd(model.model(), response.input_tokens, response.output_tokens);
        let usable = !matches!(response.stop_reason.as_str(), "refusal" | "max_tokens");
        let parsed = usable
            .then(|| extract_json::<T>(&response.text()))
            .flatten();
        if let Some(parsed) = parsed {
            return Ok(parsed);
        }
        log::warn!(
            "{name}: unusable reply (stop_reason {}), attempt {attempt}",
            response.stop_reason
        );
        if attempt == 0 {
            let mut content = content.clone();
            content.push(json!({
                "type": "text",
                "text": "Your last reply was not valid JSON in the requested shape. Reply again with only the JSON object.",
            }));
            request.messages = vec![json!({ "role": "user", "content": content })];
        }
    }
    Err(AskError::Invalid)
}

/// The Claude API client for tool use.
pub struct ClaudeTools {
    client: reqwest::Client,
    api_key: String,
    model: String,
}

impl ClaudeTools {
    /// A client, or `None` when no API key is configured (the routes then return 501).
    #[must_use]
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
    #[must_use]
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
    messages: &'a [Value],
    /// Left out when there are no tools (AI Creator calls)
    #[serde(skip_serializing_if = "Option::is_none")]
    tools: Option<&'a [Value]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    tool_choice: Option<Value>,
}

#[derive(Serialize)]
struct OutputConfig {
    effort: &'static str,
}

#[derive(Deserialize)]
struct MessagesResponse {
    #[serde(default)]
    content: Value,
    #[serde(default)]
    stop_reason: Option<String>,
    #[serde(default)]
    usage: Usage,
}

#[derive(Deserialize, Default)]
#[allow(clippy::struct_field_names)]
struct Usage {
    #[serde(default)]
    input_tokens: u64,
    #[serde(default)]
    output_tokens: u64,
    #[serde(default)]
    cache_creation_input_tokens: u64,
    #[serde(default)]
    cache_read_input_tokens: u64,
}

fn request_body<'a>(model: &'a str, request: &'a ChatRequest) -> MessagesRequest<'a> {
    MessagesRequest {
        model,
        max_tokens: MAX_TOKENS,
        output_config: OutputConfig { effort: EFFORT },
        system: &request.system,
        messages: &request.messages,
        tools: (!request.tools.is_empty()).then_some(&request.tools[..]),
        tool_choice: (!request.tools.is_empty()).then(|| json!({ "type": "auto" })),
    }
}

impl ChatModel for ClaudeTools {
    fn model(&self) -> &str {
        &self.model
    }

    async fn send(&self, request: &ChatRequest) -> Result<ChatResponse, ChatError> {
        let response = self
            .client
            .post(MESSAGES_URL)
            .header("x-api-key", &self.api_key)
            .header("anthropic-version", ANTHROPIC_VERSION)
            .json(&request_body(&self.model, request))
            .send()
            .await
            .map_err(map_reqwest_error)?;
        let status = response.status();
        if !status.is_success() {
            // the error body says why; it never contains the key, but can quote the request,
            // so only its error type is logged
            let detail: Value = response.json().await.unwrap_or_default();
            log::warn!(
                "Claude API returned {status} ({})",
                detail["error"]["type"].as_str().unwrap_or("unknown")
            );
            return Err(ChatError::Upstream(format!("status {}", status.as_u16())));
        }
        let response: MessagesResponse = response.json().await.map_err(map_reqwest_error)?;
        Ok(ChatResponse {
            content: response.content,
            stop_reason: response.stop_reason.unwrap_or_default(),
            input_tokens: response.usage.input_tokens
                + response.usage.cache_creation_input_tokens
                + response.usage.cache_read_input_tokens,
            output_tokens: response.usage.output_tokens,
        })
    }
}

/// reqwest errors carry the URL but never the headers, so the key can't leak through them.
fn map_reqwest_error(err: reqwest::Error) -> ChatError {
    if err.is_timeout() {
        ChatError::Timeout
    } else {
        ChatError::Upstream(err.without_url().to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn request_body_shape() {
        let request = ChatRequest {
            system: "sys".into(),
            messages: vec![json!({"role": "user", "content": "hi"})],
            tools: vec![json!({"name": "t", "input_schema": {"type": "object"}})],
        };
        let json = serde_json::to_value(request_body("claude-sonnet-5-5", &request)).unwrap();
        assert_eq!(json["max_tokens"], 16000);
        assert_eq!(json["output_config"]["effort"], "medium");
        assert_eq!(json["tool_choice"]["type"], "auto");
        assert!(json.get("temperature").is_none());
        assert!(json.get("thinking").is_none());
        assert_eq!(json["tools"][0]["name"], "t");
    }

    #[test]
    fn request_body_without_tools() {
        let request = ChatRequest {
            system: "sys".into(),
            messages: vec![json!({"role": "user", "content": "hi"})],
            tools: vec![],
        };
        let json = serde_json::to_value(request_body("claude-haiku-5-5", &request)).unwrap();
        assert!(json.get("tools").is_none());
        assert!(json.get("tool_choice").is_none());
        assert_eq!(json["max_tokens"], 16000);
    }

    #[test]
    fn reads_tool_uses_and_text() {
        let response = ChatResponse {
            content: json!([
                {"type": "thinking", "thinking": "", "signature": "abc"},
                {"type": "text", "text": "On it. "},
                {"type": "tool_use", "id": "toolu_1", "name": "inpaint", "input": {"prompt": "x"}},
                {"type": "tool_use", "id": "toolu_2", "name": "erase_region", "input": {}},
            ]),
            stop_reason: "tool_use".into(),
            input_tokens: 0,
            output_tokens: 0,
        };
        let uses = response.tool_uses();
        assert_eq!(uses.len(), 2);
        assert_eq!(uses[1].id, "toolu_2");
        assert_eq!(response.text(), "On it.");
        let result = tool_result("toolu_1", "call limit reached", true);
        assert_eq!(result["is_error"], true);
        assert!(tool_result("toolu_1", "ok", false)
            .get("is_error")
            .is_none());
    }

    #[test]
    fn prices() {
        assert_eq!(cost_micro_usd("claude-sonnet-5-5", 1000, 100), 3_000);
        assert_eq!(cost_micro_usd("claude-opus-5-5", 1, 1), 24);
        assert_eq!(
            cost_micro_usd("claude-haiku-5-5", 1_000_000, 1_000_000),
            600_000
        );
        assert_eq!(cost_micro_usd("made-up", 1000, 1000), 0);
    }

    #[test]
    fn no_key_means_not_configured() {
        assert!(ClaudeTools::new(None, "claude-sonnet-5-5").is_none());
        assert!(ClaudeTools::new(Some(""), "claude-sonnet-5-5").is_none());
        assert!(ClaudeTools::new(Some("k"), "claude-sonnet-5-5").is_some());
    }
}
