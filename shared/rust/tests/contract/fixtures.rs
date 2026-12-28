//! Golden wire fixtures, built from Rust values. Every quirk class is also pinned to a
//! hand-written JSON literal (`wire_expect`, `input`) so the goldens are not only checked
//! against themselves.

use std::collections::{HashMap, HashSet};
use std::time::Duration;

use chrono::{DateTime, TimeZone, Utc};
use serde::de::DeserializeOwned;
use serde::Serialize;
use serde_json::{json, Value};
use uuid::Uuid;

use shared::domain::additional_resource::{
    AdditionalResourceCreateRequest, AssetIdResource, ResourceContent,
};
use shared::domain::asset::{AssetId, DraftOrLive, PrivacyLevel, UserOrMe};
use shared::domain::billing::{
    AccountIfAuthorized, PlanType, SchoolNameValue, UpdateSchoolAccountRequest,
    UpdateSubscriptionPlansRequest,
};
use shared::domain::image::{ImageFileKind, ImageId};
use shared::domain::jig::assess_review::{DealEntry, QuestionId};
use shared::domain::jig::codes::{
    JigCode, JigCodeResponse, JigPlaySession, JigPlaySessionCardQuiz, JigPlaySessionCardQuizRound,
    JigPlaySessionDigSite, JigPlaySessionDigSiteFind, JigPlaySessionDragDrop,
    JigPlaySessionDragDropItem, JigPlaySessionMatching, JigPlaySessionMatchingCard,
    JigPlaySessionModule, JigPlaySessionSayIt, JigPlaySessionSayItItem, JigPlaySessionTracing,
    JigPlaySessionTracingItem, JigPlaySessionWheel, JigPlaySessionWheelItem,
    JigPlaySessionWordPuzzles, JigPlaySessionWordResult,
};
use shared::domain::jig::{
    AudioEffects, AudioFeedbackPositive, JigAdminData, JigData, JigId, JigPlayerSettings,
    JigRating, JigResponse, TextDirection,
};
use shared::domain::meta::GoogleAddressType;
use shared::domain::module::body::_groups::cards::{self, Card, CardContent, CardPair};
use shared::domain::module::body::_groups::design::{
    EmbedHost, Sticker, Text, Trace, TraceKind, TraceShape, YoutubeEmbed, YoutubeUrl,
};
use shared::domain::module::body::{
    self, alef_bet_wheel, card_quiz, cover, dig_site, drag_drop, embed, find_answer, flashcards,
    html_package, legacy, matching, memory, poster, resource_cover, say_it, shoresh_wheel,
    tapping_board, tracing, video, word_puzzles, Audio, Background, Body, BodyExt, HoverAnimation,
    Image, ModeExt, ModuleAssist, ShowHideAnimation, StepExt, StickerHidden, ThemeId, Transform,
};
use shared::domain::module::{LiteModule, ModuleBody, ModuleId, ModuleKind, StableModuleId};
use shared::domain::session::{CreateSessionResponse, NewSessionResponse, OAuthUserProfile};
use shared::domain::user::{
    PatchProfileRequest, UserBadge, UserId, UserProfile, UserProfileExport, UserScope,
    VerifyResetEmailRequest,
};
use shared::domain::{Base64, CreateResponse, Publish, UpdateNonNullable, UpdateNullable};
use shared::error::{
    AccountError, ApiError, BillingError, ConfigError, EmptyError, MetadataNotFound, ServiceError,
    ServiceKindError,
};
use shared::media::{MediaGroupKind, MediaLibrary};

use super::golden::{
    emit_only, input, input_rejected, wire, wire_expect, Direction, Fixture, Typed,
};

/// Above 2^32: 64-bit counts must survive as JSON numbers.
const BIG: u64 = 4_294_967_296 + 7;

fn id(n: u128) -> Uuid {
    Uuid::from_u128(0x0000_0000_0000_4000_8000_0000_0000_0000 | n)
}

fn at() -> DateTime<Utc> {
    Utc.with_ymd_and_hms(2024, 5, 1, 12, 30, 0)
        .single()
        .expect("valid time")
}

/// Leaf newtypes with private fields are built from their JSON.
fn from_json<T: DeserializeOwned>(v: Value) -> T {
    serde_json::from_value(v).expect("fixture literal")
}

fn audio() -> Audio {
    Audio {
        id: shared::domain::audio::AudioId(id(0xa1)),
        lib: MediaLibrary::User,
    }
}

fn image() -> Image {
    Image {
        id: ImageId(id(0x1a)),
        lib: MediaLibrary::Global,
        kind: ImageFileKind::Gif,
    }
}

fn assist(text: &str) -> ModuleAssist {
    ModuleAssist::new(Some(text.to_owned()), Some(audio()))
}

fn text_sticker() -> Sticker {
    Sticker::Text(Text {
        value: "{\"version\":\"0.1.0\",\"content\":[]}".to_owned(),
        transform: Transform::identity(),
        hover_animation: Some(HoverAnimation::Grow),
        hidden: Some(StickerHidden::OnClick(ShowHideAnimation::FadeInTop)),
        link: None,
        audio: None,
    })
}

fn trace() -> Trace {
    Trace {
        transform: Transform::identity(),
        shape: TraceShape::Rect(0.25, 0.5),
        kind: TraceKind::Correct,
        audio: Some(audio()),
        text: Some("door".into()),
    }
}

/// The module data the editor creates for a mode and theme, with one completed editor step.
fn seeded<B, M, S>(mode: M) -> B
where
    B: BodyExt<M, S>,
    M: ModeExt,
    S: StepExt,
{
    let mut data = B::new_with_mode_and_theme(mode, ThemeId::Chalkboard);
    let first = S::get_list().into_iter().next().expect("a first step");
    data.insert_editor_state_step_completed(first);
    data
}

fn card_pair() -> CardPair {
    CardPair(
        Card {
            audio: Some(audio()),
            card_content: CardContent::Text("shalom".into()),
        },
        Card {
            audio: None,
            card_content: CardContent::Image(Some(image())),
        },
    )
}

fn with_cards(base: &mut cards::BaseContent) {
    base.pairs.push(card_pair());
    base.instructions = assist("Find the pairs");
    base.background = Some(Background::Color(Some(rgb::RGBA8 {
        r: 10,
        g: 20,
        b: 30,
        a: 255,
    })));
}

fn with_design(base: &mut body::_groups::design::BaseContent) {
    base.stickers.push(text_sticker());
    base.instructions = assist("Look closely");
    base.backgrounds.layer_1 = Some(Background::Image(image()));
}

/// A tracing body the editor's own rules accept: a shared alphabet, a range of two letters, one
/// with a font outline and a sound, one over a picture, and no setting at its default.
fn tracing_body() -> tracing::ModuleData {
    let mut data: tracing::ModuleData = seeded(());
    let c = data.content.as_mut().expect("content");
    with_design(&mut c.base);
    c.source = tracing::ItemSource::SharedAlphabet {
        id: shared::domain::tracing_alphabet::TracingAlphabetId(id(0xab)),
        case: tracing::LetterCase::Lower,
    };
    c.selection = tracing::Selection::Range {
        from: "а".into(),
        to: "б".into(),
    };
    let mut first = tracing::TraceItem::new(
        id(0x71a),
        "а",
        vec![
            tracing::Stroke::new("M 600 400 C 450 350 350 500 400 700 Q 500 800 600 700"),
            tracing::Stroke::new("M 600 400 L 600 780"),
        ],
        120.5,
    );
    first.guide = Some(tracing::Guide::Outline(
        "M 380 380 L 620 380 L 620 780 L 380 780 Z".into(),
    ));
    first.audio = Some(audio());
    let mut second = tracing::TraceItem::new(
        id(0x71b),
        "б",
        vec![tracing::Stroke::new("M 650 200 L 400 300 L 400 780")],
        tracing::DEFAULT_LANE_WIDTH,
    );
    second.guide = Some(tracing::Guide::Image(image()));
    c.items = vec![first, second];
    c.play_settings = tracing::PlaySettings {
        passing_score: 85,
        strictness: tracing::Strictness::Strict,
        attempts: tracing::Attempts::Limited(3),
        out_of_order: tracing::OutOfOrder::ContinueLosePoints,
        show_start: false,
        show_score: false,
        student_picks_color: false,
        unlock_cursors: false,
    };
    assert!(data.is_complete(), "a playable tracing activity");
    data
}

/// A crossword (the word search of the same words is stored next to it) the editor's own rules
/// accept: LION did not fit the crossword, one word has a picture and a sound, one a picture and
/// spoken clue, and no setting is at its default.
fn html_package_body() -> html_package::ModuleData {
    let mut data: html_package::ModuleData = seeded(());
    let content = data.content.as_mut().expect("content");
    content.instructions.text = Some("Find the way out".into());
    content.package = Some(html_package::HtmlPackageRef {
        id: serde_json::from_value(json!(id(0x6a))).expect("id"),
        name: "Maze".into(),
    });
    content.upload = Some(serde_json::from_value(json!(id(0x6b))).expect("id"));
    data
}

fn alef_bet_wheel_body() -> alef_bet_wheel::ModuleData {
    use alef_bet_wheel::{
        BalloonSpeed, Mode, PlaySettings, WheelLetter, WheelSound, WheelVowel, WheelWord,
        WheelWordPart,
    };
    let mut data: alef_bet_wheel::ModuleData = seeded(Mode::WordBuilder);
    let c = data.content.as_mut().expect("content");
    let first = WheelSound {
        letter: WheelLetter::Dalet,
        vowel: Some(WheelVowel::Kamatz),
    };
    let last = WheelSound {
        letter: WheelLetter::Gimel,
        vowel: None,
    };
    c.base.instructions = assist("Build each word");
    c.letters = vec![WheelLetter::Dalet, WheelLetter::Gimel];
    c.vowels = vec![WheelVowel::Kamatz];
    c.sounds = vec![first];
    c.words = vec![WheelWord {
        id: id(0x91),
        text: "\u{5d3}\u{5bc}\u{5b8}\u{5d2}".to_owned(),
        meaning: "fish".to_owned(),
        parts: vec![
            WheelWordPart {
                text: "\u{5d3}\u{5bc}\u{5b8}".to_owned(),
                sound: Some(first),
            },
            WheelWordPart {
                text: "\u{5d2}".to_owned(),
                sound: Some(last),
            },
        ],
        image: None,
        audio: None,
    }];
    c.play_settings = PlaySettings {
        tries: Some(3),
        balloon_speed: BalloonSpeed::Slow,
        ..Default::default()
    };
    data
}

/// The teacher changed the starter set: a picture with a recording next to a 3D model with a text.
fn dig_site_body() -> dig_site::ModuleData {
    use dig_site::{
        DigSiteArtifact, DigSiteLandscape, DigSitePeriod, DigSiteStarter, PlaySettings,
    };
    let mut data: dig_site::ModuleData = seeded(());
    let c = data.content.as_mut().expect("content");
    c.instructions = assist("Find everything");
    c.starter = DigSiteStarter::AncientEgypt;
    c.period = DigSitePeriod {
        name: "Ancient Egypt".to_owned(),
        dates: "About 3100 to 30 BCE".to_owned(),
        location: "The Nile valley".to_owned(),
        landscape: DigSiteLandscape::Desert,
    };
    c.artifacts = vec![
        DigSiteArtifact {
            id: id(0xd1),
            name: "Scarab".to_owned(),
            info: "A scarab is a beetle.".to_owned(),
            model: Some("scarab".to_owned()),
            image: None,
            audio: None,
        },
        DigSiteArtifact {
            id: id(0xd2),
            name: "Boat".to_owned(),
            info: String::new(),
            model: None,
            image: Some(image()),
            audio: Some(audio()),
        },
    ];
    c.play_settings = PlaySettings {
        grid_size: 3,
        artifacts_per_round: 2,
        listen_to_end: false,
        show_text: false,
    };
    assert!(data.is_complete(), "a dig that students can play");
    data
}

/// A word with a recording next to one that the teacher only typed, and no setting at its default.
fn say_it_body() -> say_it::ModuleData {
    use say_it::{PlaySettings, SayItItem, SayItPronunciation, SayItUnit};
    let mut data: say_it::ModuleData = seeded(());
    let c = data.content.as_mut().expect("content");
    c.backgrounds.layer_1 = Some(Background::Color(None));
    c.backgrounds.layer_2 = Some(Background::Image(image()));
    c.instructions = assist("Listen and say it");
    c.passed = assist("Yes!");
    c.not_yet = assist("Once more");
    c.unit = SayItUnit::Sentences;
    c.pronunciation = SayItPronunciation::Ashkenazi;
    c.items = vec![
        SayItItem {
            id: id(0x5a1),
            text: "שַׁבָּת שָׁלוֹם".to_owned(),
            transliteration: "Shabbos sholom".to_owned(),
            audio: Some(audio()),
        },
        SayItItem {
            id: id(0x5a2),
            text: "Good morning".to_owned(),
            transliteration: String::new(),
            audio: None,
        },
    ];
    c.play_settings = PlaySettings {
        tries: 1,
        pass_mark: None,
        counts_in_score: false,
    };
    assert!(data.is_complete(), "something that students can say");
    data
}

fn shoresh_wheel_body() -> shoresh_wheel::ModuleData {
    use shoresh_wheel::{Binyan, Mode, Tense};
    let mut data: shoresh_wheel::ModuleData = seeded(Mode::MakeTheVerb);
    let c = data.content.as_mut().expect("content");
    c.base.instructions = assist("Make each verb");
    c.roots = vec!["\u{5db}\u{5ea}\u{5d1}".to_owned()];
    c.binyanim = vec![Binyan::Paal, Binyan::Hifil];
    c.tenses = vec![Tense::Past, Tense::ActionNoun];
    data
}

fn word_puzzles_body() -> word_puzzles::ModuleData {
    use word_puzzles::{
        AgeBand, CheckAnswers, Clue, CrosswordEntry, CrosswordInput, CrosswordLayout, Direction,
        Directions, GridSize, Mode, Origin, Placement, PlaySettings, Timer, Topic, WordItem,
        WordLanguage, WordListShows, WordSearchLayout,
    };
    let [tiger, lion, zebra, bear, ant] = [0xb1, 0xb2, 0xb3, 0xb4, 0xb5].map(id);
    let word = |id, text: &str, origin, clue: &str| WordItem {
        clue: Clue {
            text: clue.into(),
            origin,
            image: None,
            audio: None,
        },
        ..WordItem::new(id, text, origin)
    };
    let mut data: word_puzzles::ModuleData = seeded(Mode::Crossword);
    let c = data.content.as_mut().expect("content");
    c.base.instructions = assist("Solve the Animals crossword");
    c.topic = Topic {
        text: "Animals".into(),
        age: AgeBand::Ages10To13,
        language: WordLanguage::English,
        clue_language: None,
    };
    c.words = vec![
        word(tiger, "Tiger", Origin::Suggested, "A big striped cat"),
        word(lion, "Lion", Origin::Suggested, "It has a mane"),
        word(zebra, "Zebra", Origin::Teacher, "A striped horse"),
        word(bear, "Bear", Origin::Teacher, "It sleeps all winter"),
        word(ant, "Ant", Origin::Teacher, ""),
    ];
    c.words[0].image = Some(image());
    c.words[0].audio = Some(audio());
    c.words[4].clue.image = Some(image());
    c.words[4].clue.audio = Some(audio());
    let grid = [
        "LIONMKPT", "ZDSUHCWI", "FEVYOJLG", "MKBSNDUE", "HCTRFVYR", "ONPDAKMS", "AUHLCWFV",
        "YSDJRAEB",
    ];
    let place = |word_id, row, col, dir| Placement {
        word_id,
        row,
        col,
        dir,
    };
    c.word_search = Some(WordSearchLayout {
        size: 8,
        cells: grid
            .iter()
            .flat_map(|row| row.chars().map(String::from))
            .collect(),
        placements: vec![
            place(tiger, 0, 7, Direction::Down),
            place(lion, 0, 0, Direction::Across),
            place(zebra, 1, 0, Direction::DiagonalDown),
            place(bear, 7, 7, Direction::AcrossBack),
            place(ant, 6, 0, Direction::DiagonalUp),
        ],
        seed: 3_735_928_559,
        grid_size: GridSize::Fixed(8),
    });
    let entry = |word_id, row, col, across, number| CrosswordEntry {
        word_id,
        row,
        col,
        across,
        number,
    };
    c.crossword = Some(CrosswordLayout {
        rows: 6,
        cols: 5,
        entries: vec![
            entry(ant, 0, 0, false, 1),
            entry(zebra, 1, 3, false, 2),
            entry(tiger, 2, 0, true, 3),
            entry(bear, 5, 1, true, 4),
        ],
        unplaced: vec![lion],
        seed: 42,
    });
    c.play_settings = PlaySettings {
        directions: Directions {
            across: true,
            down: true,
            diagonal: true,
            backwards: true,
        },
        word_list_shows: WordListShows::Pictures,
        timer: Timer::CountDown { seconds: 240 },
        hints: false,
        play_word_sound: false,
        show_score: false,
        crossword_input: CrosswordInput::LetterTiles,
        check_answers: CheckAnswers::AsTheyType,
    };
    assert!(c.is_complete(), "a playable crossword");
    let search = word_puzzles::Content {
        mode: Mode::WordSearch,
        ..c.clone()
    };
    assert!(search.is_complete(), "a playable word search");
    data
}

/// One non-trivial body per kind: (fixture name, body, the externally tagged key it must use).
fn bodies() -> Vec<(&'static str, Body, &'static str)> {
    let mut memory: memory::ModuleData = seeded(cards::Mode::Duplicate);
    with_cards(&mut memory.content.as_mut().expect("content").base);
    let mut matching: matching::ModuleData = seeded(cards::Mode::WordsAndImages);
    with_cards(&mut matching.content.as_mut().expect("content").base);
    let mut flashcards: flashcards::ModuleData = seeded(cards::Mode::Translate);
    with_cards(&mut flashcards.content.as_mut().expect("content").base);
    let mut card_quiz: card_quiz::ModuleData = seeded(cards::Mode::Riddles);
    with_cards(&mut card_quiz.content.as_mut().expect("content").base);
    let mut poster: poster::ModuleData = seeded(poster::Mode::default());
    with_design(&mut poster.content.as_mut().expect("content").base);
    let mut video: video::ModuleData = seeded(video::Mode::default());
    {
        let c = video.content.as_mut().expect("content");
        with_design(&mut c.base);
        c.base
            .stickers
            .push(Sticker::Embed(body::_groups::design::Embed {
                host: EmbedHost::Youtube(YoutubeEmbed::new(YoutubeUrl("dQw4w9WgXcQ".into()))),
                transform: Transform::identity(),
            }));
    }
    let mut embed: embed::ModuleData = seeded(embed::Mode::default());
    with_design(&mut embed.content.as_mut().expect("content").base);
    let mut tapping: tapping_board::ModuleData = seeded(tapping_board::Mode::default());
    {
        let c = tapping.content.as_mut().expect("content");
        with_design(&mut c.base);
        c.traces.push(trace());
    }
    let mut drag: drag_drop::ModuleData = seeded(drag_drop::Mode::default());
    {
        let c = drag.content.as_mut().expect("content");
        c.instructions = assist("Drag the words");
        c.items.push(drag_drop::Item {
            sticker: text_sticker(),
            kind: drag_drop::ItemKind::Interactive(drag_drop::Interactive {
                audio: Some(audio()),
                target_transform: Some(Transform::identity()),
            }),
        });
        c.target_areas
            .push(drag_drop::TargetArea { trace: trace() });
    }
    let mut cover: cover::ModuleData = seeded(());
    with_design(&mut cover.content.as_mut().expect("content").base);
    let mut resource_cover: resource_cover::ModuleData = seeded(());
    with_design(&mut resource_cover.content.as_mut().expect("content").base);
    let mut find: find_answer::ModuleData = seeded(find_answer::Mode::default());
    {
        let c = find.content.as_mut().expect("content");
        with_design(&mut c.base);
        c.questions.push(find_answer::Question {
            title: "Q1".into(),
            question_text: "Where is the door?".into(),
            question_audio: Some(audio()),
            incorrect_audio: None,
            correct_audio: None,
            traces: vec![trace()],
        });
    }
    let legacy = legacy::ModuleData {
        game_id: "web-stories-1".into(),
        slide_id: "0".into(),
    };
    vec![
        ("body-memory", Body::MemoryGame(memory), "memoryGame"),
        ("body-matching", Body::Matching(matching), "matching"),
        (
            "body-flashcards",
            Body::Flashcards(flashcards),
            "flashcards",
        ),
        ("body-card-quiz", Body::CardQuiz(card_quiz), "cardQuiz"),
        ("body-poster", Body::Poster(poster), "poster"),
        ("body-video", Body::Video(video), "video"),
        ("body-embed", Body::Embed(embed), "embed"),
        (
            "body-tapping-board",
            Body::TappingBoard(tapping),
            "tappingBoard",
        ),
        ("body-drag-drop", Body::DragDrop(drag), "dragDrop"),
        ("body-cover", Body::Cover(cover), "cover"),
        (
            "body-resource-cover",
            Body::ResourceCover(resource_cover),
            "resourceCover",
        ),
        ("body-find-answer", Body::FindAnswer(find), "findAnswer"),
        ("body-tracing", Body::Tracing(tracing_body()), "tracing"),
        (
            "body-word-puzzles",
            Body::WordPuzzles(word_puzzles_body()),
            "wordPuzzles",
        ),
        (
            "body-html-package",
            Body::HtmlPackage(html_package_body()),
            "htmlPackage",
        ),
        (
            "body-alef-bet-wheel",
            Body::AlefBetWheel(alef_bet_wheel_body()),
            "alefBetWheel",
        ),
        (
            "body-shoresh-wheel",
            Body::ShoreshWheel(shoresh_wheel_body()),
            "shoreshWheel",
        ),
        ("body-dig-site", Body::DigSite(dig_site_body()), "digSite"),
        ("body-say-it", Body::SayIt(say_it_body()), "sayIt"),
        ("body-legacy", Body::Legacy(legacy), "legacy"),
    ]
}

/// The API form (externally tagged Body) plus what `jig_data_module.contents` stores: only the
/// inner ModuleData, next to `kind`.
fn module_fixtures() -> Vec<Fixture> {
    let mut out = Vec::new();
    let mut kinds = Vec::new();
    for (name, body, tag) in bodies() {
        let f = wire(name, &body);
        let keys: Vec<&String> = f.value.as_object().expect("tagged object").keys().collect();
        assert_eq!(keys, [tag], "{name}: Body tag");
        let (kind, stored) = ModuleBody::map_module_contents(&body).expect("map_module_contents");
        assert_eq!(
            stored, f.value[tag],
            "{name}: stored contents are the inner ModuleData"
        );
        let back = ModuleBody::transform_response_kind(stored.clone(), kind)
            .expect("transform_response_kind");
        assert_eq!(
            serde_json::to_value(&back).expect("json"),
            f.value,
            "{name}: stored -> API body"
        );
        kinds.push(kind);
        let stored_name = name.replacen("body-", "stored-", 1);
        out.push(stored_fixture(&stored_name, &body));
        out.push(f);
    }
    assert_eq!(kinds.len(), 20, "every Body variant");
    out
}

fn stored_fixture(name: &str, body: &Body) -> Fixture {
    match body {
        Body::MemoryGame(d) => wire(name, d),
        Body::Matching(d) => wire(name, d),
        Body::Flashcards(d) => wire(name, d),
        Body::CardQuiz(d) => wire(name, d),
        Body::Poster(d) => wire(name, d),
        Body::Video(d) => wire(name, d),
        Body::Embed(d) => wire(name, d),
        Body::TappingBoard(d) => wire(name, d),
        Body::DragDrop(d) => wire(name, d),
        Body::Cover(d) => wire(name, d),
        Body::ResourceCover(d) => wire(name, d),
        Body::FindAnswer(d) => wire(name, d),
        Body::Legacy(d) => wire(name, d),
        Body::Tracing(d) => wire(name, d),
        Body::WordPuzzles(d) => wire(name, d),
        Body::HtmlPackage(d) => wire(name, d),
        Body::AlefBetWheel(d) => wire(name, d),
        Body::ShoreshWheel(d) => wire(name, d),
        Body::DigSite(d) => wire(name, d),
        Body::SayIt(d) => wire(name, d),
        other => panic!("unexpected body {other:?}"),
    }
}

fn repr_enums() -> Vec<Fixture> {
    vec![
        wire_expect(
            "module-kind-tapping-board",
            &ModuleKind::TappingBoard,
            json!("TappingBoard"),
        ),
        wire_expect("module-kind-memory", &ModuleKind::Memory, json!("Memory")),
        wire_expect("jig-rating", &JigRating::Two, json!("two")),
        wire_expect(
            "cards-mode",
            &cards::Mode::WordsAndImages,
            json!("WordsAndImages"),
        ),
        wire_expect("theme-id", &ThemeId::HebrewReading, json!("HebrewReading")),
    ]
}

fn errors() -> Vec<Fixture> {
    let internal = || shared::error::TransientError::Missing;
    vec![
        wire_expect(
            "service-error-internal",
            &ServiceError::InternalServerError(internal()),
            json!("InternalServerError"),
        ),
        wire_expect(
            "service-error-disabled",
            &ServiceError::DisabledService(ServiceKindError::Algolia),
            json!({ "DisabledService": "Algolia" }),
        ),
        wire_expect(
            "service-error-forbidden",
            &ServiceError::Forbidden,
            json!("Forbidden"),
        ),
        wire_expect(
            "service-error-not-found",
            &ServiceError::ResourceNotFound,
            json!("ResourceNotFound"),
        ),
        wire_expect(
            "account-error-internal",
            &AccountError::InternalServerError(internal()),
            json!("InternalServerError"),
        ),
        wire_expect(
            "account-error-service",
            &AccountError::Service(ServiceError::Forbidden),
            json!({ "Service": "Forbidden" }),
        ),
        wire_expect(
            "account-error-stripe",
            &AccountError::Stripe(shared::error::TransientError::Missing),
            json!("Stripe"),
        ),
        wire_expect(
            "account-error-user-has-account",
            &AccountError::UserHasAccount,
            json!("UserHasAccount"),
        ),
        wire_expect(
            "account-error-school-name-exists",
            &AccountError::SchoolNameExists(from_json(json!("Hillel"))),
            json!({ "SchoolNameExists": "Hillel" }),
        ),
        wire_expect(
            "account-error-school-exists",
            &AccountError::SchoolExists(shared::domain::billing::SchoolNameId(id(0x5c))),
            json!({ "SchoolExists": id(0x5c) }),
        ),
        wire_expect(
            "account-error-not-found",
            &AccountError::NotFound("school".into()),
            json!({ "NotFound": "school" }),
        ),
        wire_expect(
            "account-error-forbidden",
            &AccountError::Forbidden,
            json!("Forbidden"),
        ),
        wire_expect(
            "account-error-bad-request",
            &AccountError::BadRequest("bad".into()),
            json!({ "BadRequest": "bad" }),
        ),
        wire_expect(
            "billing-error-internal",
            &BillingError::InternalServerError(internal()),
            json!("InternalServerError"),
        ),
        wire_expect(
            "billing-error-service",
            &BillingError::Service(ServiceError::DisabledService(ServiceKindError::Stripe)),
            json!({ "Service": { "DisabledService": "Stripe" } }),
        ),
        wire_expect(
            "billing-error-stripe",
            &BillingError::Stripe(shared::error::TransientError::Missing),
            json!("Stripe"),
        ),
        wire_expect(
            "billing-error-not-found",
            &BillingError::NotFound("plan".into()),
            json!({ "NotFound": "plan" }),
        ),
        wire_expect(
            "billing-error-missing-stripe-signature",
            &BillingError::MissingStripeSignature,
            json!("MissingStripeSignature"),
        ),
        wire_expect(
            "billing-error-invalid-setup-intent-id",
            &BillingError::InvalidSetupIntentId,
            json!("InvalidSetupIntentId"),
        ),
        wire_expect(
            "billing-error-no-active-subscription",
            &BillingError::NoActiveSubscription,
            json!("NoActiveSubscription"),
        ),
        wire_expect(
            "billing-error-subscription-not-paused",
            &BillingError::SubscriptionNotPaused,
            json!("SubscriptionNotPaused"),
        ),
        wire_expect(
            "billing-error-no-canceled-subscription",
            &BillingError::NoCanceledSubscription,
            json!("NoCanceledSubscription"),
        ),
        wire_expect(
            "billing-error-subscription-exists",
            &BillingError::SubscriptionExists,
            json!("SubscriptionExists"),
        ),
        wire_expect(
            "billing-error-school-not-found",
            &BillingError::SchoolNotFound,
            json!("SchoolNotFound"),
        ),
        wire_expect(
            "billing-error-incorrect-plan-type",
            &BillingError::IncorrectPlanType {
                expected: shared::domain::billing::AccountType::School,
                found: shared::domain::billing::SubscriptionType::Individual,
            },
            json!({ "IncorrectPlanType": { "expected": "School", "found": "Individual" } }),
        ),
        wire_expect(
            "config-error-json",
            &config_error("JsonPayloadError"),
            json!({ "JsonPayloadError": {} }),
        ),
        wire_expect(
            "config-error-query",
            &config_error("QueryPayloadError"),
            json!({ "QueryPayloadError": {} }),
        ),
        wire_expect(
            "config-error-path",
            &config_error("PathError"),
            json!({ "PathError": {} }),
        ),
        wire_expect(
            "metadata-not-found",
            &MetadataNotFound {
                id: Some(id(0x3e)),
                index: Some(4),
                kind: shared::domain::meta::MetaKind::AgeRange,
                media_group_kind: Some(MediaGroupKind::Image),
            },
            json!({ "id": id(0x3e), "index": 4, "kind": "AgeRange", "media_group_kind": { "media_kind": "image" } }),
        ),
        wire_expect("empty-error", &EmptyError {}, json!({})),
        wire_expect(
            "api-error-config",
            &ApiError::<ServiceError>::ConfigError(config_error("PathError")),
            json!({ "PathError": {} }),
        ),
        // untagged: EmptyError reads any object, so with Err = EmptyError a ConfigError body is
        // read as the endpoint error, never as ConfigError
        input::<ApiError<EmptyError>>(
            "api-error-empty-swallows-config",
            Direction::Input,
            json!({ "PathError": {} }),
            "ApiError<EmptyError>",
            json!({}),
        ),
        wire_expect(
            "api-error-service",
            &ApiError::ApiError(ServiceError::Forbidden),
            json!("Forbidden"),
        ),
        // the legacy `error::*` handlers answer {"message": ..}; untagged ApiError<EmptyError> reads any object
        input::<ApiError<EmptyError>>(
            "api-error-legacy-message",
            Direction::Input,
            json!({ "message": "Route not found" }),
            "ApiError<EmptyError>",
            json!({}),
        ),
    ]
}

/// ConfigError variants carry a backend-only skipped `source`; built from JSON so this compiles
/// without naming actix error types.
fn config_error(variant: &str) -> ConfigError {
    from_json(json!({ variant: {} }))
}

/// Fields whose wire form depends on the `backend` feature: the backend form (exported) and what
/// a wasm-built client produced, which the backend form must read.
fn feature_dependent() -> Vec<Fixture> {
    vec![
        wire_expect(
            "module-assist-backend",
            &assist("Hello"),
            json!({ "text": "Hello", "audio": { "id": id(0xa1), "lib": "User" } }),
        ),
        input::<ModuleAssist>(
            "module-assist-wasm-client",
            Direction::WasmClientSent,
            json!({ "text": "Hello", "audio": null, "always_show": true }),
            "ModuleAssist & { always_show: boolean }",
            json!({ "text": "Hello", "audio": null }),
        ),
        // without `backend` the variant is `Stripe()`: a wasm build writes {"Stripe": []} and reads
        // only that, while the backend writes "Stripe" (account-error-stripe); neither reads the other
        input_rejected::<AccountError>(
            "account-error-stripe-wasm",
            Direction::WasmClientSent,
            json!({ "Stripe": [] }),
            "{ Stripe: [] }",
        ),
        input_rejected::<BillingError>(
            "billing-error-stripe-wasm",
            Direction::WasmClientSent,
            json!({ "Stripe": [] }),
            "{ Stripe: [] }",
        ),
        input::<ConfigError>(
            "config-error-json-wasm",
            Direction::WasmClientSent,
            json!({ "JsonPayloadError": {} }),
            "ConfigError",
            json!({ "JsonPayloadError": {} }),
        ),
    ]
}

fn tri_state() -> Vec<Fixture> {
    let keep = UpdateSchoolAccountRequest::default();
    let unset = UpdateSchoolAccountRequest {
        description: UpdateNullable::Unset,
        profile_image: UpdateNullable::Unset,
        ..Default::default()
    };
    let change = UpdateSchoolAccountRequest {
        email: UpdateNonNullable::Change("office@example.org".into()),
        description: UpdateNullable::Change("A school".into()),
        profile_image: UpdateNullable::Change(ImageId(id(0x1b))),
        ..Default::default()
    };
    let patch_keep = PatchProfileRequest::default();
    let patch_unset = PatchProfileRequest {
        organization: Some(None),
        profile_image: Some(None),
        ..Default::default()
    };
    let patch_change = PatchProfileRequest {
        organization: Some(Some("Hillel".into())),
        profile_image: Some(Some(ImageId(id(0x1b)))),
        ..Default::default()
    };
    vec![
        wire_expect("tri-state-update-absent", &keep, json!({})),
        wire_expect(
            "tri-state-update-null",
            &unset,
            json!({ "description": null, "profile_image": null }),
        ),
        wire_expect(
            "tri-state-update-value",
            &change,
            json!({ "email": "office@example.org", "description": "A school", "profile_image": id(0x1b) }),
        ),
        wire_expect("tri-state-option-option-absent", &patch_keep, json!({})),
        wire_expect(
            "tri-state-option-option-null",
            &patch_unset,
            json!({ "organization": null, "profile_image": null }),
        ),
        wire_expect(
            "tri-state-option-option-value",
            &patch_change,
            json!({ "organization": "Hillel", "profile_image": id(0x1b) }),
        ),
    ]
}

fn custom_serde() -> Vec<Fixture> {
    vec![
        wire_expect("user-or-me-me", &UserOrMe::Me, json!("me")),
        wire_expect(
            "user-or-me-user",
            &UserOrMe::User(UserId(id(0x0e))),
            json!(id(0x0e)),
        ),
        wire_expect(
            "card",
            &card_pair().0,
            json!({ "audio": { "id": id(0xa1), "lib": "User" }, "card_content": { "Text": "shalom" } }),
        ),
        input::<Card>(
            "card-legacy-input",
            Direction::Input,
            json!({ "Text": "shalom" }),
            "CardContent",
            json!({ "audio": null, "card_content": { "Text": "shalom" } }),
        ),
        wire_expect(
            "school-name-value",
            &from_json::<SchoolNameValue>(json!("Hillel Day School")),
            json!("Hillel Day School"),
        ),
        wire_expect(
            "create-response",
            &CreateResponse {
                id: JigId(id(0x01)),
            },
            json!({ "id": id(0x01) }),
        ),
    ]
}

/// `Base64<T>` writes base64 but reads the plain string (its Deserialize does not decode).
fn base64_fixtures() -> Vec<Fixture> {
    let value = Base64("https://example.org/a.png".to_owned());
    vec![
        emit_only(
            "base64",
            &value,
            json!("aHR0cHM6Ly9leGFtcGxlLm9yZy9hLnBuZw=="),
        ),
        input::<Base64<String>>(
            "base64-reads-plain-string",
            Direction::Input,
            json!("https://example.org/a.png"),
            "Base64",
            json!("aHR0cHM6Ly9leGFtcGxlLm9yZy9hLnBuZw=="),
        ),
    ]
}

fn flatten_and_untagged() -> Vec<Fixture> {
    let create = AdditionalResourceCreateRequest {
        asset_id: AssetId::JigId(JigId(id(0x01))),
        display_name: "Worksheet".into(),
        resource_type_id: shared::domain::meta::ResourceTypeId(id(0x70)),
        resource_content: ResourceContent::Link(
            url::Url::parse("https://example.org/w.pdf").expect("url"),
        ),
    };
    let mut plans = HashMap::new();
    plans.insert(
        PlanType::IndividualProMonthly,
        from_json(json!("price_123")),
    );
    vec![
        wire_expect(
            "flatten-asset-id",
            &create,
            json!({ "jigId": id(0x01), "displayName": "Worksheet", "resourceTypeId": id(0x70), "link": "https://example.org/w.pdf" }),
        ),
        wire_expect(
            "flatten-optional-asset-id-some",
            &AssetIdResource {
                asset_id: Some(AssetId::CourseId(shared::domain::course::CourseId(id(
                    0x0c,
                )))),
            },
            json!({ "courseId": id(0x0c) }),
        ),
        wire_expect(
            "flatten-optional-asset-id-none",
            &AssetIdResource { asset_id: None },
            json!({}),
        ),
        wire_expect(
            "flatten-session-register",
            &CreateSessionResponse::Register {
                response: NewSessionResponse {
                    csrf: "csrf-token".into(),
                },
                oauth_profile: Some(OAuthUserProfile {
                    email: "a@example.org".into(),
                    name: Some("A B".into()),
                    profile_picture: None,
                    given_name: Some("A".into()),
                    family_name: Some("B".into()),
                    locale: None,
                }),
                needs_email_verification: true,
            },
            json!({ "register": { "csrf": "csrf-token", "oauth_profile": { "email": "a@example.org", "name": "A B", "profilePicture": null, "givenName": "A", "familyName": "B", "locale": null }, "needs_email_verification": true } }),
        ),
        wire_expect(
            "session-login",
            &CreateSessionResponse::Login(NewSessionResponse {
                csrf: "csrf-token".into(),
            }),
            json!({ "login": { "csrf": "csrf-token" } }),
        ),
        wire_expect(
            "flatten-plans-map",
            &UpdateSubscriptionPlansRequest { plans },
            json!({ "individual-pro-monthly": "price_123" }),
        ),
        wire_expect(
            "untagged-verify-reset-email-verify",
            &VerifyResetEmailRequest::Verify {
                paseto_token: "tok".into(),
                force_logout: true,
            },
            json!({ "pasetoToken": "tok", "forceLogout": true }),
        ),
        wire_expect(
            "untagged-verify-reset-email-resend",
            &VerifyResetEmailRequest::Resend {
                paseto_token: "tok".into(),
            },
            json!({ "pasetoToken": "tok" }),
        ),
        wire_expect(
            "untagged-account-unauthorized",
            &AccountIfAuthorized::Unauthorized,
            json!(null),
        ),
        wire_expect(
            "untagged-google-address-other",
            &GoogleAddressType::Other("colloquial_area".into()),
            json!("colloquial_area"),
        ),
        wire_expect(
            "google-address-level-1",
            &GoogleAddressType::AdministrativeAreaLevel1,
            json!("administrative_area_level_1"),
        ),
        wire_expect(
            "internally-tagged-media-group-kind",
            &MediaGroupKind::Pdf,
            json!({ "media_kind": "pdf" }),
        ),
        wire_expect(
            "duration-publish-in",
            &Publish::In(Duration::new(90, 5)),
            json!({ "In": { "secs": 90, "nanos": 5 } }),
        ),
        wire_expect(
            "publish-at",
            &Publish::At(at()),
            json!({ "At": "2024-05-01T12:30:00Z" }),
        ),
        wire_expect("text-direction", &TextDirection::RightToLeft, json!("rtl")),
    ]
}

fn aliases() -> Vec<Fixture> {
    vec![input::<Vec<TraceShape>>(
        "design-aliases-input",
        Direction::Input,
        json!([{ "rect": [1.0, 2.0] }, { "ellipse": [1.0, 2.0] }, { "path": [[0.0, 1.0]] }, { "pathCommands": [[{ "MoveTo": [0.0, 0.0] }, true]] }]),
        "Array<{ rect: [number, number] } | { ellipse: [number, number] } | { path: Array<[number, number]> } | { pathCommands: Array<[PathCommand, boolean]> }>",
        json!([{ "Rect": [1.0, 2.0] }, { "Ellipse": [1.0, 2.0] }, { "Path": [[0.0, 1.0]] }, { "PathCommands": [[{ "MoveTo": [0.0, 0.0] }, true]] }]),
    )]
    .into_iter()
    .chain([
        input::<Vec<TraceKind>>("design-trace-kind-aliases-input", Direction::Input, json!(["wrong", "correct", "regular"]), "Array<\"wrong\" | \"correct\" | \"regular\">", json!(["Wrong", "Correct", "Regular"])),
        input::<Vec<Sticker>>(
            "design-sticker-aliases-input",
            Direction::Input,
            json!([{ "text": { "value": "x", "transform": { "translation": [0.0, 0.0, 0.0], "rotation": [0.0, 0.0, 0.0, 1.0], "scale": [1.0, 1.0, 1.0], "origin": [0.0, 0.0, 0.0] }, "hover_animation": null, "hidden": null } }]),
            "Array<{ text: Text }>",
            json!([{ "Text": { "value": "x", "transform": { "translation": [0.0, 0.0, 0.0], "rotation": [0.0, 0.0, 0.0, 1.0], "scale": [1.0, 1.0, 1.0], "origin": [0.0, 0.0, 0.0] }, "hover_animation": null, "hidden": null } }]),
        ),
        input::<EmbedHost>(
            "design-embed-host-alias-input",
            Direction::Input,
            json!({ "youtube": { "url": "dQw4w9WgXcQ", "start_at": null, "end_at": null, "captions": false, "muted": false, "autoplay": false, "done_action": null } }),
            "{ youtube: YoutubeEmbed }",
            json!({ "Youtube": { "url": "dQw4w9WgXcQ", "start_at": null, "end_at": null, "captions": false, "muted": false, "autoplay": false, "done_action": null } }),
        ),
    ])
    .collect()
}

/// An Assess & Review play (a seed, a deal, question ids on the records) that also holds the
/// records of the unscored and scored kinds outside it.
fn play_session() -> JigPlaySession {
    let mut items = HashMap::new();
    items.insert(BIG as usize, JigPlaySessionDragDropItem { failed_tries: 2 });
    let mut visited = HashSet::new();
    visited.insert(StableModuleId(id(0x5a)));
    let mut round = HashMap::new();
    round.insert(
        3,
        JigPlaySessionMatchingCard {
            failed_tries: 1,
            question_id: Some(QuestionId(id(0x9e2))),
        },
    );
    JigPlaySession {
        modules: vec![
            JigPlaySessionModule::DragDrop(JigPlaySessionDragDrop {
                stable_module_id: StableModuleId(id(0x5a)),
                items,
            }),
            JigPlaySessionModule::CardQuiz(JigPlaySessionCardQuiz {
                stable_module_id: StableModuleId(id(0x5b)),
                rounds: vec![JigPlaySessionCardQuizRound {
                    card_index: BIG as usize,
                    failed_tries: 1,
                    question_id: Some(QuestionId(id(0x9e1))),
                }],
            }),
            JigPlaySessionModule::Matching(JigPlaySessionMatching {
                stable_module_id: StableModuleId(id(0x5c)),
                rounds: vec![round],
            }),
            JigPlaySessionModule::Tracing(JigPlaySessionTracing {
                stable_module_id: StableModuleId(id(0x5d)),
                items: vec![
                    JigPlaySessionTracingItem {
                        item_id: id(0x71a),
                        best_score: Some(92),
                        tries: 3,
                    },
                    JigPlaySessionTracingItem {
                        item_id: id(0x71b),
                        best_score: None,
                        tries: 0,
                    },
                ],
            }),
            JigPlaySessionModule::WordPuzzles(JigPlaySessionWordPuzzles {
                stable_module_id: StableModuleId(id(0x5e)),
                best_score: Some(63),
                words_total: 2,
                best_words_found: 1,
                hints_used_on_best: 1,
                best_words: vec![
                    JigPlaySessionWordResult {
                        word_id: id(0x9e3),
                        found: true,
                        hinted: true,
                    },
                    JigPlaySessionWordResult {
                        word_id: id(0x9e4),
                        found: false,
                        hinted: false,
                    },
                ],
            }),
            JigPlaySessionModule::Wheel(JigPlaySessionWheel {
                stable_module_id: StableModuleId(id(0x60)),
                items: vec![JigPlaySessionWheelItem {
                    label: "\u{5d1}\u{5bc}\u{5b8} · ba".to_owned(),
                    points: 1,
                    max_points: 2,
                    mistakes: 1,
                }],
            }),
            JigPlaySessionModule::DigSite(JigPlaySessionDigSite {
                stable_module_id: StableModuleId(id(0x61)),
                finds: vec![
                    JigPlaySessionDigSiteFind {
                        artifact_id: id(0xd1),
                        name: "Scarab".to_owned(),
                        uncovered: true,
                        collected: true,
                        heard_to_end: None,
                    },
                    JigPlaySessionDigSiteFind {
                        artifact_id: id(0xd2),
                        name: "Boat".to_owned(),
                        uncovered: true,
                        collected: false,
                        heard_to_end: Some(false),
                    },
                ],
                empty_squares: 3,
            }),
            JigPlaySessionModule::SayIt(JigPlaySessionSayIt {
                stable_module_id: StableModuleId(id(0x62)),
                counts_in_score: true,
                items: vec![
                    JigPlaySessionSayItItem {
                        item_id: id(0x5a1),
                        text: "שָׁלוֹם".to_owned(),
                        best_score: Some(82),
                        tries: 2,
                        skipped: false,
                    },
                    JigPlaySessionSayItItem {
                        item_id: id(0x5a2),
                        text: "Good morning".to_owned(),
                        best_score: None,
                        tries: 0,
                        skipped: true,
                    },
                ],
            }),
        ],
        visited,
        seed: Some(3_735_928_559),
        deal: vec![
            DealEntry {
                stable_module_id: StableModuleId(id(0x5b)),
                question_ids: vec![QuestionId(id(0x9e1)), QuestionId(id(0x9e5))],
            },
            DealEntry {
                stable_module_id: StableModuleId(id(0x5f)),
                question_ids: vec![],
            },
        ],
    }
}

fn domain_responses() -> Vec<Fixture> {
    let settings = JigPlayerSettings {
        direction: TextDirection::LeftToRight,
        scoring: true,
        drag_assist: false,
    };
    let mut effects = AudioEffects::default();
    effects
        .feedback_positive
        .insert(AudioFeedbackPositive::Ting);
    let mut translated = HashMap::new();
    translated.insert("he".to_owned(), "שלום".to_owned());
    let jig = JigResponse {
        id: JigId(id(0x01)),
        published_at: Some(at()),
        creator_id: Some(UserId(id(0x0e))),
        author_id: Some(UserId(id(0x0e))),
        author_name: Some("Teacher".into()),
        likes: BIG as i64,
        plays: BIG as i64 + 1,
        live_up_to_date: true,
        jig_data: JigData {
            created_at: at(),
            last_edited: None,
            draft_or_live: DraftOrLive::Live,
            display_name: "Aleph Bet".into(),
            modules: vec![LiteModule {
                id: ModuleId(id(0x2a)),
                stable_id: StableModuleId(id(0x5a)),
                kind: ModuleKind::Memory,
                is_complete: true,
            }],
            age_ranges: vec![shared::domain::meta::AgeRangeId(id(0x71))],
            affiliations: vec![],
            language: "he".into(),
            categories: vec![],
            additional_resources: vec![],
            description: "Letters".into(),
            default_player_settings: settings.clone(),
            theme: ThemeId::Chalkboard,
            audio_background: None,
            audio_effects: effects,
            privacy_level: PrivacyLevel::Public,
            locked: false,
            other_keywords: String::new(),
            translated_keywords: String::new(),
            translated_description: translated,
            assess_review: None,
        },
        is_liked: false,
        admin_data: JigAdminData {
            rating: Some(JigRating::Three),
            blocked: false,
            curated: true,
            premium: false,
            requires_signature: false,
        },
        max_score: 10,
        share_url: "https://jigzi.org/jig/play/x".into(),
        student_share_url: String::new(),
        snippet: None,
        matched_activity: None,
    };
    let profile = UserProfile {
        id: UserId(id(0x0e)),
        username: "teacher".into(),
        email: "t@example.org".into(),
        is_oauth: false,
        given_name: "Te".into(),
        family_name: "Acher".into(),
        profile_image: None,
        language_app: "en".into(),
        language_emails: "en".into(),
        languages_spoken: vec!["en".into(), "he".into()],
        opt_into_edu_resources: true,
        over_18: true,
        timezone: chrono_tz::Asia::Jerusalem,
        bio: String::new(),
        badge: Some(UserBadge::MasterTeacher),
        location_public: false,
        organization_public: false,
        persona_public: false,
        languages_spoken_public: false,
        bio_public: false,
        circles: vec![],
        scopes: vec![UserScope::ManageSelfAsset],
        created_at: at(),
        updated_at: None,
        organization: Some("Hillel".into()),
        persona: vec![],
        subjects: vec![],
        age_ranges: vec![],
        affiliations: vec![],
        location: Some(json!({ "input": "Jerusalem" })),
        total_jig_count: BIG,
        jig_count: BIG,
        resource_count: 0,
        course_count: 0,
        playlist_count: 0,
        total_asset_count: BIG,
        daily_jig_play_count: 3,
        account_summary: None,
    };
    let code = JigCodeResponse {
        index: JigCode(1234),
        jig_id: JigId(id(0x01)),
        name: Some("Class A".into()),
        settings,
        created_at: at(),
        expires_at: at(),
    };
    let r2 = r2_fields(&profile);
    let profile_wire = wire("user-profile", &profile);
    assert_eq!(
        profile_wire.value["total_jig_count"],
        json!(BIG),
        "u64 stays a JSON number"
    );
    assert_eq!(profile_wire.value["timezone"], json!("Asia/Jerusalem"));
    let jig_wire = wire("jig-response", &jig);
    assert_eq!(jig_wire.value["likes"], json!(BIG));
    let session = wire("jig-play-session", &play_session());
    let drag = &session.value["modules"][0]["DragDrop"]["items"];
    assert_eq!(
        drag,
        &json!({ BIG.to_string(): { "failed_tries": 2 } }),
        "map with integer keys has string keys"
    );
    assert_eq!(
        session.value["modules"][1]["CardQuiz"]["rounds"][0]["card_index"],
        json!(BIG)
    );
    let mut out = vec![
        jig_wire,
        profile_wire,
        session,
        wire_expect(
            "jig-code-response",
            &code,
            json!({
                "index": 1234,
                "jig_id": id(0x01),
                "name": "Class A",
                "settings": { "direction": "ltr", "scoring": true, "dragAssist": false },
                "created_at": "2024-05-01T12:30:00Z",
                "expires_at": "2024-05-01T12:30:00Z"
            }),
        ),
        emit_only(
            "user-profile-export",
            &UserProfileExport {
                id: UserId(id(0x0e)),
                username: "teacher".into(),
                email: "t@example.org".into(),
                given_name: "Te".into(),
                family_name: "Acher".into(),
                profile_image: None,
                last_login: None,
                last_action: None,
                language_app: "en".into(),
                language_emails: "en".into(),
                languages_spoken: vec!["en".into(), "he".into()],
                created_at: at(),
                updated_at: None,
                organization: None,
                persona: vec![],
                subjects: vec![],
                age_ranges: vec![],
                affiliations: vec![],
                city: None,
                state: None,
                country: None,
                opt_into_edu_resources: true,
                liked_jig_count: 1,
                published_jigs_count: 2,
                blocked: false,
            },
            json!({
                "id": id(0x0e), "username": "teacher", "email": "t@example.org", "given_name": "Te", "family_name": "Acher",
                "profile_image": null, "last_login": null, "last_action": null, "language_app": "en", "language_emails": "en",
                "languages_spoken": "\"en\", \"he\"", "created_at": "2024-05-01T12:30:00Z", "updated_at": null, "organization": null,
                "persona": "", "subjects": "", "age_ranges": "", "affiliations": "", "city": null, "state": null, "country": null,
                "opt_into_edu_resources": true, "liked_jig_count": 1, "published_jigs_count": 2, "blocked": false
            }),
        ),
    ];
    out.extend(r2);
    out
}

/// R2 fields (frontend/build-utils/gen-client-meta.mjs): a non-Option field with `default` and a skip predicate is left
/// out when it holds its default and written otherwise. One fixture per form; the TypeScript side reads a missing
/// key as the default (`[]`, `false`). (drag_drop::Content.item_targets: the omissions pair drag-drop-content.)
fn r2_fields(profile: &UserProfile) -> Vec<Fixture> {
    use shared::domain::category::{Category, CategoryId};
    use shared::domain::circle::CircleId;
    use shared::domain::meta::{AffiliationId, AgeRangeId, SubjectId};
    const LISTS: [&str; 6] = [
        "circles",
        "scopes",
        "persona",
        "subjects",
        "age_ranges",
        "affiliations",
    ];

    let mut empty = profile.clone();
    empty.circles = vec![];
    empty.scopes = vec![];
    empty.persona = vec![];
    empty.subjects = vec![];
    empty.age_ranges = vec![];
    empty.affiliations = vec![];
    let empty = wire("r2-user-profile-lists-empty", &empty);
    for key in LISTS {
        assert!(empty.value.get(key).is_none(), "an empty {key} is left out");
    }
    let mut full = profile.clone();
    full.circles = vec![CircleId(id(0xc0))];
    full.scopes = vec![UserScope::ManageSelfAsset];
    full.persona = vec!["Teacher".into()];
    full.subjects = vec![SubjectId(id(0x51))];
    full.age_ranges = vec![AgeRangeId(id(0x71))];
    full.affiliations = vec![AffiliationId(id(0x72))];
    let full = wire("r2-user-profile-lists-full", &full);
    for key in LISTS {
        assert!(
            full.value.get(key).is_some(),
            "a non-empty {key} is written"
        );
    }

    let leaf = Category {
        id: CategoryId(id(0xc1)),
        user_scopes: vec![UserScope::ManageCategory],
        name: "Holidays".into(),
        children: vec![],
        created_at: at(),
        updated_at: None,
    };
    let parent = Category {
        id: CategoryId(id(0xc2)),
        name: "Calendar".into(),
        children: vec![leaf.clone()],
        ..leaf.clone()
    };
    let leaf = wire("r2-category-leaf", &leaf);
    assert!(
        leaf.value.get("children").is_none(),
        "a leaf category has no children key"
    );
    let parent = wire("r2-category-with-children", &parent);
    assert!(
        parent.value.get("children").is_some(),
        "a parent category writes its children"
    );

    let register = |needs_email_verification| CreateSessionResponse::Register {
        response: NewSessionResponse {
            csrf: "csrf-token".into(),
        },
        oauth_profile: None,
        needs_email_verification,
    };
    vec![
        empty,
        full,
        leaf,
        parent,
        wire_expect(
            "r2-session-register-verified",
            &register(false),
            json!({ "register": { "csrf": "csrf-token" } }),
        ),
        wire_expect(
            "r2-session-register-needs-verification",
            &register(true),
            json!({ "register": { "csrf": "csrf-token", "needs_email_verification": true } }),
        ),
    ]
}

/// Legacy slides: every type under `#[skip_serializing_none]` leaves its `None` fields out.
fn legacy_slides() -> Vec<Fixture> {
    use shared::domain::module::body::legacy::activity::{
        Activity, AdvanceTrigger, AskQuestions, Hotspot, Puzzle, PuzzleItem, PuzzleTheme,
        QuestionItem, SaySomething, Soundboard, SoundboardItem, TalkType, TalkTypeAnswerKind,
        TalkTypeItem, Video, VideoSource,
    };
    use shared::domain::module::body::legacy::design::{
        Design, Sticker as LegacySticker, StickerKind,
    };
    use shared::domain::module::body::legacy::slide::Slide;
    let hotspot = || Hotspot {
        shape: TraceShape::Rect(0.5, 0.25),
        transform_matrix: None,
    };
    let hotspot_json = json!({ "shape": { "Rect": [0.5, 0.25] } });
    let design = Design {
        bgs: vec!["bg.png".into()],
        stickers: vec![LegacySticker {
            filename: "s.png".into(),
            transform_matrix: [0.0; 16],
            hide: false,
            hide_toggle: None,
            animation: None,
            audio_filename: None,
            override_size: None,
            kind: StickerKind::Text(None),
        }],
    };
    let design_json = json!({
        "bgs": ["bg.png"],
        "stickers": [{ "filename": "s.png", "transform_matrix": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], "hide": false, "kind": { "text": null } }]
    });
    let slide = |activity: Option<Activity>| Slide {
        image_full: "full.jpg".into(),
        design: design.clone(),
        activity,
    };
    let expect = |activity: Option<Value>| {
        let mut v = json!({ "image_full": "full.jpg", "design": design_json.clone() });
        if let Some(a) = activity {
            v["activity"] = a;
        }
        v
    };
    vec![
        wire_expect("legacy-slide-no-activity", &slide(None), expect(None)),
        wire_expect(
            "legacy-slide-ask-questions",
            &slide(Some(Activity::AskQuestions(AskQuestions {
                items: vec![QuestionItem {
                    question_filename: Some("q.mp3".into()),
                    answer_filename: None,
                    wrong_filename: None,
                    hotspot: hotspot(),
                }],
            }))),
            expect(Some(
                json!({ "ask_questions": { "items": [{ "question_filename": "q.mp3", "answer_filename": null, "wrong_filename": null, "hotspot": hotspot_json.clone() }] } }),
            )),
        ),
        wire_expect(
            "legacy-slide-say-something",
            &slide(Some(Activity::SaySomething(SaySomething {
                advance_trigger: AdvanceTrigger::Tap,
                audio_filename: None,
                advance_index: None,
            }))),
            expect(Some(
                json!({ "say_something": { "advance_trigger": "tap" } }),
            )),
        ),
        wire_expect(
            "legacy-slide-soundboard",
            &slide(Some(Activity::Soundboard(Soundboard {
                audio_filename: None,
                bg_audio_filename: Some("bg.mp3".into()),
                highlight_color: None,
                one_at_a_time: true,
                show_hints: false,
                items: vec![SoundboardItem {
                    audio_filename: None,
                    text: Some("hi".into()),
                    jump_index: None,
                    hotspot: hotspot(),
                }],
            }))),
            expect(Some(json!({ "soundboard": {
                "bg_audio_filename": "bg.mp3", "one_at_a_time": true, "show_hints": false,
                "items": [{ "text": "hi", "hotspot": hotspot_json.clone() }]
            } }))),
        ),
        wire_expect(
            "legacy-slide-video",
            &slide(Some(Activity::Video(Video {
                transform_matrix: None,
                src: VideoSource::Youtube(YoutubeUrl("dQw4w9WgXcQ".into())),
                range: None,
            }))),
            expect(Some(
                json!({ "video": { "src": { "youtube": "dQw4w9WgXcQ" } } }),
            )),
        ),
        wire_expect(
            "legacy-slide-puzzle",
            &slide(Some(Activity::Puzzle(Puzzle {
                audio_filename: None,
                jump_index: Some(BIG as usize),
                fly_back_to_origin: true,
                show_preview: false,
                show_hints: false,
                theme: PuzzleTheme::Extrude,
                items: vec![PuzzleItem {
                    audio_filename: None,
                    hotspot: hotspot(),
                }],
            }))),
            expect(Some(json!({ "puzzle": {
                "jump_index": BIG, "fly_back_to_origin": true, "show_preview": false, "show_hints": false, "theme": "extrude",
                "items": [{ "hotspot": hotspot_json.clone() }]
            } }))),
        ),
        wire_expect(
            "legacy-slide-talk-type",
            &slide(Some(Activity::TalkType(TalkType {
                audio_filename: None,
                jump_index: None,
                show_hints: true,
                items: vec![TalkTypeItem {
                    texts: None,
                    audio_filename: None,
                    answer_kind: TalkTypeAnswerKind::Audio,
                    input_language: Some("he".into()),
                    hotspot: hotspot(),
                }],
            }))),
            expect(Some(
                json!({ "talk_type": { "show_hints": true, "items": [{ "answer_kind": "audio", "input_language": "he", "hotspot": hotspot_json.clone() }] } }),
            )),
        ),
    ]
}

/// `UpdateSubscriptionRecord.subscription_plan_id` has no skip_serializing_if, so Keep is written
/// as `null`; its TS type is `PlanId | null` (`ts(as = "Option<PlanId>")`).
fn update_without_skip() -> Vec<Fixture> {
    use shared::domain::billing::UpdateSubscriptionRecord;
    let record = UpdateSubscriptionRecord::new(from_json(json!("sub_123")));
    vec![emit_only(
        "update-subscription-record-keep",
        &record,
        json!({ "stripe_subscription_id": "sub_123", "subscription_plan_id": null }),
    )]
}

/// Fields whose TypeScript is spelled by a `ts(type|as)` override, in real serde output.
fn overridden_fields() -> Vec<Fixture> {
    use shared::domain::jig::codes::JigCodeUpdateRequest;
    use shared::domain::user::{UserColorResponse, UserColorValueRequest};
    let rgba = rgb::RGBA8 {
        r: 1,
        g: 2,
        b: 3,
        a: 255,
    };
    vec![
        wire_expect(
            "jig-code-update-request",
            &JigCodeUpdateRequest {
                name: Some(Some("Class B".into())),
                settings: None,
            },
            json!({ "name": "Class B", "settings": null }),
        ),
        wire_expect(
            "user-color-value-request",
            &UserColorValueRequest { color: rgba },
            json!({ "color": { "r": 1, "g": 2, "b": 3, "a": 255 } }),
        ),
        wire_expect(
            "user-color-response",
            &UserColorResponse { colors: vec![rgba] },
            json!({ "colors": [{ "r": 1, "g": 2, "b": 3, "a": 255 }] }),
        ),
    ]
}

/// A wire fixture whose value is read from its own hand-written literal.
fn literal<T: Serialize + DeserializeOwned + Typed>(name: &str, v: Value) -> Fixture {
    let value: T = serde_json::from_value(v.clone())
        .unwrap_or_else(|e| panic!("{name}: does not deserialize: {e}"));
    wire_expect(name, &value, v)
}

fn assess_review_brief() -> Value {
    json!({
        "jig_type": "assess_review",
        "topic": "Chanukah",
        "age_ranges": [id(0x71)],
        "sources": [
            { "name": "Lesson.pdf", "kind": "Pdf", "pages": 4 },
            { "name": "example.org", "kind": "Link", "pages": null }
        ],
        "source_ids": [id(0x501), id(0x502)],
        "question_count": 20,
        "activities": ["CardQuiz", "Matching", "WordPuzzles"],
        "difficulty": "Hard",
        "language": "he",
        "age_band": "7-9",
        "sources_done": true,
        "source_capacity": 12,
        "allow_general_knowledge": true,
        "theme": "HebrewReading"
    })
}

fn question_bank() -> Value {
    json!({
        "questions": [
            {
                "id": id(0x9e1),
                "question": "How many nights is Chanukah?",
                "answer": "Eight",
                "fits": ["CardQuiz", "Matching", "Memory", "Flashcards", "WordPuzzles"],
                "source_ref": "Lesson p.2",
                "audio": { "id": id(0xa1), "lib": "User" }
            },
            {
                "id": id(0x9e2),
                "question": "What do we spin?",
                "answer": "A dreidel with four sides",
                "fits": ["CardQuiz", "Matching", "Memory", "Flashcards"],
                "source_ref": null,
                "audio": null
            }
        ],
        "sources": [{ "name": "Lesson.pdf", "kind": "Pdf", "pages": 4 }],
        "brief": assess_review_brief()
    })
}

/// AI Creator and Assess & Review: requests and responses, spelled out as the client sees them.
fn ai_creator() -> Vec<Fixture> {
    use shared::domain::ai_creator::{
        BuildRequest, BuildStatus, ChatRequest, ChatResponse, ChatStep, ProposedBank,
        RegenerateRequest, SourceFileQuery, SourceResponse, SuggestionsResponse,
    };
    use shared::domain::jig::assess_review::{
        AssessReviewBrief, AssessReviewThemeRequest, BriefField, QuestionBankResponse,
        QuestionBankUpdateRequest,
    };
    vec![
        literal::<ChatRequest>(
            "ai-creator-chat-request",
            json!({
                "brief": assess_review_brief(),
                "messages": [
                    { "role": "User", "text": "A Chanukah review" },
                    { "role": "Assistant", "text": "Which age group?" }
                ],
                "user_text": "Grade 2",
                "typed": true
            }),
        ),
        literal::<ChatResponse>(
            "ai-creator-chat-response",
            json!({
                "step": "ShortLesson",
                "assistant_text": "Your lesson supports 12 questions.",
                "chips": ["Use 12", "Add general knowledge"],
                "brief": assess_review_brief(),
                "missing": ["age_group", "number_of_questions"],
                "ready": false,
                "recommended_count": 12,
                "theme_preview": "HebrewReading"
            }),
        ),
        literal::<ChatStep>("ai-creator-chat-step", json!("Activities")),
        literal::<Vec<BriefField>>(
            "ai-creator-brief-fields",
            json!([
                "jig_type",
                "topic",
                "age_group",
                "number_of_questions",
                "activities"
            ]),
        ),
        literal::<SuggestionsResponse>(
            "ai-creator-suggestions",
            json!({
                "holiday": { "name": "Chanukah", "starts_on": "2024-12-26", "erev_date": "2024-12-25", "days_until": 9 },
                "parsha": { "name": "Vayeshev", "shabbat_date": "2024-12-21" },
                "next_parsha": null
            }),
        ),
        literal::<SourceFileQuery>(
            "ai-creator-source-file-query",
            json!({ "name": "Lesson.pdf", "kind": "pdf" }),
        ),
        literal::<SourceResponse>(
            "ai-creator-source-response",
            json!({ "source_id": id(0x501), "name": "Lesson.pdf", "kind": "Pdf", "pages": 4, "chars": 8123 }),
        ),
        literal::<BuildRequest>(
            "ai-creator-build-request",
            json!({ "brief": assess_review_brief(), "jig_id": id(0x01), "review": true }),
        ),
        literal::<BuildStatus>(
            "ai-creator-build-status-failed",
            json!({
                "jig_id": id(0x01),
                "step": 3,
                "questions_written": 10,
                "questions_checked": 5,
                "total": 20,
                "latest": [{ "n": 10, "question": "What do we spin?", "answer": "A dreidel" }],
                "done": false,
                "error": { "code": "upstream", "saved_count": 10 },
                "pages": 4,
                "activities": 3,
                "awaiting_review": false
            }),
        ),
        literal::<ProposedBank>(
            "ai-creator-proposed-bank",
            json!({ "proposed_bank": question_bank(), "changed": [id(0x9e2)], "sources_expired": true }),
        ),
        literal::<RegenerateRequest>(
            "ai-creator-regenerate-request",
            json!({
                "question_id": id(0x9e2),
                "questions": [{ "id": id(0x9e2), "question": "What do we spin?", "answer": "A top", "source_ref": null, "audio": null }]
            }),
        ),
        literal::<QuestionBankResponse>(
            "question-bank-response",
            json!({
                "bank": question_bank(),
                "settings": { "reshuffle_every_play": false, "topic": "Chanukah" },
                "activities": [{ "stable_module_id": id(0x5b), "kind": "CardQuiz", "questions_per_play": 6 }],
                "unfinished_job": id(0x10b)
            }),
        ),
        literal::<QuestionBankUpdateRequest>(
            "question-bank-update-request",
            json!({ "questions": [{ "id": id(0x9e1), "question": "How many nights is Chanukah?", "answer": "Eight", "source_ref": "Lesson p.2", "audio": { "id": id(0xa1), "lib": "User" } }] }),
        ),
        literal::<AssessReviewThemeRequest>(
            "assess-review-theme-request",
            json!({ "theme": "Chalkboard", "module_ids": [id(0x2a)] }),
        ),
        // `#[serde(default)]` on the container: a brief saved before a field existed is filled
        input::<AssessReviewBrief>(
            "assess-review-brief-partial-input",
            Direction::Input,
            json!({ "topic": "Purim", "question_count": 5 }),
            "Partial<AssessReviewBrief>",
            json!({
                "jig_type": null, "topic": "Purim", "age_ranges": [], "sources": [], "source_ids": [],
                "question_count": 5, "activities": [], "difficulty": null, "language": "en", "age_band": null,
                "sources_done": false, "source_capacity": null, "allow_general_knowledge": false, "theme": null
            }),
        ),
    ]
}

/// "Generate with AI" in the image picker.
fn image_generate() -> Vec<Fixture> {
    use shared::domain::admin::ImageGenerationSettingsResponse;
    use shared::domain::image::generate::{ImageGenerateRequest, ImageGenerateResponse};
    vec![
        literal::<ImageGenerateRequest>(
            "image-generate-request",
            json!({ "prompt": "כלב עם כובע", "style": "coloringPage", "shape": "square", "transparent": true }),
        ),
        literal::<ImageGenerateResponse>(
            "image-generate-response",
            json!({ "id": id(0x6e), "options": ["https://uploads.example.org/1.png", "https://uploads.example.org/2.png"] }),
        ),
        literal::<ImageGenerationSettingsResponse>(
            "image-generation-settings-response",
            json!({ "model": "Pro", "maxPerDay": null, "maxTotalDollars": 50, "dayCostMicroUsd": 140_000, "recentCount": 12, "recentCostMicroUsd": 1_680_000 }),
        ),
    ]
}

/// "Edit a copy with AI" sessions.
fn image_ai_edit() -> Vec<Fixture> {
    use shared::domain::image::ai_edit::{
        ImageAiMessageResponse, ImageAiRun, ImageAiRunStatusResponse, ImageAiSaveRequest,
        ImageAiServiceCall, ImageAiSessionListResponse,
    };
    const AT: &str = "2024-05-01T12:30:00Z";
    let run = |calls_key: &str, cost_key: &str, status: &str| {
        json!({
            "id": id(0xf1),
            "message": "Make the hat blue",
            "had_mask": true,
            "base_variation_id": id(0xe0),
            "status": status,
            "status_text": null,
            "assistant_text": "Done: the hat is blue.",
            "error": null,
            calls_key: [{
                "service": "gemini",
                "operation": "edit",
                "summary": "Gemini: edit from Source · 2K · 1 result · $0.05",
                "cost_micro_usd": 50_000,
                "prompt": "Change the hat to blue"
            }],
            cost_key: 50_000,
            "cost_micro_usd": 62_500,
            "result_variation_ids": [id(0xe1)],
            "created_at": AT,
            "finished_at": AT
        })
    };
    let done = run("service_calls", "service_cost_micro_usd", "Done");
    let variation = |own: u128, n: i32, label: &str| {
        let source = n == 0;
        json!({
            "id": id(own), "n": n, "label": label, "is_source": source,
            "parent_variation_id": if source { json!(null) } else { json!(id(0xe0)) },
            "width": 1024, "height": 768, "has_alpha": !source,
            "url": format!("https://uploads.example.org/{label}.png"),
            "download_url": format!("https://uploads.example.org/{label}.png?download=1"),
            "created_by_run_id": if source { json!(null) } else { json!(id(0xf1)) },
            "saved_as_image_id": if source { json!(null) } else { json!(id(0x1b)) }
        })
    };
    vec![
        literal::<ImageAiMessageResponse>(
            "image-ai-message-response",
            json!({
                "run": done.clone(),
                "session": {
                    "id": id(0x5e5),
                    "source_image_id": id(0x1a),
                    "status": "Active",
                    "current_variation_id": id(0xe1),
                    "spend_micro_usd": 62_500,
                    "variations": [variation(0xe0, 0, "Source"), variation(0xe1, 1, "v1")],
                    "runs": [done.clone()],
                    "created_at": AT,
                    "updated_at": AT
                }
            }),
        ),
        // the two aliases of `ImageAiRun`: names used before Gemini was added
        input::<ImageAiRun>(
            "image-ai-run-aliases-input",
            Direction::Input,
            run("recraft_calls", "recraft_cost_micro_usd", "Failed"),
            "Omit<ImageAiRun, \"service_calls\" | \"service_cost_micro_usd\"> & { recraft_calls: Array<ImageAiServiceCall>, recraft_cost_micro_usd: number }",
            run("service_calls", "service_cost_micro_usd", "Failed"),
        ),
        input::<ImageAiServiceCall>(
            "image-ai-service-call-before-gemini-input",
            Direction::Input,
            json!({ "operation": "image_to_image", "summary": "Recraft: image to image", "cost_micro_usd": 35_000 }),
            "Omit<ImageAiServiceCall, \"service\">",
            json!({ "service": "recraft", "operation": "image_to_image", "summary": "Recraft: image to image", "cost_micro_usd": 35_000 }),
        ),
        literal::<ImageAiSessionListResponse>(
            "image-ai-session-list-response",
            json!({
                "sessions": [{ "id": id(0x5e5), "created_at": AT, "updated_at": AT, "variation_count": 2 }],
                "derived_images": [{ "id": id(0x1b), "name": "Blue hat", "created_at": AT, "publish_at": null }]
            }),
        ),
        literal::<ImageAiRunStatusResponse>(
            "image-ai-run-status-response",
            json!({ "status": "Running", "status_text": "Editing the picture…" }),
        ),
        literal::<ImageAiSaveRequest>(
            "image-ai-save-request",
            json!({
                "variation_id": id(0xe1), "name": "Blue hat", "copy_description": true, "copy_styles_age_ranges": true,
                "copy_categories": false, "copy_tags": true, "copy_premium": false
            }),
        ),
    ]
}

/// ClassMate and KidZone: a teacher's classes, the students in them and what they make.
fn classes_and_students() -> Vec<Fixture> {
    use shared::domain::class::{
        Class, ClassAgeRange, ClassCreateRequest, ClassListResponse, ClassUpdateRequest,
        GivenJigListResponse,
    };
    use shared::domain::student::{
        ClassCreationListResponse, EntryCodeResponse, FamilyJig, FeedbackSticker,
        StudentGivenResponse, StudentJigListResponse, StudentJigPlay, StudentJigState,
        StudentMeResponse,
    };
    const AT: &str = "2024-05-01T12:30:00Z";
    let summary = json!({
        "id": id(0xc1a), "name": "Kita Alef", "code": 4518, "ageRange": "upToSix", "studentCount": 1,
        "archivedAt": null, "createdAt": AT
    });
    let mut class = summary.clone();
    class["modules"] = json!(["Matching", "Memory", "Poster", "TappingBoard", "Tracing"]);
    class["students"] = json!([{
        "id": id(0x5d), "name": "Noa Barzilay", "character": 2, "password": "0417", "cardToken": "card-token"
    }]);
    let preview = json!({ "id": id(0x1), "module": { "id": id(0x2), "stable_id": id(0x4), "kind": "Memory", "is_complete": true } });
    let feedback =
        json!([{ "id": id(0xfb), "sticker": "starWork", "comment": "", "createdAt": AT }]);
    vec![
        literal::<ClassListResponse>("class-list-response", json!({ "classes": [summary] })),
        // the summary's keys sit beside the class's own
        literal::<Class>("class-with-students", class),
        literal::<Vec<ClassAgeRange>>(
            "class-age-ranges",
            json!(["upToSix", "sevenToNine", "tenAndOver"]),
        ),
        literal::<ClassCreateRequest>(
            "class-create-request",
            json!({ "name": "Kita Alef", "ageRange": "tenAndOver", "modules": null, "students": ["Noa Barzilay"] }),
        ),
        literal::<ClassUpdateRequest>(
            "class-update-request",
            json!({ "name": null, "ageRange": null, "modules": ["Matching"] }),
        ),
        literal::<GivenJigListResponse>(
            "given-jig-list-response",
            json!({ "jigs": [
                {
                    "id": id(0x91), "title": "Animals", "jig": preview, "code": 1234, "codeExpiresAt": AT,
                    "instructions": "Play twice", "instructionsAudio": id(0xa1), "playedCount": 3
                },
                {
                    "id": id(0x92), "title": "Gone", "jig": null, "code": null, "codeExpiresAt": null,
                    "instructions": "", "instructionsAudio": null, "playedCount": 0
                }
            ] }),
        ),
        literal::<EntryCodeResponse>(
            "entry-code-response-class",
            json!({ "class": { "name": "Kita Alef", "students": [{ "id": id(0x5d), "name": "Noa B", "character": 2 }] } }),
        ),
        literal::<EntryCodeResponse>("entry-code-response-play-code", json!("playCode")),
        literal::<StudentMeResponse>(
            "student-me-response",
            json!({ "student": { "id": id(0x5d), "name": "Noa B", "character": 2, "className": "Kita Alef", "ageRange": "sevenToNine" } }),
        ),
        literal::<StudentGivenResponse>(
            "student-given-response",
            json!({ "jigs": [{
                "id": id(0x91), "title": "Animals", "jig": preview, "code": 1234, "instructions": "",
                "instructionsAudio": null, "played": true
            }] }),
        ),
        literal::<StudentJigListResponse>(
            "student-jig-list-response",
            json!({
                "jigs": [{
                    "id": id(0x3), "title": "My words", "kind": "WordPuzzles", "state": "approved", "complete": true,
                    "updatedAt": AT, "feedback": feedback, "familyToken": id(0xf1)
                }],
                "modules": ["Matching", "WordPuzzles"],
                "canCreate": true
            }),
        ),
        literal::<Vec<StudentJigState>>(
            "student-jig-states",
            json!(["draft", "submitted", "approved"]),
        ),
        literal::<Vec<FeedbackSticker>>(
            "feedback-stickers",
            json!([
                "loveIt",
                "starWork",
                "correct",
                "goodJob",
                "bravo",
                "keepWorking"
            ]),
        ),
        literal::<ClassCreationListResponse>(
            "class-creation-list-response",
            json!({ "creations": [{
                "id": id(0x3), "studentId": id(0x5d), "title": "My words", "kind": "WordPuzzles", "state": "submitted",
                "shownAt": AT, "changed": true, "feedback": feedback, "familyToken": null
            }] }),
        ),
        literal::<StudentJigPlay>(
            "student-jig-play",
            json!({ "url": "https://example.org/asset/play/jig/1?is_student=true#pass=token", "version": 4 }),
        ),
        literal::<FamilyJig>(
            "family-jig",
            json!({
                "id": id(0x3), "title": "My words", "firstName": "Noa",
                "instructions": { "text": "Find the words", "audio": null },
                "playUrl": "https://example.org/asset/play/jig/1?is_student=true#pass=token"
            }),
        ),
    ]
}

/// Tracing alphabets, word suggestions, search settings, and the enum variants of the tracing and
/// word puzzles bodies that the `body-*` fixtures do not hold.
fn tracing_words_and_search() -> Vec<Fixture> {
    use shared::domain::admin::SearchSettingsResponse;
    use shared::domain::say_it::{
        ListenQuery, ListenResponse, SuggestSayingsRequest, SuggestSayingsResponse,
    };
    use shared::domain::tracing_alphabet::{
        TracingAlphabetCreateRequest, TracingAlphabetListResponse, TracingAlphabetResponse,
        TracingGlyphUpdateRequest,
    };
    use shared::domain::word_puzzles::{
        SuggestCluesRequest, SuggestCluesResponse, SuggestWordsRequest, SuggestWordsResponse,
    };
    let picture = json!({ "Image": { "id": id(0x1a), "lib": "User", "kind": "gif" } });
    vec![
        literal::<TracingAlphabetResponse>(
            "tracing-alphabet-response",
            json!({
                "alphabet": {
                    "id": id(0xab), "name": "Russian", "direction": "ltr", "source": "Font", "has_case": true,
                    "glyphs": [
                        { "label": "А", "order": 0, "case": "Upper", "guide": { "Outline": "M 500 100 L 200 780 L 800 780 Z" }, "strokes": [{ "path": "M 500 100 L 200 780" }], "lane_width": 120.5 },
                        { "label": "bird", "order": 1, "case": null, "guide": picture, "strokes": [], "lane_width": 160.0 }
                    ],
                    "created_by": id(0x0e), "hidden": false, "created_at": "2024-05-01T12:30:00Z", "updated_at": "2024-05-01T12:30:00Z"
                },
                "can_edit": true
            }),
        ),
        literal::<TracingAlphabetListResponse>(
            "tracing-alphabet-list-response",
            json!({
                "alphabets": [{
                    "id": id(0xab), "name": "Yiddish", "direction": "rtl", "has_case": false, "glyph_count": 27,
                    "ready_count": 25, "created_by": id(0x0e), "can_edit": false, "hidden": true
                }]
            }),
        ),
        literal::<TracingAlphabetCreateRequest>(
            "tracing-alphabet-create-request",
            json!({
                "name": "Zoo", "direction": "ltr", "source": "Pictures", "has_case": false,
                "glyphs": [{ "label": "bird", "case": null, "guide": picture, "lane_width": 200.0 }]
            }),
        ),
        literal::<TracingGlyphUpdateRequest>(
            "tracing-glyph-update-request",
            json!({ "strokes": [{ "path": "M 500 100 L 200 780" }, { "path": "M 500 100 L 800 780" }], "lane_width": 90.5 }),
        ),
        literal::<Vec<tracing::ItemSource>>(
            "tracing-item-sources",
            json!([{ "BuiltIn": { "set": "HebrewCursive", "case": "Upper" } }, "Upload"]),
        ),
        literal::<Vec<tracing::Selection>>("tracing-selections", json!(["One", "Pick"])),
        literal::<Vec<tracing::Attempts>>(
            "tracing-attempts",
            json!(["Unlimited", { "Limited": 1 }]),
        ),
        literal::<Vec<word_puzzles::Timer>>(
            "word-puzzles-timers",
            json!(["Off", "CountUp", { "CountDown": { "seconds": 60 } }]),
        ),
        literal::<Vec<word_puzzles::GridSize>>(
            "word-puzzles-grid-sizes",
            json!(["Auto", { "Fixed": 12 }]),
        ),
        literal::<ListenQuery>("say-it-listen-query", json!({ "language": "Hebrew" })),
        literal::<ListenResponse>("say-it-listen-response", json!({ "heard": "שבת שלום" })),
        literal::<SuggestSayingsRequest>(
            "say-it-suggest-sayings-request",
            json!({
                "description": "Shabbat greetings for first grade", "language": "Hebrew", "unit": "Sentences",
                "pronunciation": "Ashkenazi", "count": 5, "exclude": ["שַׁבָּת שָׁלוֹם"]
            }),
        ),
        literal::<SuggestSayingsResponse>(
            "say-it-suggest-sayings-response",
            json!({ "sayings": [{ "text": "גּוּט שַׁבֵּת", "transliteration": "Gut Shabbos" }] }),
        ),
        literal::<SuggestWordsRequest>(
            "word-puzzles-suggest-words-request",
            json!({ "topic": "Purim", "age": "Ages4To6", "language": "Hebrew", "count": 5, "exclude": ["אסתר"] }),
        ),
        literal::<SuggestWordsResponse>(
            "word-puzzles-suggest-words-response",
            json!({ "words": ["מרדכי", "המן"] }),
        ),
        literal::<SuggestCluesRequest>(
            "word-puzzles-suggest-clues-request",
            json!({ "topic": "Animals", "age": "Ages10To13", "language": "English", "words": ["Tiger"] }),
        ),
        literal::<SuggestCluesResponse>(
            "word-puzzles-suggest-clues-response",
            json!({ "clues": [{ "word": "Tiger", "clue": "A big striped cat" }] }),
        ),
        literal::<SearchSettingsResponse>(
            "search-settings-response",
            json!({
                "contentTranslationEnabled": true,
                "contentTranslationLanguages": ["en", "iw"],
                "contentTranslationCharBudget": BIG,
                "contentTranslationCharsUsed": 125_000,
                "estimate": { "jigCount": 1200, "chars": 2_500_000, "costUsd": 50.5 }
            }),
        ),
    ]
}

pub fn all() -> Vec<Fixture> {
    let mut out = Vec::new();
    out.extend(module_fixtures());
    out.extend(repr_enums());
    out.extend(errors());
    out.extend(feature_dependent());
    out.extend(tri_state());
    out.extend(custom_serde());
    out.extend(base64_fixtures());
    out.extend(flatten_and_untagged());
    out.extend(aliases());
    out.extend(domain_responses());
    out.extend(legacy_slides());
    out.extend(update_without_skip());
    out.extend(overridden_fields());
    out.extend(ai_creator());
    out.extend(image_generate());
    out.extend(image_ai_edit());
    out.extend(tracing_words_and_search());
    out.extend(classes_and_students());
    out
}
