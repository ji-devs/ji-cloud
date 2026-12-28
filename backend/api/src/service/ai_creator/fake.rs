//! A scripted chat model for tests and for local runs without a key (`AI_CREATOR_MOCK=1`).
//! It answers each prompt kind sensibly from the request's `<input>` JSON, never calling the
//! API. Tests can make it fail.

use serde_json::{json, Value};
use std::sync::{
    atomic::{AtomicBool, AtomicUsize, Ordering},
    Mutex,
};

use super::prompts;
use crate::service::claude_tools::{ChatError, ChatModel, ChatRequest, ChatResponse};

/// One-word answers (3–10 letters) the fake writes, in order
const WORDS: [&str; 60] = [
    "menorah",
    "dreidel",
    "latkes",
    "candles",
    "shamash",
    "miracle",
    "temple",
    "gelt",
    "oil",
    "maccabee",
    "sufganiya",
    "olive",
    "lamp",
    "flame",
    "kislev",
    "victory",
    "greeks",
    "jerusalem",
    "eight",
    "night",
    "window",
    "blessing",
    "song",
    "game",
    "spin",
    "letter",
    "nun",
    "gimel",
    "hey",
    "shin",
    "jar",
    "seal",
    "priest",
    "altar",
    "army",
    "hammer",
    "courage",
    "light",
    "darkness",
    "winter",
    "family",
    "gift",
    "story",
    "prayer",
    "torah",
    "shabbat",
    "challah",
    "wine",
    "kiddush",
    "havdalah",
    "spice",
    "braid",
    "table",
    "guest",
    "rest",
    "peace",
    "week",
    "seven",
    "garden",
    "river",
];

/// A fake chat model.
pub struct FakeChat {
    model: String,
    /// Calls so far
    pub calls: AtomicUsize,
    /// Fail every call while > 0, counting down
    pub fail_next: AtomicUsize,
    /// Tasks seen, in order
    pub tasks: Mutex<Vec<String>>,
    /// While set, question batches come back empty (the model has run dry)
    pub dry: AtomicBool,
    /// The next question number to write
    next_word: AtomicUsize,
}

impl FakeChat {
    /// A fake answering as `model`
    #[must_use]
    pub fn new(model: &str) -> Self {
        Self {
            model: model.to_owned(),
            calls: AtomicUsize::new(0),
            fail_next: AtomicUsize::new(0),
            tasks: Mutex::new(Vec::new()),
            dry: AtomicBool::new(false),
            next_word: AtomicUsize::new(0),
        }
    }

    /// The next word: numbered from `start` (the questions the request says already exist),
    /// so separate requests don't repeat answers
    fn word(&self, start: usize) -> (usize, String) {
        let n = start + self.next_word.fetch_add(1, Ordering::SeqCst);
        let word = if n < WORDS.len() {
            WORDS[n].to_owned()
        } else {
            format!("{} {}", WORDS[n % WORDS.len()], n / WORDS.len() + 1)
        };
        (n, word)
    }

    // one scripted answer per task: a long but flat match
    #[allow(clippy::too_many_lines)]
    fn reply(&self, task: &str, input: &Value) -> Value {
        let topic = input["topic"].as_str().unwrap_or("the topic").to_owned();
        match task {
            "chat" => {
                let text = input["message"].as_str().unwrap_or_default().trim();
                let brief = &input["brief"];
                let mut updates = json!({});
                if let Ok(count) = text.parse::<u8>() {
                    updates["question_count"] = json!(count);
                } else if brief["topic"].is_null() && !text.is_empty() {
                    updates["topic"] = json!(text.chars().take(200).collect::<String>());
                }
                let hebrew = text.chars().any(|c| ('\u{0590}'..='\u{05FF}').contains(&c));
                if hebrew {
                    updates["language"] = json!("he");
                }
                json!({
                    "updates": updates,
                    "assistant_text": if hebrew { json!("בשמחה! על מה תהיה הפעילות?") } else { Value::Null },
                    "chips": [],
                })
            }
            "estimate" => json!({ "count": 12 }),
            "questions" => {
                let count = if self.dry.load(Ordering::SeqCst) {
                    0
                } else {
                    input["count"].as_u64().unwrap_or(10) as usize
                };
                let start = input["already"].as_array().map_or(0, Vec::len);
                let has_pdf = input["material"]
                    .as_array()
                    .is_some_and(|m| m.iter().any(|s| s["kind"] == "pdf"));
                let source_name = input["material"]
                    .as_array()
                    .and_then(|m| m.first())
                    .and_then(|s| s["name"].as_str())
                    .map(|name| {
                        name.rsplit_once('.')
                            .map_or(name, |(base, _)| base)
                            .to_owned()
                    });
                let questions: Vec<Value> = (0..count)
                    .map(|_| {
                        let (n, word) = self.word(start);
                        json!({
                            "question": format!("Question {} about {topic}?", n + 1),
                            "answer": capitalise(&word),
                            "source_ref": match (&source_name, has_pdf) {
                                (Some(name), true) => json!(format!("{name} p.{}", n % 3 + 1)),
                                (Some(name), false) => json!(name),
                                _ => Value::Null,
                            },
                        })
                    })
                    .collect();
                json!({ "questions": questions })
            }
            "check" => {
                let questions: Vec<Value> = input["questions"]
                    .as_array()
                    .cloned()
                    .unwrap_or_default()
                    .into_iter()
                    .map(|q| {
                        json!({
                            "id": q["id"],
                            "question": q["question"],
                            "answer": q["answer"],
                            "remove": false,
                        })
                    })
                    .collect();
                json!({ "questions": questions })
            }
            "age_band" => json!({ "age_band": "7-9" }),
            "theme" => {
                let lower = topic.to_lowercase();
                let theme = if lower.contains("hanukkah") || lower.contains("chanukah") {
                    "illuminating-hanukkah"
                } else if lower.contains("purim") {
                    "purim"
                } else if lower.contains("shabbat") {
                    "shabbat-shalom"
                } else {
                    "jigzi"
                };
                json!({
                    "theme": theme,
                    "description": format!("A review of {topic}. Students answer the same questions in several games."),
                })
            }
            "regenerate" => {
                let start = input["others"].as_array().map_or(0, Vec::len)
                    + input["replace"].as_array().map_or(0, Vec::len);
                let questions: Vec<Value> = input["replace"]
                    .as_array()
                    .cloned()
                    .unwrap_or_default()
                    .into_iter()
                    .map(|q| {
                        let (n, word) = self.word(start);
                        json!({
                            "id": q["id"],
                            "question": format!("New question {} about {topic}?", n + 1),
                            "answer": capitalise(&word),
                            "source_ref": Value::Null,
                        })
                    })
                    .collect();
                json!({ "questions": questions })
            }
            "shorten" => {
                let questions: Vec<Value> = input["questions"]
                    .as_array()
                    .cloned()
                    .unwrap_or_default()
                    .into_iter()
                    .filter_map(|q| {
                        let first = q["answer"]
                            .as_str()?
                            .split_whitespace()
                            .max_by_key(|w| w.len())?
                            .chars()
                            .filter(|c| c.is_alphabetic())
                            .collect::<String>();
                        Some(json!({ "id": q["id"], "question": q["question"], "answer": first }))
                    })
                    .collect();
                json!({ "questions": questions })
            }
            _ => json!({}),
        }
    }
}

fn capitalise(word: &str) -> String {
    let mut chars = word.chars();
    chars.next().map_or_else(String::new, |first| {
        first.to_uppercase().collect::<String>() + chars.as_str()
    })
}

impl ChatModel for FakeChat {
    fn model(&self) -> &str {
        &self.model
    }

    // implements an async trait; the fake has nothing to await
    #[allow(clippy::unused_async_trait_impl)]
    async fn send(&self, request: &ChatRequest) -> Result<ChatResponse, ChatError> {
        self.calls.fetch_add(1, Ordering::SeqCst);
        let task = prompts::task_of(&request.system).to_owned();
        self.tasks
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .push(task.clone());
        let failing = self.fail_next.load(Ordering::SeqCst);
        if failing > 0 {
            self.fail_next.store(failing - 1, Ordering::SeqCst);
            return Err(ChatError::Upstream("scripted failure".into()));
        }
        // The input is in the last user message's last text block
        let text = request
            .messages
            .last()
            .and_then(|m| m["content"].as_array())
            .and_then(|blocks| blocks.iter().rev().find(|b| b["type"] == "text"))
            .and_then(|b| b["text"].as_str())
            .unwrap_or_default();
        let input = prompts::input_of(text).unwrap_or(Value::Null);
        let reply = self.reply(&task, &input);
        Ok(ChatResponse {
            content: json!([{ "type": "text", "text": reply.to_string() }]),
            stop_reason: "end_turn".into(),
            input_tokens: 100,
            output_tokens: 50,
        })
    }
}
