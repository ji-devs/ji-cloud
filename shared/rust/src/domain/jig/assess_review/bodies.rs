//! Module bodies derived from a JIG's question bank.
//!
//! Activity modules of an Assess & Review JIG keep normal bodies, so their editors and
//! players keep working; their cards (or words) are a copy of the bank written here. The
//! backend calls these on build, on every bank save, when an activity is added, and to guard
//! module saves.

use std::collections::HashSet;

use super::{Question, QuestionBank, QuestionId};
use crate::domain::module::{
    body::{
        _groups::{
            cards::{
                BaseContent as CardsBase, Card, CardContent, CardPair, EditorState as CardsEditor,
                Mode as CardsMode, Step as CardsStep,
            },
            design::{Sticker, Text},
        },
        card_quiz, cover, flashcards, matching, memory,
        word_puzzles::{
            self, default_instructions, AgeBand, Clue, Origin, WordItem, WordListShows,
            WordPuzzlesBankSettings, MAX_TOPIC_CHARS, MAX_WORDS, MIN_WORDS,
        },
        Body, BodyExt, ThemeId,
    },
    ModuleKind,
};

/// The most questions per play an activity gets at build (§4.7)
pub const fn most_at_build(kind: ModuleKind) -> u32 {
    match kind {
        ModuleKind::Memory | ModuleKind::WordPuzzles => 8,
        _ => 12,
    }
}

/// The lowest questions-per-play value a stepper offers
pub const MIN_PER_PLAY: u32 = 4;

/// The questions-per-play stepper of an activity: `(min, max, step)`. When fewer questions fit
/// than the lowest value, the range is fixed at the number that fit.
pub fn per_play_range(kind: ModuleKind, fitting: usize) -> (u32, u32, u32) {
    let fitting = fitting as u32;
    let (cap, step) = match kind {
        ModuleKind::Matching => (48, 4),
        ModuleKind::Memory => (12, 1),
        ModuleKind::WordPuzzles => (MAX_WORDS as u32, 1),
        _ => (50, 1),
    };
    let min = match kind {
        ModuleKind::WordPuzzles => MIN_WORDS as u32,
        _ => MIN_PER_PLAY,
    };
    let mut max = fitting.min(cap);
    if step > 1 {
        max -= max % step;
    }
    if max < min {
        (fitting, fitting, 1)
    } else {
        (min, max, step)
    }
}

/// Clamp a questions-per-play value into the activity's stepper range
pub fn clamp_per_play(kind: ModuleKind, value: u32, fitting: usize) -> u32 {
    let (min, max, step) = per_play_range(kind, fitting);
    let mut value = value.clamp(min, max);
    if step > 1 {
        value -= (value - min) % step;
    }
    value
}

/// The questions-per-play value set at build: the bank shared out across the activities,
/// at most [`most_at_build`] (§4.7).
pub fn build_per_play(
    kind: ModuleKind,
    bank_size: usize,
    activity_count: usize,
    fitting: usize,
) -> u32 {
    let share = (bank_size / activity_count.max(1)) as u32;
    let fitting_u = fitting as u32;
    if fitting_u < MIN_PER_PLAY {
        return fitting_u;
    }
    let mut value = most_at_build(kind)
        .min(share)
        .min(fitting_u)
        .max(MIN_PER_PLAY);
    if kind == ModuleKind::Matching {
        value = (value - value % 4).max(4);
    }
    value
}

/// How many questions a body plays per play, if it is an activity body
pub fn questions_per_play(body: &Body) -> Option<u32> {
    match body {
        Body::CardQuiz(data) => data.content.as_ref().map(|c| c.player_settings.n_rounds),
        Body::Matching(data) => data.content.as_ref().map(|c| {
            c.player_settings
                .n_rounds
                .saturating_mul(c.player_settings.n_choices as u32)
        }),
        Body::MemoryGame(data) => data.content.as_ref().map(|c| {
            c.player_settings
                .pairs_to_display
                .unwrap_or(c.base.pairs.len() as u32)
        }),
        Body::Flashcards(data) => data.content.as_ref().map(|c| {
            c.player_settings
                .view_pairs
                .unwrap_or(c.base.pairs.len() as u32)
        }),
        Body::WordPuzzles(data) => data.content.as_ref().map(|c| {
            c.assess_review
                .as_ref()
                .map_or(c.words.len().min(MAX_WORDS) as u32, |s| {
                    s.questions_per_play as u32
                })
        }),
        _ => None,
    }
}

/// How many questions an activity body holds (its pairs, or its words)
pub fn questions_in_body(body: &Body) -> usize {
    match body {
        Body::CardQuiz(data) => data.content.as_ref().map_or(0, |c| c.base.pairs.len()),
        Body::Matching(data) => data.content.as_ref().map_or(0, |c| c.base.pairs.len()),
        Body::MemoryGame(data) => data.content.as_ref().map_or(0, |c| c.base.pairs.len()),
        Body::Flashcards(data) => data.content.as_ref().map_or(0, |c| c.base.pairs.len()),
        Body::WordPuzzles(data) => data.content.as_ref().map_or(0, |c| c.words.len()),
        _ => 0,
    }
}

/// [`questions_per_play`] clamped into the activity's stepper range, so a body saved with
/// an out-of-range value (for example Memory's "all pairs") never takes more than its share.
pub fn clamped_questions_per_play(body: &Body) -> Option<u32> {
    let value = questions_per_play(body)?;
    Some(clamp_per_play(body.kind(), value, questions_in_body(body)))
}

fn has_content(body: &Body) -> bool {
    match body {
        Body::CardQuiz(data) => data.content.is_some(),
        Body::Matching(data) => data.content.is_some(),
        Body::MemoryGame(data) => data.content.is_some(),
        Body::Flashcards(data) => data.content.is_some(),
        Body::WordPuzzles(data) => data.content.is_some(),
        _ => false,
    }
}

/// Write a questions-per-play value into a body's settings
pub fn set_questions_per_play(body: &mut Body, value: u32) {
    match body {
        Body::CardQuiz(data) => {
            if let Some(c) = data.content.as_mut() {
                c.player_settings.n_rounds = value;
            }
        }
        Body::Matching(data) => {
            if let Some(c) = data.content.as_mut() {
                c.player_settings.n_choices = 4;
                c.player_settings.n_rounds = (value + 3) / 4;
            }
        }
        Body::MemoryGame(data) => {
            if let Some(c) = data.content.as_mut() {
                c.player_settings.pairs_to_display = Some(value);
            }
        }
        Body::Flashcards(data) => {
            if let Some(c) = data.content.as_mut() {
                c.player_settings.view_pairs = Some(value);
            }
        }
        Body::WordPuzzles(data) => {
            if let Some(c) = data.content.as_mut() {
                let settings = c.assess_review.get_or_insert(WordPuzzlesBankSettings {
                    questions_per_play: 0,
                    ai_mode: None,
                });
                settings.questions_per_play = value.min(u8::MAX as u32) as u8;
            }
        }
        _ => {}
    }
}

/// The Word Puzzles mode the AI picks for an age band: word search for ages 4–6, otherwise a
/// crossword.
pub fn word_puzzles_mode_for(age_band: Option<&str>) -> word_puzzles::Mode {
    match age_band.and_then(AgeBand::from_str_id) {
        Some(AgeBand::Ages4To6) => word_puzzles::Mode::WordSearch,
        _ => word_puzzles::Mode::Crossword,
    }
}

/// The bank's questions that fit a card activity, as text pairs, with their ids
pub fn card_pairs(bank: &QuestionBank, kind: ModuleKind) -> (Vec<CardPair>, Vec<QuestionId>) {
    bank.fitting(kind)
        .map(|q| (CardPair(question_card(q), text_card(&q.answer)), q.id))
        .unzip()
}

/// The question side of a pair, with the teacher's voiceover
fn question_card(question: &Question) -> Card {
    Card {
        audio: question.audio.clone(),
        ..text_card(&question.question)
    }
}

fn text_card(text: &str) -> Card {
    Card {
        audio: None,
        card_content: CardContent::Text(text.to_string()),
    }
}

/// The bank's questions that fit Word Puzzles, as words with the question as the clue. The word
/// id is the question id.
pub fn word_items(bank: &QuestionBank) -> Vec<WordItem> {
    bank.fitting(ModuleKind::WordPuzzles)
        .map(|q| {
            let mut word = WordItem::new(q.id.0, q.answer.trim(), Origin::Suggested);
            word.clue = Clue {
                text: q.question.trim().to_string(),
                origin: Origin::Suggested,
                audio: q.audio.clone(),
                ..Default::default()
            };
            word
        })
        .collect()
}

fn card_base(bank: &QuestionBank, kind: ModuleKind, theme: ThemeId) -> CardsBase {
    let (pairs, question_ids) = card_pairs(bank, kind);
    CardsBase {
        editor_state: CardsEditor {
            step: CardsStep::Two,
            steps_completed: [CardsStep::One, CardsStep::Two, CardsStep::Three]
                .into_iter()
                .collect(),
        },
        mode: CardsMode::Riddles,
        pairs,
        question_ids,
        theme,
        ..Default::default()
    }
}

/// A new activity body filled from the bank, with its questions-per-play value.
/// `None` for a kind that isn't an Assess & Review activity.
pub fn new_activity_body(
    kind: ModuleKind,
    bank: &QuestionBank,
    theme: ThemeId,
    per_play: u32,
    word_puzzles_mode: word_puzzles::Mode,
) -> Option<Body> {
    let mut body = match kind {
        ModuleKind::CardQuiz => Body::CardQuiz(card_quiz::ModuleData {
            content: Some(card_quiz::Content {
                base: card_base(bank, kind, theme),
                player_settings: card_quiz::PlayerSettings {
                    n_choices: 3,
                    ..Default::default()
                },
            }),
        }),
        ModuleKind::Matching => Body::Matching(matching::ModuleData {
            content: Some(matching::Content {
                base: card_base(bank, kind, theme),
                player_settings: Default::default(),
            }),
        }),
        ModuleKind::Memory => Body::MemoryGame(memory::ModuleData {
            content: Some(memory::Content {
                base: card_base(bank, kind, theme),
                player_settings: Default::default(),
            }),
        }),
        ModuleKind::Flashcards => Body::Flashcards(flashcards::ModuleData {
            content: Some(flashcards::Content {
                base: card_base(bank, kind, theme),
                player_settings: Default::default(),
            }),
        }),
        ModuleKind::WordPuzzles => {
            let language = bank.word_language();
            let topic_text: String = bank
                .brief
                .topic_text()
                .chars()
                .take(MAX_TOPIC_CHARS)
                .collect();
            let mut data =
                word_puzzles::ModuleData::new_with_mode_and_theme(word_puzzles_mode, theme);
            let content = data.content.as_mut().expect("new body has content");
            content.base.instructions.text = Some(default_instructions(
                word_puzzles_mode,
                &topic_text,
                language,
            ));
            content.topic = word_puzzles::Topic {
                text: topic_text,
                age: bank
                    .brief
                    .age_band
                    .as_deref()
                    .and_then(AgeBand::from_str_id)
                    .unwrap_or(AgeBand::Ages7To9),
                language,
            };
            content.words = word_items(bank);
            content.word_search = None;
            content.crossword = None;
            content.play_settings.word_list_shows = WordListShows::Clues;
            content.play_settings.show_score = true;
            content.assess_review = Some(WordPuzzlesBankSettings {
                questions_per_play: 0,
                ai_mode: Some(word_puzzles_mode),
            });
            content.editor_state = word_puzzles::EditorState {
                step: word_puzzles::Step::One,
                steps_completed: [
                    word_puzzles::Step::One,
                    word_puzzles::Step::Two,
                    word_puzzles::Step::Three,
                ]
                .into_iter()
                .collect::<HashSet<_>>(),
            };
            Body::WordPuzzles(data)
        }
        _ => return None,
    };
    set_questions_per_play(&mut body, per_play);
    Some(body)
}

/// Rewrite an activity body's cards (or words) from the bank after a bank save. Everything
/// else the teacher set is kept; the questions-per-play value is clamped to what now fits.
pub fn rederive_body(mut body: Body, bank: &QuestionBank) -> Body {
    let kind = body.kind();
    fn set_cards(base: &mut CardsBase, bank: &QuestionBank, kind: ModuleKind) {
        let (pairs, question_ids) = card_pairs(bank, kind);
        base.pairs = pairs;
        base.question_ids = question_ids;
        base.mode = CardsMode::Riddles;
    }
    match &mut body {
        Body::CardQuiz(data) => {
            if let Some(c) = data.content.as_mut() {
                set_cards(&mut c.base, bank, kind);
            }
        }
        Body::Matching(data) => {
            if let Some(c) = data.content.as_mut() {
                set_cards(&mut c.base, bank, kind);
            }
        }
        Body::MemoryGame(data) => {
            if let Some(c) = data.content.as_mut() {
                set_cards(&mut c.base, bank, kind);
            }
        }
        Body::Flashcards(data) => {
            if let Some(c) = data.content.as_mut() {
                set_cards(&mut c.base, bank, kind);
            }
        }
        Body::WordPuzzles(data) => {
            if let Some(c) = data.content.as_mut() {
                c.words = word_items(bank);
                c.word_search = None;
                c.crossword = None;
                if c.assess_review.is_none() {
                    c.assess_review = Some(WordPuzzlesBankSettings {
                        questions_per_play: most_at_build(kind) as u8,
                        ai_mode: None,
                    });
                }
            }
        }
        _ => return body,
    }
    if let Some(value) = questions_per_play(&body) {
        let clamped = clamp_per_play(kind, value, bank.fitting_count(kind));
        set_questions_per_play(&mut body, clamped);
    }
    body
}

/// The body to store when a module editor saves an activity of an Assess & Review JIG: the
/// questions always come from the stored body (or the bank), never from the editor.
pub fn guard_update(stored: Option<Body>, incoming: Body, bank: &QuestionBank) -> Body {
    let kind = incoming.kind();
    let stored = match stored {
        Some(stored) if stored.kind() == kind => stored,
        _ => return rederive_body(incoming, bank),
    };
    // An empty save never empties an activity; a first save fills it from the bank.
    if !has_content(&incoming) {
        return stored;
    }
    if !has_content(&stored) {
        return rederive_body(incoming, bank);
    }
    fn keep_cards(incoming: &mut CardsBase, stored: &CardsBase) {
        incoming.pairs = stored.pairs.clone();
        incoming.question_ids = stored.question_ids.clone();
        incoming.mode = stored.mode;
    }
    let mut body = incoming;
    match (&mut body, &stored) {
        (Body::CardQuiz(new), Body::CardQuiz(old)) => {
            if let (Some(n), Some(o)) = (new.content.as_mut(), old.content.as_ref()) {
                keep_cards(&mut n.base, &o.base);
            }
        }
        (Body::Matching(new), Body::Matching(old)) => {
            if let (Some(n), Some(o)) = (new.content.as_mut(), old.content.as_ref()) {
                keep_cards(&mut n.base, &o.base);
            }
        }
        (Body::MemoryGame(new), Body::MemoryGame(old)) => {
            if let (Some(n), Some(o)) = (new.content.as_mut(), old.content.as_ref()) {
                keep_cards(&mut n.base, &o.base);
            }
        }
        (Body::Flashcards(new), Body::Flashcards(old)) => {
            if let (Some(n), Some(o)) = (new.content.as_mut(), old.content.as_ref()) {
                keep_cards(&mut n.base, &o.base);
            }
        }
        (Body::WordPuzzles(new), Body::WordPuzzles(old)) => {
            if let (Some(n), Some(o)) = (new.content.as_mut(), old.content.as_ref()) {
                n.words = o.words.clone();
                n.topic = o.topic.clone();
                n.word_search = None;
                n.crossword = None;
                let ai_mode = o.assess_review.as_ref().and_then(|s| s.ai_mode);
                let wanted = n
                    .assess_review
                    .as_ref()
                    .or(o.assess_review.as_ref())
                    .map_or(most_at_build(kind), |s| s.questions_per_play as u32);
                n.assess_review = Some(WordPuzzlesBankSettings {
                    questions_per_play: wanted.min(u8::MAX as u32) as u8,
                    ai_mode,
                });
            }
        }
        _ => {}
    }
    // The editor's per-play value, clamped to what fits
    if let Some(value) = clamped_questions_per_play(&body) {
        set_questions_per_play(&mut body, value);
    }
    body
}

/// The second line of a new JIG's cover
const COVER_SUBTITLE: &str = "Assess & Review";

/// The longest topic that fits across the cover in the largest text
const COVER_LARGE_CHARS: usize = 28;

/// The cover of a new Assess & Review JIG: the theme and one text sticker with the topic and,
/// on a line of its own, "Assess & Review".
pub fn cover_body(theme: ThemeId, topic: &str) -> Body {
    let mut data = cover::ModuleData::new_with_mode_and_theme((), theme);
    if let Some(content) = data.content.as_mut() {
        let (topic_size, subtitle_size) = if topic.chars().count() > COVER_LARGE_CHARS {
            ("H2", "P1")
        } else {
            ("H1", "H2")
        };
        // `Text::value_from_str` pastes the text in unescaped; build the same JSON safely.
        let value = serde_json::json!({
            "version": "0.1.0",
            "content": [
                { "align": "Center", "children": [{ "text": topic, "element": topic_size }] },
                { "align": "Center", "children": [{ "text": COVER_SUBTITLE, "element": subtitle_size }] },
            ]
        });
        // Reuse the default text sticker (and its position) when there is one.
        let existing = content
            .base
            .stickers
            .iter_mut()
            .find_map(|sticker| match sticker {
                Sticker::Text(text) => Some(text),
                _ => None,
            });
        match existing {
            Some(text) => text.value = value.to_string(),
            None => content
                .base
                .stickers
                .push(Sticker::Text(Text::from_value(value.to_string()))),
        }
    }
    Body::Cover(data)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::audio::AudioId;
    use crate::domain::jig::assess_review::{compute_fits, AssessReviewBrief};
    use crate::domain::module::body::{word_puzzles::WordLanguage, Audio};
    use crate::media::MediaLibrary;

    fn bank(n: usize) -> QuestionBank {
        const WORDS: [&str; 10] = [
            "menorah", "dreidel", "latkes", "oil", "candles", "gelt", "temple", "maccabee",
            "shamash", "miracle",
        ];
        let mut questions: Vec<Question> = (0..n)
            .map(|i| Question {
                id: QuestionId::from_u128(i as u128 + 1),
                question: format!("Question \"{i}\"?"),
                answer: if i < WORDS.len() {
                    WORDS[i].to_string()
                } else {
                    format!("answer number {i}")
                },
                fits: vec![],
                source_ref: None,
                audio: None,
            })
            .collect();
        compute_fits(&mut questions, WordLanguage::English);
        QuestionBank {
            questions,
            sources: vec![],
            brief: AssessReviewBrief {
                topic: Some("Hanukkah".into()),
                age_band: Some("7-9".into()),
                ..Default::default()
            },
        }
    }

    #[test]
    fn build_per_play_examples() {
        // 50-question bank, the four default activities
        let kinds = [
            ModuleKind::CardQuiz,
            ModuleKind::Matching,
            ModuleKind::Memory,
            ModuleKind::WordPuzzles,
        ];
        let got: Vec<u32> = kinds
            .iter()
            .map(|k| build_per_play(*k, 50, 4, 50))
            .collect();
        assert_eq!(got, vec![12, 12, 8, 8]);
        let got: Vec<u32> = kinds
            .iter()
            .map(|k| build_per_play(*k, 20, 4, 20))
            .collect();
        assert_eq!(got, vec![5, 4, 5, 5]);
        assert_eq!(build_per_play(ModuleKind::WordPuzzles, 20, 4, 3), 3);
    }

    #[test]
    fn ranges() {
        assert_eq!(per_play_range(ModuleKind::Matching, 50), (4, 48, 4));
        assert_eq!(per_play_range(ModuleKind::Matching, 10), (4, 8, 4));
        assert_eq!(per_play_range(ModuleKind::Memory, 50), (4, 12, 1));
        assert_eq!(per_play_range(ModuleKind::WordPuzzles, 40), (4, 15, 1));
        assert_eq!(per_play_range(ModuleKind::CardQuiz, 3), (3, 3, 1));
        assert_eq!(clamp_per_play(ModuleKind::Matching, 11, 50), 8);
        assert_eq!(clamp_per_play(ModuleKind::CardQuiz, 30, 20), 20);
    }

    #[test]
    fn card_bodies_are_derived_and_complete() {
        let bank = bank(30);
        for kind in [
            ModuleKind::CardQuiz,
            ModuleKind::Matching,
            ModuleKind::Memory,
            ModuleKind::Flashcards,
        ] {
            let body =
                new_activity_body(kind, &bank, ThemeId::Chanukah, 8, Default::default()).unwrap();
            assert!(body.is_complete(), "{kind:?}");
            assert_eq!(questions_per_play(&body), Some(8));
            assert_eq!(body.kind(), kind);
        }
    }

    #[test]
    fn word_puzzles_body_is_complete_with_many_words() {
        let mut bank = bank(10);
        // 40 one-word answers
        let words: Vec<String> = (0..40)
            .map(|i| {
                let a = (b'a' + (i / 26) as u8) as char;
                let b = (b'a' + (i % 26) as u8) as char;
                format!("word{a}{b}")
            })
            .collect();
        for (i, w) in words.iter().enumerate() {
            bank.questions.push(Question {
                id: QuestionId::from_u128(1000 + i as u128),
                question: format!("Clue {i}"),
                answer: w.clone(),
                fits: vec![],
                source_ref: None,
                audio: None,
            });
        }
        bank.compute_fits();
        let body = new_activity_body(
            ModuleKind::WordPuzzles,
            &bank,
            ThemeId::Chanukah,
            8,
            word_puzzles_mode_for(Some("7-9")),
        )
        .unwrap();
        let Body::WordPuzzles(data) = &body else {
            panic!()
        };
        let content = data.content.as_ref().unwrap();
        assert_eq!(content.words.len(), 50);
        assert_eq!(content.mode, word_puzzles::Mode::Crossword);
        assert!(content.is_complete());
        assert_eq!(content.words[0].id, bank.questions[0].id.0);
        assert_eq!(questions_per_play(&body), Some(8));
    }

    #[test]
    fn voiceovers_go_on_the_question_side() {
        let mut bank = bank(10);
        let audio = Audio {
            id: AudioId(uuid::Uuid::from_u128(7)),
            lib: MediaLibrary::User,
        };
        bank.questions[1].audio = Some(audio.clone());
        for kind in [
            ModuleKind::CardQuiz,
            ModuleKind::Matching,
            ModuleKind::Memory,
            ModuleKind::Flashcards,
        ] {
            let (pairs, _) = card_pairs(&bank, kind);
            assert_eq!(pairs[1].0.audio, Some(audio.clone()));
            assert_eq!(pairs[1].1.audio, None);
            assert_eq!(pairs[0].0.audio, None);
        }
        let id = bank.questions[1].id.0;
        let words = word_items(&bank);
        let word = words.iter().find(|w| w.id == id).unwrap();
        assert_eq!(word.clue.audio, Some(audio));
        // banks saved before voiceovers still read
        let mut old = serde_json::to_value(&bank.questions[0]).unwrap();
        old.as_object_mut().unwrap().remove("audio");
        assert_eq!(serde_json::from_value::<Question>(old).unwrap().audio, None);
    }

    #[test]
    fn guard_keeps_stored_cards() {
        let bank = bank(12);
        let stored = new_activity_body(
            ModuleKind::CardQuiz,
            &bank,
            ThemeId::Jigzi,
            6,
            Default::default(),
        )
        .unwrap();
        let mut incoming = stored.clone();
        if let Body::CardQuiz(data) = &mut incoming {
            let c = data.content.as_mut().unwrap();
            c.base.pairs.truncate(1);
            c.base.question_ids.clear();
            c.base.theme = ThemeId::Purim;
            c.player_settings.n_rounds = 9;
        }
        let merged = guard_update(Some(stored), incoming, &bank);
        let Body::CardQuiz(data) = &merged else {
            panic!()
        };
        let c = data.content.as_ref().unwrap();
        assert_eq!(c.base.pairs.len(), 12);
        assert_eq!(c.base.question_ids.len(), 12);
        assert_eq!(c.base.theme, ThemeId::Purim);
        assert_eq!(c.player_settings.n_rounds, 9);
    }

    #[test]
    fn guard_clamps_per_play() {
        let bank = bank(30);
        // Memory "all pairs" (None) is clamped to the stepper's 12
        let stored = new_activity_body(
            ModuleKind::Memory,
            &bank,
            ThemeId::Jigzi,
            8,
            Default::default(),
        )
        .unwrap();
        let mut incoming = stored.clone();
        if let Body::MemoryGame(data) = &mut incoming {
            data.content
                .as_mut()
                .unwrap()
                .player_settings
                .pairs_to_display = None;
        }
        let merged = guard_update(Some(stored), incoming, &bank);
        assert_eq!(questions_per_play(&merged), Some(12));

        // an oversized card-quiz round count is clamped to the questions that fit
        let stored = new_activity_body(
            ModuleKind::CardQuiz,
            &bank,
            ThemeId::Jigzi,
            8,
            Default::default(),
        )
        .unwrap();
        let mut incoming = stored.clone();
        if let Body::CardQuiz(data) = &mut incoming {
            data.content.as_mut().unwrap().player_settings.n_rounds = u32::MAX;
        }
        let merged = guard_update(Some(stored), incoming, &bank);
        assert_eq!(questions_per_play(&merged), Some(30));

        // no overflow on a crafted matching body, and the served value is clamped
        let mut crafted = new_activity_body(
            ModuleKind::Matching,
            &bank,
            ThemeId::Jigzi,
            8,
            Default::default(),
        )
        .unwrap();
        if let Body::Matching(data) = &mut crafted {
            let settings = &mut data.content.as_mut().unwrap().player_settings;
            settings.n_rounds = u32::MAX;
            settings.n_choices = u8::MAX;
        }
        assert_eq!(questions_per_play(&crafted), Some(u32::MAX));
        assert_eq!(clamped_questions_per_play(&crafted), Some(28));
    }

    #[test]
    fn guard_never_empties_an_activity() {
        let bank = bank(12);
        let stored = new_activity_body(
            ModuleKind::Flashcards,
            &bank,
            ThemeId::Jigzi,
            6,
            Default::default(),
        )
        .unwrap();
        let empty = Body::Flashcards(Default::default());
        let merged = guard_update(Some(stored), empty.clone(), &bank);
        assert!(merged.is_complete());
        // stored empty, incoming with content: filled from the bank
        let mut incoming = new_activity_body(
            ModuleKind::Flashcards,
            &bank,
            ThemeId::Jigzi,
            6,
            Default::default(),
        )
        .unwrap();
        if let Body::Flashcards(data) = &mut incoming {
            data.content.as_mut().unwrap().base.pairs.clear();
        }
        let merged = guard_update(Some(empty), incoming, &bank);
        assert!(merged.is_complete());
    }

    #[test]
    fn rederive_rewrites_cards_and_clamps() {
        let big = bank(30);
        let small = bank(6);
        let body = new_activity_body(
            ModuleKind::CardQuiz,
            &big,
            ThemeId::Jigzi,
            12,
            Default::default(),
        )
        .unwrap();
        let body = rederive_body(body, &small);
        assert_eq!(questions_per_play(&body), Some(6));
        let Body::CardQuiz(data) = &body else {
            panic!()
        };
        assert_eq!(data.content.as_ref().unwrap().base.pairs.len(), 6);
    }

    #[test]
    fn cover_escapes_name() {
        let body = cover_body(ThemeId::Jigzi, "The \"Big\" Quiz");
        let Body::Cover(data) = &body else { panic!() };
        let Sticker::Text(text) = &data.content.as_ref().unwrap().base.stickers[0] else {
            panic!()
        };
        let value: serde_json::Value = serde_json::from_str(&text.value).unwrap();
        assert_eq!(
            value["content"][0]["children"][0]["text"],
            "The \"Big\" Quiz"
        );
        assert_eq!(value["content"][1]["children"][0]["text"], COVER_SUBTITLE);
        assert!(body.is_complete());
    }
}
