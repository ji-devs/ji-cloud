//! Extraction of the user-written text of an activity, for search indexing.
//!
//! Only text the author wrote and players see as content is extracted: text stickers, card
//! text, trace labels, question text, and puzzle words and clues. Instructions and feedback
//! ([`ModuleAssist`]), ids, URLs, file names, colors, fonts, audio and themes are skipped.
//!
//! [`ModuleAssist`]: crate::domain::module::body::ModuleAssist

use super::{
    _groups::{
        cards::{BaseContent as CardsBaseContent, CardContent},
        design::{BaseContent as DesignBaseContent, Sticker, Trace, DEFAULT_TEXT_VALUE},
    },
    find_answer::DEFAULT_QUESTION_FIELD_TEXT,
    word_puzzles, Body,
};
use crate::domain::search::hebrew::strip_niqqud;
use serde_json::Value;
use std::collections::HashSet;

/// Editor placeholder texts that get saved with content but aren't written by the author.
const PLACEHOLDER_TEXTS: [&str; 2] = [DEFAULT_TEXT_VALUE, DEFAULT_QUESTION_FIELD_TEXT];

/// Slate rich-text JSON -> plain text. None if the JSON doesn't parse.
///
/// The text leaves of each top-level element of `content` are concatenated (nested `children`
/// are walked in order), and the elements (paragraphs) are joined with a single space. Elements
/// that contain no text (or only whitespace) are skipped. Returns None if `value` isn't JSON or
/// has no `content` array.
pub fn extract_rich_text(value: &str) -> Option<String> {
    let json: Value = serde_json::from_str(value).ok()?;
    let content = json.get("content")?.as_array()?;

    let paragraphs: Vec<String> = content
        .iter()
        .map(|element| {
            let mut text = String::new();
            collect_text_leaves(element, &mut text);
            text
        })
        .filter(|text| !text.trim().is_empty())
        .collect();

    Some(paragraphs.join(" "))
}

/// Append the `text` of `node` and of all its nested `children`, in order, to `out`.
fn collect_text_leaves(node: &Value, out: &mut String) {
    if let Some(text) = node.get("text").and_then(Value::as_str) {
        out.push_str(text);
    }
    if let Some(children) = node.get("children").and_then(Value::as_array) {
        for child in children {
            collect_text_leaves(child, out);
        }
    }
}

/// Trim and collapse every whitespace run to a single space.
fn collapse_whitespace(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Form used to compare text with the placeholders: niqqud stripped, whitespace collapsed.
fn placeholder_key(text: &str) -> String {
    collapse_whitespace(&strip_niqqud(text))
}

/// True if `text` is editor placeholder text: the default text of a new text sticker
/// ([`DEFAULT_TEXT_VALUE`]) or of the Answer This question field
/// ([`DEFAULT_QUESTION_FIELD_TEXT`]).
///
/// Whitespace is trimmed and collapsed and niqqud is ignored on both sides, but otherwise the
/// whole text must match exactly: "Shalom everyone" is not a placeholder.
pub fn is_placeholder_text(text: &str) -> bool {
    let key = placeholder_key(text);
    !key.is_empty()
        && PLACEHOLDER_TEXTS
            .iter()
            .any(|placeholder| placeholder_key(placeholder) == key)
}

/// Clean one activity's raw strings: trim, collapse all whitespace runs to one space, drop empty
/// strings, drop placeholder text, remove duplicates within this list keeping the first
/// occurrence. Keeps order.
pub fn clean_activity_texts<I: IntoIterator<Item = String>>(raw: I) -> Vec<String> {
    let mut seen = HashSet::new();
    raw.into_iter()
        .map(|text| collapse_whitespace(&text))
        .filter(|text| !text.is_empty() && !is_placeholder_text(text))
        .filter(|text| seen.insert(text.clone()))
        .collect()
}

/// Text of a design sticker: text stickers only (sprites and embeds have no user text).
fn sticker_text(sticker: &Sticker) -> Option<String> {
    match sticker {
        Sticker::Text(text) => extract_rich_text(&text.value),
        Sticker::Sprite(_) | Sticker::Embed(_) => None,
    }
}

/// Text of the stickers of design base content, in order.
fn design_base_texts(base: &DesignBaseContent, out: &mut Vec<String>) {
    out.extend(base.stickers.iter().filter_map(sticker_text));
}

/// Text of the cards of card base content: both cards of each pair, in order.
fn cards_base_texts(base: &CardsBaseContent, out: &mut Vec<String>) {
    for pair in &base.pairs {
        for card in [&pair.0, &pair.1] {
            match &card.card_content {
                CardContent::Text(text) => out.push(text.clone()),
                CardContent::Image(_) => {}
            }
        }
    }
}

/// Text labels of traces, in order.
fn trace_texts<'a>(traces: impl IntoIterator<Item = &'a Trace>, out: &mut Vec<String>) {
    out.extend(traces.into_iter().filter_map(|trace| trace.text.clone()));
}

impl Body {
    /// The user-written text of this activity, cleaned with [`clean_activity_texts`]. Legacy
    /// bodies return nothing.
    ///
    /// Instructions and feedback are not included.
    pub fn searchable_text(&self) -> Vec<String> {
        let mut raw = Vec::new();

        match self {
            Self::Cover(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                }
            }
            Self::ResourceCover(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                }
            }
            Self::Poster(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                }
            }
            Self::Video(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                }
            }
            Self::Embed(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                }
            }
            Self::TappingBoard(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                    trace_texts(&content.traces, &mut raw);
                }
            }
            Self::FindAnswer(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                    for question in &content.questions {
                        raw.push(question.title.clone());
                        raw.push(question.question_text.clone());
                        trace_texts(&question.traces, &mut raw);
                    }
                }
            }
            Self::DragDrop(data) => {
                if let Some(content) = &data.content {
                    raw.extend(
                        content
                            .items
                            .iter()
                            .filter_map(|item| sticker_text(&item.sticker)),
                    );
                    trace_texts(
                        content.target_areas.iter().map(|area| &area.trace),
                        &mut raw,
                    );
                }
            }
            Self::MemoryGame(data) => {
                if let Some(content) = &data.content {
                    cards_base_texts(&content.base, &mut raw);
                }
            }
            Self::Matching(data) => {
                if let Some(content) = &data.content {
                    cards_base_texts(&content.base, &mut raw);
                }
            }
            Self::Flashcards(data) => {
                if let Some(content) = &data.content {
                    cards_base_texts(&content.base, &mut raw);
                }
            }
            Self::CardQuiz(data) => {
                if let Some(content) = &data.content {
                    cards_base_texts(&content.base, &mut raw);
                }
            }
            Self::Tracing(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                }
            }
            Self::AlefBetWheel(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                    for word in &content.words {
                        raw.push(word.text.clone());
                        raw.push(word.meaning.clone());
                    }
                }
            }
            Self::ShoreshWheel(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                    raw.extend(content.roots.iter().cloned());
                }
            }
            Self::DigSite(data) => {
                if let Some(content) = &data.content {
                    let period = &content.period;
                    raw.extend(content.instructions.text.clone());
                    raw.extend([period.name.clone(), period.location.clone()]);
                    for artifact in &content.artifacts {
                        raw.push(artifact.name.clone());
                        raw.push(artifact.info.clone());
                    }
                }
            }
            Self::SayIt(data) => {
                if let Some(content) = &data.content {
                    raw.extend(content.instructions.text.clone());
                    for item in &content.items {
                        raw.push(item.text.clone());
                        raw.push(item.transliteration.clone());
                    }
                }
            }
            Self::WordPuzzles(data) => {
                if let Some(content) = &data.content {
                    design_base_texts(&content.base, &mut raw);
                    let crossword = content.mode == word_puzzles::Mode::Crossword;
                    for word in &content.words {
                        raw.push(word.text.clone());
                        // clues are only seen in a crossword
                        if crossword {
                            raw.push(word.clue.text.clone());
                        }
                    }
                }
            }
            Self::HtmlPackage(data) => {
                if let Some(content) = &data.content {
                    raw.extend(content.instructions.text.clone());
                }
            }
            Self::Legacy(_) => {}
        }

        clean_activity_texts(raw)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        domain::{
            image::{ImageFileKind, ImageId},
            module::body::{
                _groups::{
                    cards::{Card, CardPair},
                    design::{
                        Embed, EmbedHost, Sprite, Text, TraceKind, TraceShape, YoutubeEmbed,
                        YoutubeUrl,
                    },
                },
                card_quiz, cover, drag_drop, embed, find_answer, flashcards, legacy, matching,
                memory, poster, resource_cover, tapping_board, video, BodyExt, Image, ModuleAssist,
                ThemeId, Transform,
            },
        },
        media::MediaLibrary,
    };

    const INSTRUCTIONS: &str = "SECRET INSTRUCTIONS";
    const FEEDBACK: &str = "SECRET FEEDBACK";

    fn assist(text: &str) -> ModuleAssist {
        ModuleAssist::new(Some(text.to_string()), None)
    }

    fn image() -> Image {
        Image {
            id: ImageId(uuid::Uuid::nil()),
            lib: MediaLibrary::Global,
            kind: ImageFileKind::Png,
        }
    }

    fn text_sticker(text: &str) -> Sticker {
        Sticker::Text(Text::from_str(text))
    }

    fn sprite_sticker() -> Sticker {
        Sticker::Sprite(Sprite {
            image: image(),
            transform: Transform::identity(),
            effects: Vec::new(),
            flip_horizontal: false,
            flip_vertical: false,
            hover_animation: None,
            hidden: None,
            link: None,
            audio: None,
        })
    }

    fn embed_sticker() -> Sticker {
        Sticker::Embed(Embed {
            host: EmbedHost::Youtube(YoutubeEmbed::new(YoutubeUrl(
                "https://www.youtube.com/watch?v=abcdef".to_string(),
            ))),
            transform: Transform::identity(),
        })
    }

    fn trace(text: Option<&str>) -> Trace {
        Trace {
            transform: Transform::identity(),
            shape: TraceShape::Rect(0.5, 0.5),
            kind: TraceKind::Regular,
            audio: None,
            text: text.map(str::to_string),
        }
    }

    /// Design base content with text, sprite and embed stickers, plus instructions/feedback.
    fn design_base() -> DesignBaseContent {
        DesignBaseContent {
            instructions: assist(INSTRUCTIONS),
            feedback: assist(FEEDBACK),
            stickers: vec![
                text_sticker("Welcome to class"),
                sprite_sticker(),
                embed_sticker(),
                Sticker::Text(Text::default()),
                text_sticker("ברוכים הבאים"),
            ],
            ..Default::default()
        }
    }

    fn design_expected() -> Vec<String> {
        vec!["Welcome to class".to_string(), "ברוכים הבאים".to_string()]
    }

    fn text_card(text: &str) -> Card {
        Card {
            audio: None,
            card_content: CardContent::Text(text.to_string()),
        }
    }

    fn image_card(image: Option<Image>) -> Card {
        Card {
            audio: None,
            card_content: CardContent::Image(image),
        }
    }

    fn cards_base() -> CardsBaseContent {
        CardsBaseContent {
            instructions: assist(INSTRUCTIONS),
            feedback: assist(FEEDBACK),
            pairs: vec![
                CardPair(text_card("dog"), text_card("כלב")),
                CardPair(text_card("cat"), image_card(Some(image()))),
                CardPair(image_card(None), text_card("  bird  ")),
                CardPair(text_card(""), text_card("dog")),
            ],
            ..Default::default()
        }
    }

    fn cards_expected() -> Vec<String> {
        ["dog", "כלב", "cat", "bird"]
            .into_iter()
            .map(String::from)
            .collect()
    }

    fn assert_no_assist(texts: &[String]) {
        for text in texts {
            assert!(!text.contains(INSTRUCTIONS), "instructions leaked: {text}");
            assert!(!text.contains(FEEDBACK), "feedback leaked: {text}");
        }
    }

    fn check(body: Body, expected: Vec<String>) {
        let texts = body.searchable_text();
        assert_no_assist(&texts);
        assert_eq!(texts, expected);
    }

    #[test]
    fn cover_text() {
        let body = Body::Cover(cover::ModuleData {
            content: Some(cover::Content {
                base: design_base(),
                ..Default::default()
            }),
        });
        check(body, design_expected());
    }

    #[test]
    fn resource_cover_text() {
        let body = Body::ResourceCover(resource_cover::ModuleData {
            content: Some(resource_cover::Content {
                base: design_base(),
                ..Default::default()
            }),
        });
        check(body, design_expected());
    }

    #[test]
    fn poster_text() {
        let body = Body::Poster(poster::ModuleData {
            content: Some(poster::Content {
                base: design_base(),
                ..Default::default()
            }),
        });
        check(body, design_expected());
    }

    #[test]
    fn video_text() {
        let body = Body::Video(video::ModuleData {
            content: Some(video::Content {
                base: design_base(),
                ..Default::default()
            }),
        });
        check(body, design_expected());
    }

    #[test]
    fn embed_text() {
        let body = Body::Embed(embed::ModuleData {
            content: Some(embed::Content {
                base: design_base(),
                ..Default::default()
            }),
        });
        check(body, design_expected());
    }

    #[test]
    fn tapping_board_text() {
        let body = Body::TappingBoard(tapping_board::ModuleData {
            content: Some(tapping_board::Content {
                base: design_base(),
                traces: vec![trace(Some("the tree")), trace(None), trace(Some("העץ"))],
                ..Default::default()
            }),
        });
        let mut expected = design_expected();
        expected.extend(["the tree".to_string(), "העץ".to_string()]);
        check(body, expected);
    }

    #[test]
    fn find_answer_text() {
        let mut data =
            find_answer::ModuleData::new_with_mode_and_theme(Default::default(), ThemeId::Blank);
        let content = data.content.as_mut().unwrap();
        content.base.instructions = assist(INSTRUCTIONS);
        content.base.feedback = assist(FEEDBACK);
        content.base.stickers.push(text_sticker("Find the animals"));
        content.questions = vec![
            find_answer::Question {
                title: "Question 1".to_string(),
                question_text: "Where is the lion?".to_string(),
                traces: vec![trace(Some("lion")), trace(None)],
                ..Default::default()
            },
            find_answer::Question {
                title: "Question 2".to_string(),
                question_text: "איפה הנמר?".to_string(),
                traces: vec![trace(Some("נמר"))],
                ..Default::default()
            },
        ];

        // the default sticker and question field placeholder are stripped
        let texts = Body::FindAnswer(data).searchable_text();
        assert_no_assist(&texts);
        assert_eq!(
            texts,
            vec![
                "Find the animals",
                "Question 1",
                "Where is the lion?",
                "lion",
                "Question 2",
                "איפה הנמר?",
                "נמר",
            ]
        );
    }

    #[test]
    fn word_puzzles_text() {
        use crate::domain::module::body::word_puzzles::{Mode, ModuleData, Origin, WordItem};
        let mut data = ModuleData::new_with_mode_and_theme(Mode::WordSearch, ThemeId::Blank);
        let content = data.content.as_mut().unwrap();
        content.base.instructions = assist(INSTRUCTIONS);
        content.topic.text = "Hanukkah".to_string();
        let mut candle = WordItem::new(uuid::Uuid::from_u128(1), "Candle", Origin::Teacher);
        candle.clue.text = "It lights the menorah".to_string();
        content.words = vec![
            candle,
            WordItem::new(uuid::Uuid::from_u128(2), "סביבון", Origin::Suggested),
        ];

        // word search: words only
        let texts = Body::WordPuzzles(data.clone()).searchable_text();
        assert_no_assist(&texts);
        assert_eq!(texts, vec!["Candle", "סביבון"]);

        // crossword: words and their clues
        data.content.as_mut().unwrap().mode = Mode::Crossword;
        let texts = Body::WordPuzzles(data).searchable_text();
        assert_eq!(texts, vec!["Candle", "It lights the menorah", "סביבון"]);
    }

    #[test]
    fn new_find_answer_has_no_text() {
        let data =
            find_answer::ModuleData::new_with_mode_and_theme(Default::default(), ThemeId::Blank);
        assert!(Body::FindAnswer(data).searchable_text().is_empty());
    }

    #[test]
    fn drag_drop_text() {
        let item = |sticker| drag_drop::Item {
            sticker,
            kind: drag_drop::ItemKind::Static,
        };
        let body = Body::DragDrop(drag_drop::ModuleData {
            content: Some(drag_drop::Content {
                instructions: assist(INSTRUCTIONS),
                feedback: assist(FEEDBACK),
                items: vec![
                    item(Sticker::Text(Text::default())),
                    item(text_sticker("apple")),
                    item(sprite_sticker()),
                    drag_drop::Item {
                        sticker: text_sticker("תפוח"),
                        kind: drag_drop::ItemKind::Interactive(Default::default()),
                    },
                ],
                target_areas: vec![
                    drag_drop::TargetArea {
                        trace: trace(Some("fruit bowl")),
                    },
                    drag_drop::TargetArea { trace: trace(None) },
                ],
                ..Default::default()
            }),
        });
        check(
            body,
            vec![
                "apple".to_string(),
                "תפוח".to_string(),
                "fruit bowl".to_string(),
            ],
        );
    }

    #[test]
    fn new_drag_drop_has_no_text() {
        let data =
            drag_drop::ModuleData::new_with_mode_and_theme(Default::default(), ThemeId::Blank);
        assert!(Body::DragDrop(data).searchable_text().is_empty());
    }

    #[test]
    fn memory_text() {
        let body = Body::MemoryGame(memory::ModuleData {
            content: Some(memory::Content {
                base: cards_base(),
                ..Default::default()
            }),
        });
        check(body, cards_expected());
    }

    #[test]
    fn matching_text() {
        let body = Body::Matching(matching::ModuleData {
            content: Some(matching::Content {
                base: cards_base(),
                ..Default::default()
            }),
        });
        check(body, cards_expected());
    }

    #[test]
    fn flashcards_text() {
        let body = Body::Flashcards(flashcards::ModuleData {
            content: Some(flashcards::Content {
                base: cards_base(),
                ..Default::default()
            }),
        });
        check(body, cards_expected());
    }

    #[test]
    fn card_quiz_text() {
        let body = Body::CardQuiz(card_quiz::ModuleData {
            content: Some(card_quiz::Content {
                base: cards_base(),
                ..Default::default()
            }),
        });
        check(body, cards_expected());
    }

    #[test]
    fn legacy_has_no_text() {
        let body = Body::Legacy(legacy::ModuleData {
            game_id: "some-game".to_string(),
            slide_id: "some-slide".to_string(),
        });
        assert!(body.searchable_text().is_empty());
    }

    #[test]
    fn missing_content_has_no_text() {
        for kind in [
            crate::domain::module::ModuleKind::Cover,
            crate::domain::module::ModuleKind::ResourceCover,
            crate::domain::module::ModuleKind::Memory,
            crate::domain::module::ModuleKind::CardQuiz,
            crate::domain::module::ModuleKind::Flashcards,
            crate::domain::module::ModuleKind::Matching,
            crate::domain::module::ModuleKind::Poster,
            crate::domain::module::ModuleKind::Video,
            crate::domain::module::ModuleKind::Embed,
            crate::domain::module::ModuleKind::TappingBoard,
            crate::domain::module::ModuleKind::DragDrop,
            crate::domain::module::ModuleKind::FindAnswer,
            crate::domain::module::ModuleKind::Tracing,
            crate::domain::module::ModuleKind::WordPuzzles,
            crate::domain::module::ModuleKind::HtmlPackage,
            crate::domain::module::ModuleKind::AlefBetWheel,
            crate::domain::module::ModuleKind::ShoreshWheel,
            crate::domain::module::ModuleKind::DigSite,
            crate::domain::module::ModuleKind::SayIt,
            crate::domain::module::ModuleKind::Legacy,
        ] {
            let mut body = Body::new(kind);
            // Body::new gives `content: None` for most kinds; clear it for the rest
            if let Body::ResourceCover(data) = &mut body {
                data.content = None;
            }
            assert!(body.searchable_text().is_empty(), "{kind:?}");
        }
    }

    #[test]
    fn deserialized_body_text() {
        let body: Body = serde_json::from_value(serde_json::json!({
            "memoryGame": {
                "content": {
                    "base": {
                        "editor_state": { "step": "One", "steps_completed": [] },
                        "instructions": { "text": INSTRUCTIONS, "audio": null },
                        "mode": "Duplicate",
                        "pairs": [
                            [{ "Text": "old format" }, { "Text": "old format" }],
                            [
                                { "audio": null, "card_content": { "Text": "new format" } },
                                { "audio": null, "card_content": { "Image": null } }
                            ]
                        ],
                        "theme": "Blank",
                        "background": null
                    },
                    "player_settings": { "time_limit": null, "pairs_to_display": null }
                }
            }
        }))
        .unwrap();
        check(
            body,
            vec!["old format".to_string(), "new format".to_string()],
        );
    }

    #[test]
    fn rich_text_paragraphs() {
        let value = r#"{"version":"0.1.0","content":[
            {"children":[{"text":"Hello ","element":"H1"},{"text":"world","bold":true}]},
            {"children":[{"text":"Second line"}]},
            {"children":[{"text":""}]},
            {"children":[{"text":"Third"}]}
        ]}"#;
        assert_eq!(
            extract_rich_text(value).as_deref(),
            Some("Hello world Second line Third")
        );
    }

    #[test]
    fn rich_text_from_text_sticker() {
        let text = Text::from_str("שָׁלוֹם world");
        assert_eq!(
            extract_rich_text(&text.value).as_deref(),
            Some("שָׁלוֹם world")
        );
    }

    #[test]
    fn rich_text_empty() {
        assert_eq!(
            extract_rich_text(r#"{"version":"0.1.0","content":[{"children":[{"text":""}]}]}"#)
                .as_deref(),
            Some("")
        );
        assert_eq!(
            extract_rich_text(r#"{"version":"0.1.0","content":[]}"#).as_deref(),
            Some("")
        );
    }

    #[test]
    fn rich_text_nested_children() {
        let value = r#"{"content":[
            {"type":"list","children":[
                {"type":"item","children":[{"text":"one"}]},
                {"type":"item","children":[{"text":" two"},{"children":[{"text":" three"}]}]}
            ]},
            {"children":[{"text":"after"}, {"noText": true}]}
        ]}"#;
        assert_eq!(
            extract_rich_text(value).as_deref(),
            Some("one two three after")
        );
    }

    #[test]
    fn rich_text_bad_json() {
        assert_eq!(extract_rich_text("not json"), None);
        assert_eq!(extract_rich_text(""), None);
        assert_eq!(extract_rich_text(r#"{"content":[{"children":"#), None);
    }

    #[test]
    fn rich_text_missing_content() {
        assert_eq!(extract_rich_text(r#"{"version":"0.1.0"}"#), None);
        assert_eq!(extract_rich_text(r#"{"content":"text"}"#), None);
        assert_eq!(extract_rich_text(r#"["text"]"#), None);
        assert_eq!(extract_rich_text(r#""text""#), None);
    }

    #[test]
    fn placeholders() {
        assert!(is_placeholder_text(DEFAULT_TEXT_VALUE));
        assert!(is_placeholder_text("Shalom שָׁלוֹם"));
        assert!(is_placeholder_text("Shalom שלום"));
        assert!(is_placeholder_text("  Shalom \n  שלום  "));
        assert!(is_placeholder_text(DEFAULT_QUESTION_FIELD_TEXT));
        assert!(is_placeholder_text(
            "Questions appear here / שאלות מופיעות כאן"
        ));
        assert!(is_placeholder_text(
            "\tQuestions  appear here /  שְׁאֵלוֹת מוֹפִיעוֹת כָּאן "
        ));
    }

    #[test]
    fn not_placeholders() {
        assert!(!is_placeholder_text("Shalom everyone"));
        assert!(!is_placeholder_text("Shalom"));
        assert!(!is_placeholder_text("שלום"));
        assert!(!is_placeholder_text("Shalom שלום friends"));
        assert!(!is_placeholder_text("Questions appear here"));
        assert!(!is_placeholder_text(""));
        assert!(!is_placeholder_text("   "));
    }

    #[test]
    fn cleanup() {
        let raw = [
            "  hello   world ",
            "",
            "   ",
            "second\n\tline",
            "hello world",
            "Shalom שָׁלוֹם",
            "Shalom everyone",
            " Questions appear here / שאלות מופיעות כאן ",
            "third",
            "second line",
        ]
        .into_iter()
        .map(String::from);
        assert_eq!(
            clean_activity_texts(raw),
            vec!["hello world", "second line", "Shalom everyone", "third"]
        );
    }

    #[test]
    fn cleanup_empty() {
        assert!(clean_activity_texts(Vec::<String>::new()).is_empty());
    }
}
