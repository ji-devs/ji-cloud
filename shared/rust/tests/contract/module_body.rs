//! Fixtures of the logic the frontend copies from this crate: inputs and the
//! outputs the Rust gives for them. The TypeScript copies in `frontend/src/lib` must reproduce
//! every output, and `task contract:check` fails when the committed files differ from these.
//!
//! - `module-body.json`: body.rs, _groups/cards.rs, _groups/design.rs, the feedback sounds of
//!   jig.rs, and one row per kind (`kind_rows`).
//! - `tracing-path.json`, `tracing-validation.json`: the stroke paths and the item rules.
//! - `word-puzzles-domain.json`: the word and list rules, the stored layouts, and which activities
//!   a question fits.
//! - `assess-review-per-play.json`: the questions-per-play functions, the deal and the review list.
//!
//! These files hold computed answers, not wire forms, so they are not golden::Fixture values and
//! have no entry in `fixtures.ts`.

use serde::Serialize;
use serde_json::{json, Map, Value};
use uuid::Uuid;

use shared::config::{MAX_LIST_WORDS, MIN_LIST_WORDS};
use shared::domain::audio::AudioId;
use shared::domain::html_package::HtmlPackageId;
use shared::domain::image::{ImageFileKind, ImageId};
use shared::domain::jig::assess_review::bodies::{
    build_per_play, clamp_per_play, clamped_questions_per_play, most_at_build, per_play_range,
    questions_per_play, set_questions_per_play, MIN_PER_PLAY,
};
use shared::domain::jig::assess_review::{
    deal, fixed_seed, is_activity_kind, is_scored_activity, min_questions_for,
    results::{questions_to_review, MAX_REVIEW_QUESTIONS},
    AssessReviewBrief, DealActivity, Question, QuestionBank, QuestionId, ACTIVITY_KINDS,
};
use shared::domain::jig::codes::{
    JigPlaySession, JigPlaySessionCardQuiz, JigPlaySessionCardQuizRound, JigPlaySessionMatching,
    JigPlaySessionMatchingCard, JigPlaySessionModule, JigPlaySessionWordPuzzles,
    JigPlaySessionWordResult,
};
use shared::domain::jig::{AudioFeedbackNegative, AudioFeedbackPositive, JigId};
use shared::domain::module::body::_groups::cards::{
    get_card_text_length, get_longest_card_text_length, BaseContent, Card, CardContent, CardPair,
    Mode as CardsMode, Step as CardsStep,
};
use shared::domain::module::body::_groups::design::{
    BaseContent as DesignBaseContent, Embed, EmbedHost, QuizletEmbed, QuizletId, Sticker, Text,
    Trace, TraceKind, TraceShape,
};
use shared::domain::module::body::tracing::path::{parse_path, PathError, Point, Segment};
use shared::domain::module::body::tracing::{
    validate_item, Stroke, TraceItem, ValidationError, DEFAULT_LANE_WIDTH, DEFAULT_PASSING_SCORE,
    GLYPH_BOX, MAX_ITEMS, MAX_LABEL_CHARS, MAX_LANE_WIDTH, MAX_STROKES_PER_ITEM,
    MAX_STROKE_PATH_BYTES, MIN_LANE_WIDTH,
};
use shared::domain::module::body::word_puzzles::{
    grid_form, grid_letters, validate_word_list, validate_word_with_limits, word_errors,
    word_length_limits, CrosswordEntry, CrosswordLayout, Direction, GridSize, ListError,
    Mode as WordMode, Placement, WordError, WordItem, WordLanguage, WordPuzzlesBankSettings,
    WordSearchLayout, MAX_GRID_SIZE, MAX_WORDS, MIN_CROSSWORD_ENTRIES, MIN_GRID_SIZE, MIN_WORDS,
    SUGGESTION_LENGTH_LIMITS,
};
use shared::domain::module::body::{
    alef_bet_wheel, card_quiz, cover, dig_site, drag_drop, embed, find_answer, flashcards,
    html_package, legacy, matching, memory, poster, resource_cover, say_it, shoresh_wheel,
    tapping_board, tracing, video, word_puzzles, Audio, Body, BodyExt, HoverAnimation, Image,
    ModeExt, ShowHideAnimation, StepExt, ThemeId, Transform,
};
use shared::domain::module::{ModuleKind, StableModuleId};
use shared::media::MediaLibrary;

use super::golden::{pretty, JSON_NOTE};

/// The theme of every body made with `new_with_mode_and_theme`.
const THEME: ThemeId = ThemeId::Chanukah;

/// Every ModuleKind; the TypeScript test compares it with a table typed over the generated union.
const KINDS: [ModuleKind; 20] = [
    ModuleKind::Cover,
    ModuleKind::Flashcards,
    ModuleKind::Matching,
    ModuleKind::Memory,
    ModuleKind::Poster,
    ModuleKind::TappingBoard,
    ModuleKind::Tracing,
    ModuleKind::Video,
    ModuleKind::WordPuzzles,
    ModuleKind::CardQuiz,
    ModuleKind::DragDrop,
    ModuleKind::Legacy,
    ModuleKind::ResourceCover,
    ModuleKind::FindAnswer,
    ModuleKind::Embed,
    ModuleKind::HtmlPackage,
    ModuleKind::AlefBetWheel,
    ModuleKind::ShoreshWheel,
    ModuleKind::DigSite,
    ModuleKind::SayIt,
];

/// The files, as (path in the generated directory, contents).
pub fn files() -> Vec<(String, String)> {
    [
        ("module-body", module_body()),
        ("assess-review-per-play", assess_review_per_play()),
        ("tracing-path", tracing_path()),
        ("tracing-validation", tracing_validation()),
        ("word-puzzles-domain", word_puzzles_domain()),
    ]
    .into_iter()
    .map(|(name, mut value)| {
        value["//"] = json!(JSON_NOTE);
        (format!("fixtures/{name}.json"), pretty(&value))
    })
    .collect()
}

fn to_json<T: Serialize>(v: T) -> Value {
    serde_json::to_value(v).expect("serialize")
}

fn by_name<T: Serialize>(items: impl IntoIterator<Item = (T, Value)>) -> Value {
    let entries = items.into_iter().map(|(key, value)| {
        let key = to_json(key).as_str().expect("a unit variant").to_owned();
        (key, value)
    });
    Value::Object(entries.collect::<Map<_, _>>())
}

/// Numbers on one line: one array element per line would make the grids unreadable.
fn line<T: ToString>(numbers: impl IntoIterator<Item = T>) -> String {
    let words: Vec<String> = numbers.into_iter().map(|n| n.to_string()).collect();
    words.join(" ")
}

// ---- module-body.json ----

/// Every kind, each with a copy of its BodyExt in `frontend/src/lib/module-body/<kind>.ts`.
fn kinds() -> Value {
    by_name([
        (ModuleKind::Memory, card_kind::<memory::ModuleData>()),
        (ModuleKind::Matching, card_kind::<matching::ModuleData>()),
        (
            ModuleKind::Flashcards,
            card_kind::<flashcards::ModuleData>(),
        ),
        (ModuleKind::CardQuiz, card_kind::<card_quiz::ModuleData>()),
        (ModuleKind::Poster, plain_kind::<_, _, poster::ModuleData>()),
        (
            ModuleKind::TappingBoard,
            plain_kind::<_, _, tapping_board::ModuleData>(),
        ),
        (
            ModuleKind::DragDrop,
            plain_kind::<_, _, drag_drop::ModuleData>(),
        ),
        (
            ModuleKind::Embed,
            kind_rows(&[
                embed::ModuleData::default(),
                embed::ModuleData {
                    content: Some(embed::Content::default()),
                },
                embed::ModuleData {
                    content: Some(embed::Content {
                        base: base_with_embed(),
                        ..Default::default()
                    }),
                },
            ]),
        ),
        (
            ModuleKind::Video,
            kind_rows(&[
                video::ModuleData::default(),
                video::ModuleData {
                    content: Some(video::Content::default()),
                },
                video::ModuleData {
                    content: Some(video::Content {
                        base: base_with_embed(),
                        ..Default::default()
                    }),
                },
            ]),
        ),
        (ModuleKind::Cover, plain_kind::<_, _, cover::ModuleData>()),
        (
            ModuleKind::ResourceCover,
            kind_rows(&[
                resource_cover::ModuleData::default(),
                resource_cover::ModuleData { content: None },
            ]),
        ),
        (
            ModuleKind::Legacy,
            kind_rows(&[
                legacy::ModuleData::default(),
                legacy::ModuleData {
                    game_id: "game".to_owned(),
                    slide_id: "slide".to_owned(),
                },
            ]),
        ),
        (ModuleKind::FindAnswer, kind_rows(&find_answer_samples())),
        (ModuleKind::Tracing, kind_rows(&tracing_samples())),
        (ModuleKind::WordPuzzles, kind_rows(&word_puzzles_samples())),
        (ModuleKind::HtmlPackage, kind_rows(&html_package_samples())),
        (
            ModuleKind::AlefBetWheel,
            kind_rows(&alef_bet_wheel_samples()),
        ),
        (
            ModuleKind::ShoreshWheel,
            kind_rows(&shoresh_wheel_samples()),
        ),
        (ModuleKind::DigSite, kind_rows(&dig_site_samples())),
        (ModuleKind::SayIt, kind_rows(&say_it_samples())),
    ])
}

fn base_with_embed() -> DesignBaseContent {
    let mut base = DesignBaseContent::default();
    base.stickers.push(Sticker::Embed(Embed {
        host: EmbedHost::Quizlet(QuizletEmbed {
            url: QuizletId("603057919".to_owned()),
        }),
        transform: Transform::identity(),
    }));
    base
}

/// A kind that is complete as soon as it has content.
fn plain_kind<M, S, D>() -> Value
where
    M: ModeExt + Serialize,
    S: StepExt + Serialize,
    D: BodyExt<M, S> + TryFrom<Body, Error = &'static str> + Default,
{
    let new = D::new_with_mode_and_theme(M::default(), ThemeId::default());
    kind_rows(&[D::default(), new])
}

/// No content, then content with no question, an answered one, and one without an answer area.
fn find_answer_samples() -> Vec<find_answer::ModuleData> {
    let question = |has_trace: bool| {
        let trace = Trace {
            transform: Transform::identity(),
            shape: TraceShape::Rect(0.25, 0.5),
            kind: TraceKind::Correct,
            audio: None,
            text: None,
        };
        find_answer::Question {
            title: "Question 1".to_owned(),
            traces: if has_trace { vec![trace] } else { vec![] },
            ..Default::default()
        }
    };
    let with = |questions| find_answer::ModuleData {
        content: Some(find_answer::Content {
            questions,
            ..Default::default()
        }),
    };
    vec![
        find_answer::ModuleData::default(),
        with(vec![question(true)]),
        with(vec![]),
        with(vec![question(false)]),
        with(vec![question(true), question(false)]),
    ]
}

fn trace_item(paths: &[&str]) -> TraceItem {
    let strokes = paths.iter().map(|path| Stroke::new(*path)).collect();
    TraceItem::new(Uuid::from_u128(1), "A", strokes, DEFAULT_LANE_WIDTH)
}

fn tracing_samples() -> Vec<tracing::ModuleData> {
    let with = |items| tracing::ModuleData {
        content: Some(tracing::Content {
            items,
            ..Default::default()
        }),
    };
    let valid = || trace_item(&["M500 180 L290 780"]);
    vec![
        tracing::ModuleData::default(),
        with(vec![valid()]),
        with(vec![]),
        with(vec![valid(), trace_item(&[])]),
        with(vec![valid(); MAX_ITEMS]),
        with(vec![valid(); MAX_ITEMS + 1]),
    ]
}

fn html_package_samples() -> Vec<html_package::ModuleData> {
    let new = html_package::ModuleData::new_with_mode_and_theme((), ThemeId::default());
    let mut ready = new.clone();
    ready.content.as_mut().expect("content").package = Some(html_package::HtmlPackageRef {
        id: HtmlPackageId(Uuid::from_u128(1)),
        name: "Maze".to_owned(),
    });
    vec![html_package::ModuleData::default(), new, ready]
}

fn alef_bet_wheel_samples() -> Vec<alef_bet_wheel::ModuleData> {
    use alef_bet_wheel::{Content, Mode, WheelWord, WheelWordPart, MAX_ITEMS};
    let word = |text: &str, image| WheelWord {
        id: Uuid::from_u128(1),
        text: text.to_owned(),
        meaning: String::new(),
        parts: vec![WheelWordPart {
            text: text.to_owned(),
            sound: None,
        }],
        image,
        audio: None,
    };
    let with = |mode, words| alef_bet_wheel::ModuleData {
        content: Some(Content {
            mode,
            words,
            ..Default::default()
        }),
    };
    let no_parts = WheelWord {
        parts: vec![],
        ..word("a", None)
    };
    vec![
        alef_bet_wheel::ModuleData::default(),
        with(Mode::Explore, vec![]),
        with(Mode::WordBuilder, vec![word("a", None)]),
        with(Mode::WordBuilder, vec![word(" ", None)]),
        with(Mode::WordBuilder, vec![no_parts]),
        with(Mode::PictureBalloons, vec![word("a", None)]),
        with(Mode::WordBalloons, vec![word("a", None); MAX_ITEMS]),
        with(Mode::WordBalloons, vec![word("a", None); MAX_ITEMS + 1]),
    ]
}

fn dig_site_samples() -> Vec<dig_site::ModuleData> {
    use dig_site::{Content, DigSiteArtifact, DigSitePeriod, PlaySettings, SET_SIZE};
    let coin = DigSiteArtifact {
        id: Uuid::from_u128(1),
        name: "Coin".to_owned(),
        info: "Found in a cave.".to_owned(),
        model: Some("coin".to_owned()),
        ..Default::default()
    };
    let with = |artifacts: Vec<DigSiteArtifact>, name: &str, (grid_size, artifacts_per_round)| {
        dig_site::ModuleData {
            content: Some(Content {
                period: DigSitePeriod {
                    name: name.to_owned(),
                    ..Default::default()
                },
                artifacts,
                play_settings: PlaySettings {
                    grid_size,
                    artifacts_per_round,
                    ..Default::default()
                },
                ..Default::default()
            }),
        }
    };
    let pair = |second: DigSiteArtifact| vec![coin.clone(), second];
    let set = |size: usize| vec![coin.clone(); size];
    let no_info = DigSiteArtifact {
        info: " ".to_owned(),
        ..coin.clone()
    };
    let audio = Audio {
        id: AudioId(Uuid::from_u128(3)),
        lib: MediaLibrary::User,
    };
    vec![
        dig_site::ModuleData::default(),
        dig_site::ModuleData::new_with_mode_and_theme((), ThemeId::default()),
        with(set(2), "First Temple period", (4, 4)),
        with(set(2), " ", (4, 4)),
        with(set(1), "a", (4, 4)),
        with(set(*SET_SIZE.end()), "a", (2, 8)),
        with(set(*SET_SIZE.end()), "a", (4, 12)),
        with(set(*SET_SIZE.end() + 1), "a", (4, 4)),
        with(set(2), "a", (1, 1)),
        with(set(2), "a", (5, 1)),
        with(set(2), "a", (4, 0)),
        with(pair(no_info.clone()), "a", (4, 4)),
        with(
            pair(DigSiteArtifact {
                audio: Some(audio),
                ..no_info
            }),
            "a",
            (4, 4),
        ),
        with(
            pair(DigSiteArtifact {
                name: String::new(),
                ..coin.clone()
            }),
            "a",
            (4, 4),
        ),
        with(
            pair(DigSiteArtifact {
                model: None,
                ..coin.clone()
            }),
            "a",
            (4, 4),
        ),
        with(
            pair(DigSiteArtifact {
                model: None,
                image: Some(Image {
                    id: ImageId(Uuid::from_u128(2)),
                    lib: MediaLibrary::Global,
                    kind: ImageFileKind::Png,
                }),
                ..coin.clone()
            }),
            "a",
            (4, 4),
        ),
    ]
}

fn say_it_samples() -> Vec<say_it::ModuleData> {
    use say_it::{Content, PlaySettings, SayItItem, ITEM_COUNT, MAX_TEXT_CHARS};
    let with = |texts: &[&str], tries: u8, pass_mark: Option<u8>| say_it::ModuleData {
        content: Some(Content {
            items: texts
                .iter()
                .map(|text| SayItItem {
                    id: Uuid::from_u128(1),
                    text: (*text).to_owned(),
                    ..Default::default()
                })
                .collect(),
            play_settings: PlaySettings {
                tries,
                pass_mark,
                ..Default::default()
            },
            ..Default::default()
        }),
    };
    let saying = |texts: &[&str]| with(texts, 3, Some(70));
    vec![
        say_it::ModuleData::default(),
        say_it::ModuleData::new_with_mode_and_theme((), ThemeId::default()),
        saying(&["שַׁבָּת שָׁלוֹם"]),
        saying(&["שלום", "Good morning!"]),
        saying(&["שלום", " "]),
        saying(&["18"]),
        // Vowel marks count as characters, and a letter outside the basic plane as one.
        saying(&["א\u{5b7}".repeat(MAX_TEXT_CHARS / 2).as_str()]),
        saying(&["א\u{5b7}".repeat(MAX_TEXT_CHARS / 2 + 1).as_str()]),
        saying(&["\u{1d49c}".repeat(MAX_TEXT_CHARS).as_str()]),
        saying(&vec!["a"; *ITEM_COUNT.end()]),
        saying(&vec!["a"; ITEM_COUNT.end() + 1]),
        with(&["a"], 1, None),
        with(&["a"], 0, None),
        with(&["a"], 7, None),
        with(&["a"], 6, Some(100)),
        with(&["a"], 3, Some(0)),
        with(&["a"], 3, Some(101)),
    ]
}

fn shoresh_wheel_samples() -> Vec<shoresh_wheel::ModuleData> {
    let with = |roots: &[&str]| shoresh_wheel::ModuleData {
        content: Some(shoresh_wheel::Content {
            roots: roots.iter().map(|root| (*root).to_owned()).collect(),
            ..Default::default()
        }),
    };
    vec![
        shoresh_wheel::ModuleData::default(),
        with(&[]),
        with(&["\u{5db}\u{5ea}\u{5d1}"]),
        with(&["\u{5db}\u{5ea}"]),
        with(&["abc"]),
    ]
}

fn word_puzzles_samples() -> Vec<word_puzzles::ModuleData> {
    let words = word_items(&["Cat", "Dog", "Owl", "Bee"]);
    let across: Vec<_> = (0..4).map(|n| (n, n as u8, 0, Direction::Across)).collect();
    let ready = |mode| word_puzzles::Content {
        mode,
        words: words.clone(),
        word_search: Some(word_search(8, &words, WordLanguage::English, &across)),
        crossword: Some(crossword(
            5,
            7,
            &[(0, 0, 0), (1, 1, 0), (2, 2, 0), (3, 3, 0)],
            &[],
        )),
        ..Default::default()
    };
    let changed = |mode, change: &dyn Fn(&mut word_puzzles::Content)| {
        let mut content = ready(mode);
        change(&mut content);
        content
    };
    // valid words of three letters, more than an ordinary puzzle may have
    let many = |count: u8| {
        let texts: Vec<String> = (0..count)
            .map(|n| format!("ab{}", (b'a' + n) as char))
            .collect();
        word_items(&texts.iter().map(String::as_str).collect::<Vec<_>>())
    };
    let bank = |content: &mut word_puzzles::Content| {
        content.word_search = None;
        content.crossword = None;
        content.assess_review = Some(WordPuzzlesBankSettings {
            questions_per_play: 8,
            ai_mode: None,
        });
    };
    let (search, cross) = (WordMode::WordSearch, WordMode::Crossword);
    let contents = [
        ready(search),
        ready(cross),
        // no layout, and a layout of other words
        changed(search, &|content| content.word_search = None),
        changed(cross, &|content| content.crossword = None),
        changed(search, &|content| content.words[0].text = "Cow".to_owned()),
        // three of four words placed
        changed(cross, &|content| {
            content.crossword = Some(crossword(5, 7, &[(0, 0, 0), (1, 1, 0), (2, 2, 0)], &[3]));
        }),
        // too few words
        changed(cross, &|content| content.words.truncate(3)),
        // an Assess & Review JIG needs no layout and may have more words
        changed(search, &|content| {
            content.words = many(16);
            bank(content);
        }),
        changed(search, &|content| {
            content.words = many(MIN_WORDS as u8);
            bank(content);
        }),
        changed(search, &|content| {
            content.words = many(MIN_WORDS as u8 - 1);
            bank(content);
        }),
        changed(search, &|content| {
            content.words[1].text = "cat".to_owned();
            bank(content);
        }),
    ];
    std::iter::once(None)
        .chain(contents.map(Some))
        .map(|content| word_puzzles::ModuleData { content })
        .collect()
}

fn card_kind<D>() -> Value
where
    D: BodyExt<CardsMode, CardsStep> + TryFrom<Body, Error = &'static str> + Default,
{
    let qa = || CardPair(text("question"), text("answer"));
    let with = |pairs| D::try_from(card_body(D::kind(), pairs)).unwrap_or_else(|e| panic!("{e}"));
    kind_rows(&[
        D::default(),
        with(vec![qa(), qa()]),
        with(vec![qa()]),
        with(vec![qa(), CardPair(text("question"), text(" "))]),
    ])
}

/// Every section of one kind. `samples` are bodies beside the new ones: complete and incomplete.
fn kind_rows<M, S, D>(samples: &[D]) -> Value
where
    M: ModeExt + Serialize,
    S: StepExt + Serialize,
    D: BodyExt<M, S> + TryFrom<Body, Error = &'static str>,
{
    // `()` lists no mode, but a kind without modes is created with it. A legacy body can't be new.
    let modes = match M::get_list() {
        _ if D::is_legacy() => vec![],
        list if list.is_empty() => vec![M::default()],
        list => list,
    };
    let new: Vec<(M, D)> = modes
        .into_iter()
        .map(|mode| (mode, D::new_with_mode_and_theme(mode, THEME)))
        .collect();
    let foreign = match D::kind() {
        ModuleKind::Poster => ModuleKind::Video,
        _ => ModuleKind::Poster,
    };
    let all: Vec<&D> = samples.iter().chain(new.iter().map(|(_, d)| d)).collect();
    json!({
        "tables": {
            "chooseModeList": D::choose_mode_list(),
            "chooseModeHeader": D::choose_mode_header(),
            "chooseModeSubtitle": D::choose_mode_subtitle(),
            "isLegacy": D::is_legacy(),
            "hasPreload": D::has_preload(),
            "convertableList": D::convertable_list(),
            "tryFromError": D::try_from(Body::new(foreign)).err(),
            "modeDefault": M::default(),
            "modes": M::get_list().iter().map(|mode| json!({
                "mode": mode, "asStrId": mode.as_str_id(), "label": mode.label(),
            })).collect::<Vec<_>>(),
            "stepDefault": S::default(),
            "stepPreview": S::get_preview(),
            "steps": S::get_list().iter().map(|step| json!({
                "step": step, "asNumber": step.as_number(), "label": step.label(),
                "next": step.next(), "isPreview": step.is_preview(),
            })).collect::<Vec<_>>(),
        },
        "new": new.iter().map(|(mode, data)| json!({ "mode": mode, "body": data.as_body() })).collect::<Vec<_>>(),
        "complete": all.iter().map(|data| json!({
            "body": data.as_body(),
            "isComplete": data.is_complete(),
            "requiresChooseMode": data.requires_choose_mode(),
        })).collect::<Vec<_>>(),
        "convert": samples.iter().take(2).map(|data| json!({
            "body": data.as_body(),
            "to": by_name(KINDS.map(|kind| (kind, match data.as_body().convert_to_body(kind) {
                Ok(body) => json!({ "ok": true, "value": body }),
                Err(error) => json!({ "ok": false, "error": error }),
            }))),
        })).collect::<Vec<_>>(),
    })
}

fn card(card_content: CardContent) -> Card {
    Card {
        audio: None,
        card_content,
    }
}

fn text(text: &str) -> Card {
    card(CardContent::Text(text.to_owned()))
}

fn image() -> Card {
    card(CardContent::Image(Some(Image {
        id: ImageId(Uuid::from_u128(1)),
        lib: MediaLibrary::User,
        kind: ImageFileKind::default(),
    })))
}

fn cards() -> Value {
    let samples = [
        text("Shalom"),
        text(""),
        // White_Space: Rust trims U+0085 and keeps U+FEFF, JavaScript's trim does the opposite.
        text(" \u{85}\n"),
        text("\u{feff}"),
        card(CardContent::Image(None)),
        image(),
    ];
    let valid = |base: &BaseContent| json!({ "base": base, "isValid": base.is_valid() });
    let mut base = BaseContent::new(CardsMode::Images);
    let mut is_valid = vec![valid(&base)];
    for pair in [
        CardPair(image(), image()),
        CardPair(image(), image()),
        CardPair(image(), text("a")),
    ] {
        base.pairs.push(pair);
        is_valid.push(valid(&base));
    }
    json!({
        "MIN_LIST_WORDS": MIN_LIST_WORDS,
        "MAX_LIST_WORDS": MAX_LIST_WORDS,
        "default": BaseContent::default(),
        "samples": samples.iter().map(|c| json!({ "card": c, "isEmpty": c.is_empty() })).collect::<Vec<_>>(),
        // One line per first card, one 0 or 1 per second card, in the order of "samples".
        "pairsValid": by_name(CardsMode::get_list().into_iter().map(|mode| {
            let rows = samples.iter().map(|first| {
                line(samples.iter().map(|second| {
                    mode.pairs_valid(&vec![CardPair(first.clone(), second.clone())]) as u8
                }))
            });
            (mode, json!(rows.collect::<Vec<_>>()))
        })),
        "isValid": is_valid,
    })
}

fn text_section() -> Value {
    const HEBREW: &str = "\u{5e9}\u{5b8}\u{5c1}\u{5dc}\u{5d5}\u{5b9}\u{5dd}";
    let strings = [
        "",
        "Shalom",
        " a b ",
        "e\u{301}te\u{301}",
        "\r\n",
        HEBREW,
        "\u{5e9}\u{5dc}\u{5d5}\u{5dd} Shalom",
        // thumbs up with a skin tone, a family joined with ZWJ, two flags, a keycap
        "\u{1f44d}\u{1f3fd}",
        "\u{1f468}\u{200d}\u{1f469}\u{200d}\u{1f467}",
        "\u{1f1ee}\u{1f1f1}\u{1f1fa}\u{1f1f8}",
        "1\u{fe0f}\u{20e3}",
    ];
    let texts = strings.map(text);
    let value_from_str = ["Shalom", HEBREW, "a \"quoted\" \\ text"]
        .map(|s| json!({ "text": s, "value": Text::value_from_str(s) }));
    json!({
        "cardTextLength": strings.iter().zip(&texts)
            .map(|(s, card)| json!({ "text": s, "length": get_card_text_length(card) }))
            .collect::<Vec<_>>(),
        "imageTextLength": get_card_text_length(&image()),
        "longestCardTextLength": get_longest_card_text_length(texts.iter().chain([&image()])),
        "longestOfNone": get_longest_card_text_length(std::iter::empty()),
        "valueFromStr": value_from_str,
        "fromValue": Text::from_value("value".to_owned()),
    })
}

fn module_body() -> Value {
    let hover = [
        HoverAnimation::Grow,
        HoverAnimation::Tilt,
        HoverAnimation::Buzz,
    ];
    let show_hide = [
        ShowHideAnimation::Appear,
        ShowHideAnimation::FadeInTop,
        ShowHideAnimation::FadeInBottom,
        ShowHideAnimation::FadeInLeft,
        ShowHideAnimation::FadeInRight,
    ];
    json!({
        "theme": THEME,
        "themeDefault": ThemeId::default(),
        "moduleKind": by_name(KINDS.map(|kind| (kind, json!({
            "asStr": kind.as_str(),
            "hasScoring": kind.has_scoring(),
            "autogenerated": kind.autogenerated(),
        })))),
        "hoverAnimation": hover.map(|a| json!({ "animation": a, "asStr": a.as_str(), "display": a.to_string() })),
        "showHideAnimation": show_hide.map(|a| json!({ "animation": a, "asStr": a.as_str(), "display": a.to_string() })),
        "newBody": by_name(KINDS.map(|kind| (kind, to_json(Body::new(kind))))),
        "playerSettingsDefault": {
            "Memory": memory::PlayerSettings::default(),
            "Matching": matching::PlayerSettings::default(),
            "Flashcards": flashcards::PlayerSettings::default(),
            "CardQuiz": card_quiz::PlayerSettings::default(),
            "Poster": poster::PlaySettings::default(),
            "TappingBoard": tapping_board::PlaySettings::default(),
            "DragDrop": drag_drop::PlaySettings::default(),
            "FindAnswer": find_answer::PlaySettings::default(),
            "Cover": cover::PlaySettings::default(),
            "Tracing": tracing::PlaySettings::default(),
            "WordPuzzles": word_puzzles::PlaySettings::default(),
            "AlefBetWheel": alef_bet_wheel::PlaySettings::default(),
            "ShoreshWheel": shoresh_wheel::PlaySettings::default(),
            "DigSite": dig_site::PlaySettings::default(),
            "SayIt": say_it::PlaySettings::default(),
        },
        "dragDropContentDefault": drag_drop::Content::default(),
        "dragDropInteractiveDefault": drag_drop::Interactive::default(),
        "audioFeedback": {
            "positive": AudioFeedbackPositive::variants(),
            "positiveDefault": AudioFeedbackPositive::default_options(),
            "negative": AudioFeedbackNegative::variants(),
            "negativeDefault": AudioFeedbackNegative::default_options(),
        },
        "cards": cards(),
        "text": text_section(),
        "kinds": kinds(),
    })
}

// ---- assess-review-per-play.json ----

/// Past MAX_BANK_QUESTIONS and every cap, so that each cap shows.
const FITTING: std::ops::RangeInclusive<usize> = 0..=52;
const BANK_SIZES: [usize; 8] = [0, 1, 4, 15, 20, 33, 50, 51];
const ACTIVITY_COUNTS: [usize; 6] = [0, 1, 2, 3, 4, 5];

fn qid(n: usize) -> QuestionId {
    QuestionId(Uuid::from_u128(n as u128))
}

fn module_id(n: u128) -> StableModuleId {
    StableModuleId(Uuid::from_u128(0x100 + n))
}

/// A body of one of the four card kinds, with default settings.
fn card_body(kind: ModuleKind, pairs: Vec<CardPair>) -> Body {
    let base = BaseContent {
        pairs,
        ..BaseContent::new(CardsMode::Riddles)
    };
    match kind {
        ModuleKind::CardQuiz => Body::CardQuiz(card_quiz::ModuleData {
            content: Some(card_quiz::Content {
                base,
                player_settings: Default::default(),
            }),
        }),
        ModuleKind::Matching => Body::Matching(matching::ModuleData {
            content: Some(matching::Content {
                base,
                player_settings: Default::default(),
            }),
        }),
        ModuleKind::Memory => Body::MemoryGame(memory::ModuleData {
            content: Some(memory::Content {
                base,
                player_settings: Default::default(),
            }),
        }),
        ModuleKind::Flashcards => Body::Flashcards(flashcards::ModuleData {
            content: Some(flashcards::Content {
                base,
                player_settings: Default::default(),
            }),
        }),
        _ => panic!("{kind:?} is not a card kind"),
    }
}

/// An activity body with `questions` pairs or words.
fn activity_body(kind: ModuleKind, questions: usize) -> Body {
    if kind != ModuleKind::WordPuzzles {
        return card_body(kind, vec![CardPair(text("q"), text("a")); questions]);
    }
    let mut data = word_puzzles::ModuleData::new_with_mode_and_theme(Default::default(), THEME);
    data.content.as_mut().expect("content").words = (1..=questions)
        .map(|n| word_puzzles::WordItem::new(qid(n).0, "word", Default::default()))
        .collect();
    Body::WordPuzzles(data)
}

/// One body per kind without content or without a setting, and activities with stored values in,
/// below and above their range.
fn questions_per_play_rows() -> Vec<Value> {
    let mut bodies: Vec<Body> = KINDS.map(Body::new).into();
    for kind in ACTIVITY_KINDS {
        // more than the MAX_WORDS that Word Puzzles counts; a card activity needs no such number
        let many = if kind == ModuleKind::WordPuzzles {
            16
        } else {
            9
        };
        for questions in [3, many] {
            bodies.push(activity_body(kind, questions));
        }
        for value in [0, 7, u32::MAX] {
            let mut body = activity_body(kind, many);
            // for Matching it computes (value + 3) / 4, which overflows at u32::MAX
            set_questions_per_play(
                &mut body,
                if kind == ModuleKind::Matching {
                    value / 2
                } else {
                    value
                },
            );
            bodies.push(body);
        }
    }
    // n_rounds * n_choices saturates
    let mut crafted = activity_body(ModuleKind::Matching, 9);
    if let Body::Matching(data) = &mut crafted {
        let settings = &mut data.content.as_mut().expect("content").player_settings;
        settings.n_rounds = u32::MAX;
        settings.n_choices = u8::MAX;
    }
    bodies.push(crafted);
    bodies
        .iter()
        .map(|body| {
            json!({
                "body": body,
                "questionsPerPlay": questions_per_play(body),
                "clamped": clamped_questions_per_play(body),
            })
        })
        .collect()
}

fn deal_section() -> Value {
    // Every third question does not fit Word Puzzles.
    let questions: Vec<Question> = (1..=14)
        .map(|n| Question {
            id: qid(n),
            question: format!("Question {n}"),
            answer: format!("Answer {n}"),
            fits: ACTIVITY_KINDS
                .into_iter()
                .filter(|kind| *kind != ModuleKind::WordPuzzles || n % 3 != 0)
                .collect(),
            source_ref: None,
            audio: None,
        })
        .collect();
    let activities = |wanted: &[(ModuleKind, u32)]| -> Vec<DealActivity> {
        wanted
            .iter()
            .enumerate()
            .map(|(i, (kind, questions_per_play))| DealActivity {
                stable_module_id: module_id(i as u128),
                kind: *kind,
                questions_per_play: *questions_per_play,
            })
            .collect()
    };
    let plays = [
        // Word Puzzles picks first; the last activity finds too few and gets none
        activities(&[
            (ModuleKind::CardQuiz, 5),
            (ModuleKind::WordPuzzles, 4),
            (ModuleKind::Matching, 4),
            (ModuleKind::Memory, 6),
        ]),
        // too few wanted for Word Puzzles, none wanted, and one that gets what is left
        activities(&[
            (ModuleKind::WordPuzzles, 3),
            (ModuleKind::Memory, 0),
            (ModuleKind::Flashcards, 50),
            (ModuleKind::CardQuiz, 4),
        ]),
    ];
    let mut rows = Vec::new();
    for activities in &plays {
        for seed in [0, 1, 0x1234_5678, u32::MAX as u64] {
            let deal: Vec<Vec<String>> = deal(&questions, activities, seed)
                .into_iter()
                .map(|entry| entry.question_ids.iter().map(ToString::to_string).collect())
                .collect();
            rows.push(json!({ "activities": activities, "seed": seed, "questionIds": deal }));
        }
    }
    let ids = [0, 0x1234_5678_9abc_def0_1234_5678_9abc_def0, u128::MAX];
    json!({
        "questions": questions,
        "deals": rows,
        "fixedSeed": ids.map(|id| JigId(Uuid::from_u128(id))).map(|id| json!({ "jigId": id, "seed": fixed_seed(id) })),
    })
}

fn review_section() -> Value {
    let quiz = |rounds: &[(usize, u16)]| {
        let mut quiz = JigPlaySessionCardQuiz::new(module_id(0));
        quiz.rounds = rounds
            .iter()
            .map(|(id, failed_tries)| JigPlaySessionCardQuizRound {
                card_index: 0,
                failed_tries: *failed_tries,
                question_id: (*id > 0).then(|| qid(*id)),
            })
            .collect();
        JigPlaySessionModule::CardQuiz(quiz)
    };
    let mut matching = JigPlaySessionMatching::new(module_id(1));
    matching.rounds = vec![[(10, 5), (2, 4), (0, 3)]
        .into_iter()
        .map(|(index, id)| {
            let card = JigPlaySessionMatchingCard {
                failed_tries: 1,
                question_id: Some(qid(id)),
            };
            (index, card)
        })
        .collect()];
    let word = |id: usize, found, hinted| JigPlaySessionWordResult {
        word_id: qid(id).0,
        found,
        hinted,
    };
    let words = JigPlaySessionWordPuzzles {
        stable_module_id: module_id(2),
        best_score: Some(50),
        words_total: 3,
        best_words_found: 2,
        hints_used_on_best: 1,
        best_words: vec![
            word(6, true, false),
            word(7, true, true),
            word(8, false, false),
        ],
    };
    let session = |modules| JigPlaySession {
        modules,
        ..Default::default()
    };
    let many: Vec<(usize, u16)> = (1..=15).map(|id| (id, 1)).collect();
    [
        session(vec![]),
        // question 1 is right at first and missed when the activity is visited again
        session(vec![
            quiz(&[(1, 0), (2, 2), (0, 1)]),
            JigPlaySessionModule::Matching(matching),
            JigPlaySessionModule::WordPuzzles(words),
            quiz(&[(1, 1), (2, 1)]),
        ]),
        session(vec![quiz(&many)]),
    ]
    .iter()
    .map(|session| json!({ "session": session, "questionsToReview": questions_to_review(session) }))
    .collect()
}

fn assess_review_per_play() -> Value {
    json!({
        "ACTIVITY_KINDS": ACTIVITY_KINDS,
        "MIN_PER_PLAY": MIN_PER_PLAY,
        "MAX_REVIEW_QUESTIONS": MAX_REVIEW_QUESTIONS,
        "bankSizes": BANK_SIZES,
        "activityCounts": ACTIVITY_COUNTS,
        "kinds": by_name(KINDS.map(|kind| (kind, json!({
            "isActivityKind": is_activity_kind(kind),
            "isScoredActivity": is_scored_activity(kind),
            "minQuestionsFor": min_questions_for(kind),
            "mostAtBuild": most_at_build(kind),
            // Index: how many questions fit. "range" is min max step; "clamp" the result for each value
            // 0..=max+2; "build" the result for each activity count, and within it each bank size.
            "fitting": FITTING.map(|fitting| {
                let (min, max, step) = per_play_range(kind, fitting);
                json!({
                    "range": line([min, max, step]),
                    "clamp": line((0..=max + 2).map(|value| clamp_per_play(kind, value, fitting))),
                    "build": line(ACTIVITY_COUNTS.into_iter().flat_map(|count| {
                        BANK_SIZES.map(|bank| build_per_play(kind, bank, count, fitting))
                    })),
                })
            }).collect::<Vec<_>>(),
        })))),
        "questionsPerPlay": questions_per_play_rows(),
        "deal": deal_section(),
        "review": review_section(),
    })
}

// ---- tracing-path.json ----

fn path_error(error: PathError) -> Value {
    match error {
        PathError::Empty => json!({ "kind": "Empty" }),
        PathError::MissingMove => json!({ "kind": "MissingMove" }),
        PathError::UnsupportedCommand(c) => json!({ "kind": "UnsupportedCommand", "command": c }),
        PathError::MultipleSubpaths => json!({ "kind": "MultipleSubpaths" }),
        PathError::BadNumber => json!({ "kind": "BadNumber" }),
        PathError::MissingNumbers => json!({ "kind": "MissingNumbers" }),
    }
}

/// "x y x y ...", each in the shortest form that reads back as the same f32.
fn points(points: &[Point]) -> String {
    line(points.iter().flat_map(|p| [p.x, p.y]))
}

fn segment(segment: &Segment) -> Value {
    match *segment {
        Segment::Line(end) => json!({ "kind": "Line", "points": points(&[end]) }),
        Segment::Quad(c, end) => json!({ "kind": "Quad", "points": points(&[c, end]) }),
        Segment::Cubic(c1, c2, end) => json!({ "kind": "Cubic", "points": points(&[c1, c2, end]) }),
    }
}

fn tracing_path() -> Value {
    // The step of the item rules, one below the smallest allowed, and one longer than most pieces.
    const STEPS: [f32; 3] = [8.0, 0.1, 200.0];
    let valid = [
        "M500 180 L290 780",
        "M1 2",
        "M10,10 20,20 L30 30 40 40 Q1 2 3 4 C1 2 3 4 5 6",
        "M0 0 Q100 0 100 100",
        "M0 0 Q30 0 30 30 0 60 0 90",
        "M100 900 C100.5 300.25 899.9 33.3 900 899.7",
        "M10 10 C20 20 30 30 40 40 50 50 60 60 70 70 L5 5",
        // a curve of no length, and one longer than 1000 of the smallest steps
        "M5 5 Q5 5 5 5",
        "M0 0 Q1000 0 1000 1000",
        // number forms and separators: White_Space with U+0085
        "M1-2L.5.25 -.5+3 1.e1,1e2 1E-2 2e+1",
        " ,M,1,,2\u{85}\u{a0}L\n3\t4 , ",
        "M-0 0 L0.1 0.2 16777217 1e-46",
    ];
    let invalid = [
        "",
        " , ",
        "L1 2",
        "C1 2 3 4 5 6",
        "Q1 2 3 4",
        "1 2",
        "M",
        "M1",
        "M1 L2 3",
        "M1 2 3",
        "M1 2 L",
        "M1 2 L L3 4",
        "M1 2 L3",
        "M1 2 L3 4 5",
        "M1 2 Q3 4 5",
        "M1 2 C3 4 5 6 7",
        "M1 2 C3 4 5 6 7 8 9",
        "M1 2 L3 4 M5 6 L7 8",
        "M1 2 M3 4",
        "M1 2 L- 3",
        "M1 2 L1e 3",
        "M1 2 L. 3",
        "M1 2 L+-1 3",
        "M1 2 L1e39 3",
        "M1 2 L-1e39 3",
        // a bad number or character anywhere comes before a wrong command
        "L1 2 #",
        "A1 2 -",
        "M1 2 L3 4;",
        "M1 2 \u{feff}L3 4",
        "M1 2 \u{1f600}",
        "M1 2 \u{e9}",
        "M1 2 \u{661}",
        "M1 2 A3 4 0 0 1 5 6",
    ];
    let row = |path: &str| {
        let parsed = parse_path(path).map(|parsed| {
            json!({
                "start": points(&[parsed.start]),
                "segments": parsed.segments.iter().map(segment).collect::<Vec<_>>(),
                "flat": STEPS.map(|step| points(&parsed.flatten(step))),
            })
        });
        json!({ "path": path, "parsed": result(parsed, path_error) })
    };
    // Every letter as the first and as a later command: the lower case ones are relative commands.
    let letters = ('A'..='Z').chain('a'..='z').map(|c| {
        let parse = |path: String| result(parse_path(&path).map(|_| Value::Null), path_error);
        json!({
            "letter": c,
            "first": parse(format!("{c}1 2 3 4 5 6")),
            "later": parse(format!("M1 2 {c}3 4 5 6 7 8")),
        })
    });
    json!({
        "steps": STEPS,
        "paths": valid.into_iter().chain(invalid).map(row).collect::<Vec<_>>(),
        "letters": letters.collect::<Vec<_>>(),
    })
}

// ---- tracing-validation.json ----

fn validation_error(error: ValidationError) -> Value {
    use ValidationError::*;
    match error {
        Path { stroke, error } => {
            json!({ "kind": "Path", "stroke": stroke, "error": path_error(error) })
        }
        PathTooLong { stroke } => json!({ "kind": "PathTooLong", "stroke": stroke }),
        TooShort { stroke } => json!({ "kind": "TooShort", "stroke": stroke }),
        OutOfBox { stroke } => json!({ "kind": "OutOfBox", "stroke": stroke }),
        NoStrokes => json!({ "kind": "NoStrokes" }),
        TooManyStrokes => json!({ "kind": "TooManyStrokes" }),
        Label => json!({ "kind": "Label" }),
        LaneWidth => json!({ "kind": "LaneWidth" }),
    }
}

fn tracing_validation() -> Value {
    const VALID: &str = "M500 180 L290 780";
    let labels = [
        "",
        " ",
        "\u{85}",
        "\u{feff}",
        "A",
        &"x".repeat(MAX_LABEL_CHARS),
        &"x".repeat(MAX_LABEL_CHARS + 1),
        &"\u{1f600}".repeat(MAX_LABEL_CHARS),
        &"\u{1f600}".repeat(MAX_LABEL_CHARS + 1),
        &format!("A{}", " ".repeat(MAX_LABEL_CHARS)),
    ]
    .map(|label| TraceItem {
        label: label.to_owned(),
        ..trace_item(&[VALID])
    });
    let lanes = [
        0.0,
        MIN_LANE_WIDTH - 1.0,
        59.999_996,
        MIN_LANE_WIDTH,
        MAX_LANE_WIDTH,
        260.000_03,
        MAX_LANE_WIDTH + 1.0,
    ]
    .map(|lane_width| TraceItem {
        lane_width,
        ..trace_item(&[VALID])
    });
    let strokes = [
        trace_item(&[]),
        trace_item(&[VALID; MAX_STROKES_PER_ITEM]),
        trace_item(&[VALID; MAX_STROKES_PER_ITEM + 1]),
        trace_item(&["M500 180"]),
        trace_item(&["M500 180 L500 180 Q500 180 500 180"]),
        // distinct points less than 1 apart
        trace_item(&["M5 5 L5.5 5"]),
        // Curves whose lowest point is just outside: only pieces of 8 pass over it, and only
        // pieces of 8 hit it (not those of 7, 7.5, 8.5 or 9).
        trace_item(&["M100 42 Q130 -42.1 160 42"]),
        trace_item(&["M100 29 Q125 -29.1 150 29"]),
        trace_item(&["M0 0 L1000 0 1000 1000 0 1000"]),
        trace_item(&["M0 0 L1000.0001 0"]),
        trace_item(&["M0 0 L0 1000.0001"]),
        trace_item(&["M-0.001 0 L100 100"]),
        trace_item(&["M0 -0.001 L100 100"]),
        trace_item(&[VALID, "M10 500 Q-200 500 10 600"]),
        trace_item(&[VALID, VALID, "m1 1 l2 2"]),
        trace_item(&["M1 1 Z", "M5 5"]),
        trace_item(&["M5 5", "M1 1 Z"]),
    ];
    // The first problem counts: label, lane width, strokes.
    let order = [
        TraceItem {
            label: String::new(),
            lane_width: 0.0,
            ..trace_item(&[])
        },
        TraceItem {
            lane_width: 0.0,
            ..trace_item(&[])
        },
    ];
    let validate =
        |item: &TraceItem| result(validate_item(item).map(|()| Value::Null), validation_error);
    // Bytes, not characters: a space has one, U+00A0 two.
    let padded = [(" ", 0), (" ", 1), ("\u{a0}", 0), ("\u{a0}", 1)].map(|(pad, over)| {
        let head = if pad.len() == 2 {
            "M10 1 L2 2"
        } else {
            "M1 1 L2 2"
        };
        let times = (MAX_STROKE_PATH_BYTES - head.len()) / pad.len() + over;
        let path = format!("{head}{}", pad.repeat(times));
        json!({
            "head": head,
            "pad": pad,
            "times": times,
            "bytes": path.len(),
            "valid": validate(&trace_item(&[&path])),
        })
    });
    json!({
        "MIN_LANE_WIDTH": MIN_LANE_WIDTH,
        "MAX_LANE_WIDTH": MAX_LANE_WIDTH,
        "GLYPH_BOX": GLYPH_BOX,
        "MAX_ITEMS": MAX_ITEMS,
        "DEFAULT_PASSING_SCORE": DEFAULT_PASSING_SCORE,
        "MAX_STROKES_PER_ITEM": MAX_STROKES_PER_ITEM,
        "MAX_LABEL_CHARS": MAX_LABEL_CHARS,
        "MAX_STROKE_PATH_BYTES": MAX_STROKE_PATH_BYTES,
        "items": labels.iter().chain(&lanes).chain(&strokes).chain(&order)
            .map(|item| json!({ "item": item, "valid": validate(item) }))
            .collect::<Vec<_>>(),
        "padded": padded,
    })
}

// ---- word-puzzles-domain.json ----

/// A result as the TypeScript copies return it.
fn result<T: Serialize, E>(result: Result<T, E>, error: impl Fn(E) -> Value) -> Value {
    match result {
        Ok(value) => json!({ "ok": true, "value": value }),
        Err(e) => json!({ "ok": false, "error": error(e) }),
    }
}

fn word_error(error: WordError) -> Value {
    match error {
        WordError::Empty => json!({ "kind": "Empty" }),
        WordError::TooShort { min } => json!({ "kind": "TooShort", "min": min }),
        WordError::TooLong { max } => json!({ "kind": "TooLong", "max": max }),
        WordError::WrongLanguage => json!({ "kind": "WrongLanguage" }),
        WordError::MixedScripts => json!({ "kind": "MixedScripts" }),
        WordError::InvalidCharacters => json!({ "kind": "InvalidCharacters" }),
        WordError::Duplicate => json!({ "kind": "Duplicate" }),
    }
}

fn list_error(error: ListError) -> Value {
    match error {
        ListError::TooFew => json!({ "kind": "TooFew" }),
        ListError::TooMany => json!({ "kind": "TooMany" }),
        ListError::Word { index, error } => {
            json!({ "kind": "Word", "index": index, "error": word_error(error) })
        }
    }
}

/// Words with the ids 1, 2, ...
fn word_items(texts: &[&str]) -> Vec<WordItem> {
    (1..)
        .zip(texts)
        .map(|(id, text)| WordItem::new(Uuid::from_u128(id), *text, Default::default()))
        .collect()
}

/// (index of the word, row, column, direction)
type Placed = (usize, u8, u8, Direction);

/// A grid with the letters of `placed` in it, as far as they are inside, and X everywhere else.
fn word_search(
    size: u8,
    words: &[WordItem],
    language: WordLanguage,
    placed: &[Placed],
) -> WordSearchLayout {
    let mut cells = vec!["X".to_owned(); size as usize * size as usize];
    let mut placements = vec![];
    for &(word, row, col, dir) in placed {
        let placement = Placement {
            word_id: words[word].id,
            row,
            col,
            dir,
        };
        let letters = grid_letters(&words[word].text, language);
        for ((r, c), letter) in WordSearchLayout::path(&placement, letters.len())
            .into_iter()
            .zip(letters)
        {
            if (0..size as i32).contains(&r) && (0..size as i32).contains(&c) {
                cells[r as usize * size as usize + c as usize] = letter;
            }
        }
        placements.push(placement);
    }
    WordSearchLayout {
        size,
        cells,
        placements,
        seed: 1,
        grid_size: GridSize::Auto,
    }
}

/// `entries` as (index of the word, row, column), across, or down with 10 added to the index;
/// `unplaced` as indices.
fn crossword(
    rows: u8,
    cols: u8,
    entries: &[(usize, u8, u8)],
    unplaced: &[usize],
) -> CrosswordLayout {
    let id = |index: usize| Uuid::from_u128(index as u128 % 10 + 1);
    CrosswordLayout {
        rows,
        cols,
        entries: entries
            .iter()
            .map(|&(word, row, col)| CrosswordEntry {
                word_id: id(word),
                row,
                col,
                across: word < 10,
                number: 1,
            })
            .collect(),
        unplaced: unplaced.iter().map(|&word| id(word)).collect(),
        seed: 1,
    }
}

fn list_rows() -> Vec<Value> {
    use WordLanguage::{English, Hebrew};
    let letters = |count: u8| -> Vec<String> {
        (0..count)
            .map(|n| format!("ab{}", (b'a' + n) as char))
            .collect()
    };
    let (most, too_many) = (letters(MAX_WORDS as u8), letters(MAX_WORDS as u8 + 1));
    let owned = |texts: &'static [&'static str]| texts.to_vec();
    let lists = [
        (English, vec![]),
        (English, owned(&["cat", "dog", "owl"])),
        (English, owned(&["cat", "dog", "owl", "bee"])),
        (English, most.iter().map(String::as_str).collect()),
        (English, too_many.iter().map(String::as_str).collect()),
        (
            English,
            owned(&["Candle", "candle", "ice cream", "Ice-cream", "Gelt"]),
        ),
        // an invalid word is never a duplicate, and comes before the count
        (English, owned(&["no1", "no1"])),
        // 1, 2, 3, 10, 11, 12 and 13 letters: the limits of both modes
        (
            English,
            owned(&[
                "a",
                "ox",
                "cat",
                "abcdefghij",
                "abcdefghijk",
                "celebrations",
                "celebrationss",
            ]),
        ),
        (
            English,
            owned(&["", "cat\u{5d0}", "\u{5d0}\u{5d1}\u{5d2}", "caf\u{e9}"]),
        ),
        (
            Hebrew,
            owned(&[
                "cat",
                "\u{5d0}\u{5d1}\u{5d2}",
                "\u{5d0}\u{5b8}\u{5d1}\u{5d2}",
                "\u{5d0}\u{5d1}",
            ]),
        ),
    ];
    let mut rows = vec![];
    for (language, texts) in &lists {
        for mode in WordMode::get_list() {
            let errors = word_errors(texts.iter().copied(), *language, mode);
            rows.push(json!({
                "language": language,
                "mode": mode,
                "texts": texts,
                "errors": errors.into_iter().map(|e| e.map(word_error)).collect::<Vec<_>>(),
                "valid": result(validate_word_list(&word_items(texts), *language, mode), list_error),
            }));
        }
    }
    rows
}

/// Word searches as stored, with "cells" on one line, and whether they are the ones of the words.
fn word_search_rows() -> Vec<Value> {
    use Direction::*;
    let english = word_items(&["Cat", "Owl", "Ice-cream"]);
    let hebrew = word_items(&["\u{5e9}\u{5c1}\u{5dc}\u{5d5}\u{5dd}"]);
    let good: [Placed; 3] = [(0, 0, 0, Across), (1, 7, 7, DownBack), (2, 1, 0, Across)];
    let grid = |size, placed: &[Placed]| word_search(size, &english, WordLanguage::English, placed);
    let changed = |change: &dyn Fn(&mut WordSearchLayout)| {
        let mut layout = grid(8, &good);
        change(&mut layout);
        layout
    };
    let mut layouts = vec![
        grid(8, &good),
        grid(MAX_GRID_SIZE, &good),
        grid(MAX_GRID_SIZE + 1, &good),
        // a cell too few, a wrong letter
        changed(&|layout| drop(layout.cells.pop())),
        changed(&|layout| layout.cells[1] = "Z".to_owned()),
        // a word missing, placed twice, placed twice in the place of another, an unknown word
        grid(8, &good[..2]),
        grid(8, &[good[0], good[1], good[2], good[0]]),
        grid(8, &[good[0], good[1], good[0]]),
        changed(&|layout| layout.placements[0].word_id = Uuid::from_u128(9)),
        // past each edge
        grid(8, &[(0, 0, 6, Across), good[1], good[2]]),
        grid(8, &[(0, 6, 0, Down), good[1], good[2]]),
        grid(8, &[(0, 0, 1, AcrossBack), good[1], good[2]]),
        grid(8, &[(0, 1, 0, DownBack), good[1], good[2]]),
        // past the right edge, where the next row starts with the letter that is missing
        changed(&|layout| {
            let placed = [(0, 0, 6, Across), good[1], (2, 2, 0, Across)];
            *layout = grid(8, &placed);
            layout.cells[8] = "T".to_owned();
        }),
        // starting outside: row 255
        grid(8, &[(0, 255, 0, Down), good[1], good[2]]),
    ];
    layouts.extend(Direction::ALL.map(|dir| {
        grid(
            12,
            &[(0, 5, 5, dir), (1, 11, 11, DownBack), (2, 0, 0, Across)],
        )
    }));
    let row = |words: &[WordItem], language, layout: WordSearchLayout| {
        let matches = layout.matches(words, language);
        let mut value = to_json(&layout);
        value["cells"] = json!(line(&layout.cells));
        json!({ "words": words, "language": language, "layout": value, "matches": matches })
    };
    let mut rows: Vec<Value> = layouts
        .into_iter()
        .map(|layout| row(&english, WordLanguage::English, layout))
        .collect();
    // the size alone decides
    for size in [MIN_GRID_SIZE - 1, MIN_GRID_SIZE] {
        let layout = word_search(size, &english[..1], WordLanguage::English, &good[..1]);
        rows.push(row(&english[..1], WordLanguage::English, layout));
    }
    // so do a cell too many or too few that no word needs, and a placement of a word not in the list
    let one = || word_search(8, &english[..1], WordLanguage::English, &good[..1]);
    let mut more = one();
    more.cells.push("X".to_owned());
    let mut fewer = one();
    fewer.cells.pop();
    let unknown = word_search(8, &english, WordLanguage::English, &good[..2]);
    for layout in [more, fewer, unknown] {
        rows.push(row(&english[..1], WordLanguage::English, layout));
    }
    let layout = word_search(8, &hebrew, WordLanguage::Hebrew, &[(0, 2, 2, DiagonalUp)]);
    rows.push(row(&hebrew, WordLanguage::Hebrew, layout));
    rows
}

/// Crosswords, their solution on one line ("-" is a black square), and whether they are the ones
/// of the words.
fn crossword_rows() -> Vec<Value> {
    const DOWN: usize = 10;
    let words = word_items(&["Cat", "Act", "Tea"]);
    [
        // CAT across, ACT down from its A, TEA down from its T
        crossword(4, 4, &[(0, 0, 0), (DOWN + 1, 0, 1), (DOWN + 2, 0, 2)], &[]),
        crossword(1, 3, &[(0, 0, 0)], &[1, 2]),
        crossword(0, 0, &[], &[0, 1, 2]),
        // a word missing, placed twice, both placed and unplaced
        crossword(4, 4, &[(0, 0, 0)], &[1]),
        crossword(4, 4, &[(0, 0, 0), (0, 1, 0), (1, 2, 0)], &[]),
        crossword(4, 4, &[(0, 0, 0)], &[0, 1]),
        // an unknown word
        crossword(4, 4, &[(0, 0, 0), (1, 1, 0), (8, 2, 0)], &[]),
        // two letters in one square
        crossword(4, 4, &[(0, 0, 0), (DOWN + 1, 0, 0)], &[2]),
        // past the last column and the last row, and an entry far outside
        crossword(4, 4, &[(0, 0, 2)], &[1, 2]),
        crossword(4, 4, &[(DOWN, 2, 0)], &[1, 2]),
        crossword(4, 4, &[(0, 250, 254)], &[1, 2]),
    ]
    .iter()
    .map(|layout| {
        let solution = layout.solution(&words, WordLanguage::English);
        json!({
            "words": words,
            "layout": layout,
            "solution": solution.map(|cells| {
                line(cells.into_iter().map(|cell| cell.unwrap_or_else(|| "-".to_owned())))
            }),
            "matches": layout.matches(&words, WordLanguage::English),
        })
    })
    .collect()
}

/// The code points for which `test` holds, in hexadecimal.
fn code_points(test: impl Fn(&str) -> bool) -> String {
    let chars = (0..=char::MAX as u32).filter_map(char::from_u32);
    line(
        chars
            .filter(|c| test(c.encode_utf8(&mut [0; 4])))
            .map(|c| format!("{:x}", c as u32)),
    )
}

fn word_puzzles_domain() -> Value {
    const SHALOM: &str = "\u{5e9}\u{5b8}\u{5c1}\u{5dc}\u{5d5}\u{5b9}\u{5dd}";
    let words = [
        "",
        " - ",
        "ab",
        "abc",
        "abcdefghij",
        "abcdefghijk",
        "Eight",
        "ice-cream's",
        "New\u{a0}York",
        "room101",
        "Maccabees!",
        "caf\u{e9}",
        "stra\u{df}e",
        "\u{395}\u{3bb}\u{3bb}\u{3ac}\u{3b4}\u{3b1}",
        "\u{1f600}\u{1f600}\u{1f600}",
        SHALOM,
        "\u{5d0}\u{5d1}",
        "\u{5d0}\u{5d1}\u{5d2}",
        "\u{5d0}\u{5d1}\u{5d2}\u{5d3}\u{5d4}\u{5d5}\u{5d6}\u{5d7}\u{5d8}\u{5d9}",
        "\u{5d0}\u{5d1}\u{5d2}\u{5d3}\u{5d4}\u{5d5}\u{5d6}\u{5d7}\u{5d8}\u{5d9}\u{5db}",
        "\u{5e6}\u{5f3}\u{5d9}\u{5e4}\u{5e1}",
        "\u{fb2a}\u{5dc}\u{5d5}\u{5dd}",
        "cat\u{5d0}",
        "cat\u{5d0}1",
    ];
    let languages = [WordLanguage::English, WordLanguage::Hebrew];
    // The language comes from the bank's brief; an unknown code is English.
    let fits = ["en", "he", "fr", ""].map(|language| {
        let answers = ["Menorah", "two words", "menorah", "men-orah", "x", SHALOM, "\u{5e9}\u{5dc}\u{5d5}\u{5dd}", "gelt!"];
        let mut bank = QuestionBank {
            questions: answers
                .iter()
                .enumerate()
                .map(|(n, answer)| Question {
                    id: qid(n + 1),
                    question: String::new(),
                    answer: (*answer).to_owned(),
                    fits: vec![],
                    source_ref: None,
                    audio: None,
                })
                .collect(),
            brief: AssessReviewBrief {
                language: language.to_owned(),
                ..Default::default()
            },
            ..Default::default()
        };
        bank.compute_fits();
        json!({
            "language": language,
            "wordLanguage": bank.word_language(),
            "questions": bank.questions.iter().map(|q| json!({ "answer": q.answer, "fits": q.fits })).collect::<Vec<_>>(),
        })
    });
    json!({
        "MIN_WORDS": MIN_WORDS,
        "MAX_WORDS": MAX_WORDS,
        "MIN_CROSSWORD_ENTRIES": MIN_CROSSWORD_ENTRIES,
        "MIN_GRID_SIZE": MIN_GRID_SIZE,
        "MAX_GRID_SIZE": MAX_GRID_SIZE,
        "SUGGESTION_LENGTH_LIMITS": SUGGESTION_LENGTH_LIMITS,
        "wordLengthLimits": by_name(WordMode::get_list().into_iter().map(|mode| (mode, json!(word_length_limits(mode))))),
        "languages": by_name(languages.map(|language| (language, json!({
            // Of all characters: those a grid leaves out, and those that are a letter of the language.
            "leftOut": code_points(|c| grid_form(c, language).is_empty()),
            "letters": code_points(|c| validate_word_with_limits(c, language, (1, 1)).is_ok()),
            "words": words.map(|word| json!({
                "text": word,
                "gridForm": grid_form(word, language),
                "valid": result(validate_word_with_limits(word, language, SUGGESTION_LENGTH_LIMITS), word_error),
            })),
        })))),
        "fits": fits,
        "lists": list_rows(),
        "wordSearches": word_search_rows(),
        "crosswords": crossword_rows(),
    })
}
