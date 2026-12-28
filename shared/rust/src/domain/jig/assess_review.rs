//! Assess & Review JIGs: one question bank on the JIG, dealt out across several game
//! activities each time a student plays.
//!
//! The bank is the source of truth. Each activity module keeps a normal body whose cards (or
//! words) are a copy derived from the bank (see [`bodies`]).

use macros::make_path_parts;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use super::JigId;
use crate::{
    api::endpoints::PathPart,
    domain::{
        ai_creator::AiCreatorJobId,
        meta::AgeRangeId,
        module::{
            body::{
                word_puzzles::{validate_word_with_limits, WordLanguage, SUGGESTION_LENGTH_LIMITS},
                Audio, ThemeId,
            },
            ModuleId, ModuleKind, StableModuleId,
        },
    },
};

pub mod bodies;
pub mod results;
pub mod themes;

wrap_uuid! {
    /// The id of one question in a JIG's question bank.
    pub struct QuestionId
}

/// The most questions a bank may hold
pub const MAX_BANK_QUESTIONS: usize = 50;
/// The fewest questions a brief may ask for
pub const MIN_QUESTION_COUNT: u8 = 5;
/// The most questions a brief may ask for
pub const MAX_QUESTION_COUNT: u8 = 50;
/// The most characters in a question. Longer ones run off the cards (see `get_card_font_size` in
/// the frontend, which shrinks text up to this length to fit) and are cut as Word Puzzles clues.
pub const MAX_QUESTION_CHARS: usize = 80;
/// The most characters in an answer, so it fits on a card
pub const MAX_ANSWER_CHARS: usize = 40;
/// The id of the Assess & Review JIG type in a brief
pub const JIG_TYPE_ASSESS_REVIEW: &str = "assess_review";

/// The activities an Assess & Review JIG can have, in build order.
pub const ACTIVITY_KINDS: [ModuleKind; 5] = [
    ModuleKind::CardQuiz,
    ModuleKind::Matching,
    ModuleKind::Memory,
    ModuleKind::WordPuzzles,
    ModuleKind::Flashcards,
];

/// Whether a module kind can be an Assess & Review activity
pub fn is_activity_kind(kind: ModuleKind) -> bool {
    ACTIVITY_KINDS.contains(&kind)
}

/// Whether a module kind is scored in Assess & Review plays
pub fn is_scored_activity(kind: ModuleKind) -> bool {
    matches!(
        kind,
        ModuleKind::CardQuiz | ModuleKind::Matching | ModuleKind::WordPuzzles
    )
}

/// The fewest dealt questions an activity can be played with
pub fn min_questions_for(kind: ModuleKind) -> usize {
    match kind {
        ModuleKind::WordPuzzles => crate::domain::module::body::word_puzzles::MIN_WORDS,
        _ => crate::config::MIN_LIST_WORDS,
    }
}

/// One question of the bank.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "AssessReviewQuestion"))]
pub struct Question {
    /// The id
    pub id: QuestionId,
    /// The prompt; also the crossword clue
    pub question: String,
    /// The one correct answer
    pub answer: String,
    /// The activities this question can go in; computed by the backend
    #[serde(default)]
    pub fits: Vec<ModuleKind>,
    /// Where it came from ("Lesson p.2" or a link's host); `None` when written by the AI
    #[serde(default)]
    pub source_ref: Option<String>,
    /// The voiceover of the question, recorded by the teacher
    #[serde(default)]
    pub audio: Option<Audio>,
}

impl Question {
    /// Whether the question can go in an activity of this kind
    pub fn fits(&self, kind: ModuleKind) -> bool {
        self.fits.contains(&kind)
    }
}

/// A JIG's question bank.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct QuestionBank {
    /// The questions (1 to [`MAX_BANK_QUESTIONS`]); answers are unique, case-insensitively
    pub questions: Vec<Question>,
    /// The material the questions were written from
    #[serde(default)]
    pub sources: Vec<SourceSummary>,
    /// What the AI Creator chat collected
    #[serde(default)]
    pub brief: AssessReviewBrief,
}

impl QuestionBank {
    /// The questions that fit an activity of this kind, in bank order
    pub fn fitting(&self, kind: ModuleKind) -> impl Iterator<Item = &Question> {
        self.questions.iter().filter(move |q| q.fits(kind))
    }

    /// How many questions fit an activity of this kind
    pub fn fitting_count(&self, kind: ModuleKind) -> usize {
        self.fitting(kind).count()
    }

    /// The language of the words, for Word Puzzles rules
    pub fn word_language(&self) -> WordLanguage {
        WordLanguage::from_code(&self.brief.language).unwrap_or(WordLanguage::English)
    }

    /// Recompute every question's `fits` (§4.4 of the spec).
    pub fn compute_fits(&mut self) {
        let language = self.word_language();
        compute_fits(&mut self.questions, language);
    }
}

/// Fill in each question's `fits`.
///
/// Every question fits the card activities. A question fits Word Puzzles when its answer
/// passes the module's own word rules for both modes and its grid form isn't used by an
/// earlier fitting question.
pub fn compute_fits(questions: &mut [Question], language: WordLanguage) {
    let mut seen = std::collections::HashSet::new();
    for question in questions.iter_mut() {
        let mut fits = vec![
            ModuleKind::CardQuiz,
            ModuleKind::Matching,
            ModuleKind::Memory,
            ModuleKind::Flashcards,
        ];
        if let Ok(form) =
            validate_word_with_limits(&question.answer, language, SUGGESTION_LENGTH_LIMITS)
        {
            if seen.insert(form) {
                fits.push(ModuleKind::WordPuzzles);
            }
        }
        question.fits = fits;
    }
}

/// A summary of one source the questions were written from.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SourceSummary {
    /// The file name or the page title
    pub name: String,
    /// What kind of source it is
    pub kind: SourceKind,
    /// The number of pages, for PDFs
    #[serde(default)]
    pub pages: Option<u32>,
}

/// The kind of a source.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum SourceKind {
    /// A PDF file
    Pdf,
    /// A plain text file
    Text,
    /// A web page
    Link,
}

impl SourceKind {
    /// The lowercase id stored in the database and used in query strings
    pub const fn as_str(&self) -> &'static str {
        match self {
            Self::Pdf => "pdf",
            Self::Text => "text",
            Self::Link => "link",
        }
    }

    /// From the lowercase id
    pub fn from_str_id(id: &str) -> Option<Self> {
        match id {
            "pdf" => Some(Self::Pdf),
            "text" => Some(Self::Text),
            "link" => Some(Self::Link),
            _ => None,
        }
    }
}

/// How hard the questions should be.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum Difficulty {
    /// Easy
    Easy,
    /// Medium (the default)
    Medium,
    /// Hard
    Hard,
}

impl Difficulty {
    /// The label shown in the brief
    pub const fn label(&self) -> &'static str {
        match self {
            Self::Easy => "Easy",
            Self::Medium => "Medium",
            Self::Hard => "Hard",
        }
    }
}

/// Assess & Review settings, stored on the JIG.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct AssessReviewSettings {
    /// Deal the questions out again on every play (otherwise every play gets the same deal)
    #[serde(default = "default_true")]
    pub reshuffle_every_play: bool,
    /// The topic
    #[serde(default)]
    pub topic: String,
}

fn default_true() -> bool {
    true
}

impl Default for AssessReviewSettings {
    fn default() -> Self {
        Self {
            reshuffle_every_play: true,
            topic: String::new(),
        }
    }
}

/// What the AI Creator chat collected.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(default)]
pub struct AssessReviewBrief {
    /// The JIG type ([`JIG_TYPE_ASSESS_REVIEW`])
    pub jig_type: Option<String>,
    /// The topic
    pub topic: Option<String>,
    /// The age ranges (metadata ids)
    pub age_ranges: Vec<AgeRangeId>,
    /// The uploaded material
    pub sources: Vec<SourceSummary>,
    /// The ids of the uploaded material
    pub source_ids: Vec<Uuid>,
    /// How many questions the bank should have ([`MIN_QUESTION_COUNT`] to [`MAX_QUESTION_COUNT`])
    pub question_count: Option<u8>,
    /// The activities, from [`ACTIVITY_KINDS`]
    pub activities: Vec<ModuleKind>,
    /// How hard the questions should be
    pub difficulty: Option<Difficulty>,
    /// The content language: "en" or "he"
    pub language: String,
    /// Word Puzzles' age band id: "4-6", "7-9" or "10-13"
    pub age_band: Option<String>,
    /// The teacher answered the Sources step (added sources, or chose to skip)
    pub sources_done: bool,
    /// How many questions the current sources support; cleared when the sources change
    pub source_capacity: Option<u8>,
    /// The teacher allowed questions beyond the sources
    pub allow_general_knowledge: bool,
    /// The theme the AI picked; the build uses it
    pub theme: Option<ThemeId>,
}

impl Default for AssessReviewBrief {
    fn default() -> Self {
        Self {
            jig_type: None,
            topic: None,
            age_ranges: Vec::new(),
            sources: Vec::new(),
            source_ids: Vec::new(),
            question_count: None,
            activities: Vec::new(),
            difficulty: None,
            language: "en".to_string(),
            age_band: None,
            sources_done: false,
            source_capacity: None,
            allow_general_knowledge: false,
            theme: None,
        }
    }
}

impl AssessReviewBrief {
    /// The required fields that are still missing, in order
    pub fn missing(&self) -> Vec<BriefField> {
        let mut missing = Vec::new();
        if self.jig_type.is_none() {
            missing.push(BriefField::JigType);
        }
        if self.topic.as_deref().map_or(true, |t| t.trim().is_empty()) {
            missing.push(BriefField::Topic);
        }
        if self.age_ranges.is_empty() {
            missing.push(BriefField::AgeGroup);
        }
        if self.question_count.is_none() {
            missing.push(BriefField::NumberOfQuestions);
        }
        if self.activities.is_empty() {
            missing.push(BriefField::Activities);
        }
        missing
    }

    /// The topic, trimmed, or an empty string
    pub fn topic_text(&self) -> String {
        self.topic.as_deref().unwrap_or_default().trim().to_string()
    }
}

/// A required field of the brief.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum BriefField {
    /// The JIG type
    JigType,
    /// The topic
    Topic,
    /// The age group
    AgeGroup,
    /// The number of questions
    NumberOfQuestions,
    /// The activities
    Activities,
}

impl BriefField {
    /// The lowercase label used in "Still missing: …"
    pub const fn label(&self) -> &'static str {
        match self {
            Self::JigType => "JIG type",
            Self::Topic => "topic",
            Self::AgeGroup => "age group",
            Self::NumberOfQuestions => "number of questions",
            Self::Activities => "activities",
        }
    }
}

/// One activity of a play, as the deal sees it.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct DealActivity {
    /// The module
    pub stable_module_id: StableModuleId,
    /// Its kind
    pub kind: ModuleKind,
    /// How many questions it plays
    pub questions_per_play: u32,
}

/// The questions one activity got in a play.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct DealEntry {
    /// The module
    pub stable_module_id: StableModuleId,
    /// The dealt questions, in play order; empty when the activity is skipped this play
    pub question_ids: Vec<QuestionId>,
}

/// SplitMix64: a small, good-enough PRNG, so `deal` needs no dependency.
struct SplitMix64(u64);

impl SplitMix64 {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// A number in `0..n` (n > 0)
    fn below(&mut self, n: usize) -> usize {
        (self.next() % n as u64) as usize
    }
}

/// Shuffle a slice in place with a seed (Fisher–Yates).
pub fn shuffle_with_seed<T>(items: &mut [T], seed: u64) {
    let mut rng = SplitMix64(seed);
    for i in (1..items.len()).rev() {
        let j = rng.below(i + 1);
        items.swap(i, j);
    }
}

/// A seed that never changes for a JIG: its id's first four bytes (fits in `u32`).
pub fn fixed_seed(jig_id: JigId) -> u64 {
    let bytes = jig_id.0.as_bytes();
    u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as u64
}

/// Deal the bank out to the activities of one play.
///
/// Question ids are shuffled with `seed`. Word Puzzles activities pick first (only they
/// restrict which questions fit), then the others, each in module order; each takes the next
/// unused questions that fit it until it has `questions_per_play`. A question is used at most
/// once. An activity that would get fewer than it can play with gets nothing, and its
/// questions go back to the pool. The result is in module order.
pub fn deal(questions: &[Question], activities: &[DealActivity], seed: u64) -> Vec<DealEntry> {
    let mut order: Vec<usize> = (0..questions.len()).collect();
    shuffle_with_seed(&mut order, seed);
    let mut used = vec![false; questions.len()];
    let mut dealt: Vec<Vec<QuestionId>> = vec![Vec::new(); activities.len()];

    let picking_order = activities
        .iter()
        .enumerate()
        .filter(|(_, a)| a.kind == ModuleKind::WordPuzzles)
        .chain(
            activities
                .iter()
                .enumerate()
                .filter(|(_, a)| a.kind != ModuleKind::WordPuzzles),
        )
        .map(|(index, _)| index)
        .collect::<Vec<_>>();

    for index in picking_order {
        let activity = &activities[index];
        let want = activity.questions_per_play as usize;
        let mut picked = Vec::new();
        for &q in &order {
            if picked.len() >= want {
                break;
            }
            if !used[q] && questions[q].fits(activity.kind) {
                picked.push(q);
            }
        }
        if picked.len() < min_questions_for(activity.kind) || want == 0 {
            continue;
        }
        for &q in &picked {
            used[q] = true;
        }
        dealt[index] = picked.into_iter().map(|q| questions[q].id).collect();
    }

    activities
        .iter()
        .zip(dealt)
        .map(|(activity, question_ids)| DealEntry {
            stable_module_id: activity.stable_module_id,
            question_ids,
        })
        .collect()
}

// ---------------------------------------------------------------------------------------------
// Endpoints on a JIG (paths and bodies)
// ---------------------------------------------------------------------------------------------

make_path_parts!(QuestionBankGetDraftPath => "/v1/jig/{}/question-bank/draft" => JigId);
make_path_parts!(QuestionBankGetLivePath => "/v1/jig/{}/question-bank/live" => JigId);
make_path_parts!(QuestionBankUpdatePath => "/v1/jig/{}/question-bank" => JigId);
make_path_parts!(AssessReviewUpdatePath => "/v1/jig/{}/assess-review" => JigId);
make_path_parts!(AssessReviewThemePath => "/v1/jig/{}/assess-review/theme" => JigId);

/// A JIG's question bank, its settings and its activities.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct QuestionBankResponse {
    /// The bank. For anyone but the JIG's owner, `sources` and `brief` are left empty.
    pub bank: QuestionBank,
    /// The JIG's Assess & Review settings
    pub settings: AssessReviewSettings,
    /// The activity modules, in module order, with how many questions each plays
    pub activities: Vec<DealActivity>,
    /// For the owner only: their AI Creator build of this JIG that hasn't finished (AR6 can
    /// resume it). `None` for anyone else.
    #[serde(default)]
    pub unfinished_job: Option<AiCreatorJobId>,
}

/// One question as the teacher saves it.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct QuestionInput {
    /// The id (a new question gets a new id from the frontend)
    pub id: QuestionId,
    /// The question
    pub question: String,
    /// The answer
    pub answer: String,
    /// Where it came from
    #[serde(default)]
    pub source_ref: Option<String>,
    /// The voiceover of the question
    #[serde(default)]
    pub audio: Option<Audio>,
}

/// Save the whole bank.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct QuestionBankUpdateRequest {
    /// The questions, in order
    pub questions: Vec<QuestionInput>,
}

/// Change the Assess & Review settings.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct AssessReviewUpdateRequest {
    /// Reshuffle on every play
    #[serde(default)]
    pub reshuffle_every_play: Option<bool>,
}

/// Change the theme of the JIG and its modules.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct AssessReviewThemeRequest {
    /// The theme
    pub theme: ThemeId,
    /// The modules to change; `None` for the JIG and every module
    #[serde(default)]
    pub module_ids: Option<Vec<ModuleId>>,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn q(n: u128, answer: &str) -> Question {
        Question {
            id: QuestionId::from_u128(n),
            question: format!("Question {n}?"),
            answer: answer.to_string(),
            fits: Vec::new(),
            source_ref: None,
            audio: None,
        }
    }

    fn bank(answers: &[&str]) -> Vec<Question> {
        let mut questions: Vec<Question> = answers
            .iter()
            .enumerate()
            .map(|(i, a)| q(i as u128 + 1, a))
            .collect();
        compute_fits(&mut questions, WordLanguage::English);
        questions
    }

    fn activity(n: u128, kind: ModuleKind, count: u32) -> DealActivity {
        DealActivity {
            stable_module_id: StableModuleId::from_u128(n),
            kind,
            questions_per_play: count,
        }
    }

    fn numbered(n: usize) -> Vec<String> {
        // one-word, distinct answers: "Alpha", "Bravo", ... with letters only
        const WORDS: [&str; 26] = [
            "alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india",
            "juliet", "kilo", "lima", "mike", "november", "oscar", "papa", "quebec", "romeo",
            "sierra", "tango", "uniform", "victor", "whiskey", "xray", "yankee", "zulu",
        ];
        (0..n)
            .map(|i| {
                if i < WORDS.len() {
                    WORDS[i].to_string()
                } else {
                    format!("{} {}", WORDS[i % 26], i)
                }
            })
            .collect()
    }

    #[test]
    fn fit_rule_english() {
        let qs = bank(&[
            "Menorah",
            "Judah Maccabee",
            "oil",
            "42",
            "it",
            "MENORAH",
            "Tu B'Shvat",
            "extraordinarily",
        ]);
        let wp: Vec<bool> = qs.iter().map(|q| q.fits(ModuleKind::WordPuzzles)).collect();
        // phrase without spaces fits (JUDAHMACCABEE is 13 letters: too long)
        assert_eq!(
            wp,
            vec![true, false, true, false, false, false, true, false]
        );
        assert!(qs.iter().all(|q| q.fits(ModuleKind::CardQuiz)
            && q.fits(ModuleKind::Matching)
            && q.fits(ModuleKind::Memory)
            && q.fits(ModuleKind::Flashcards)));
    }

    #[test]
    fn fit_rule_hebrew_nikud_and_final_forms() {
        let mut qs = vec![
            q(1, "שַׁבָּת"),      // with nikud
            q(2, "שבת"),      // same grid form as 1: a duplicate
            q(3, "מלך"),      // final form
            q(4, "מלכים"),    // a different word
            q(7, "מֶלֶךְ"),      // nikud on a final form: same grid form as 3, a duplicate
            q(5, "Shabbat"),  // wrong language
            q(6, "בית כנסת"), // phrase: spaces dropped, 7 letters
        ];
        compute_fits(&mut qs, WordLanguage::Hebrew);
        let wp: Vec<bool> = qs.iter().map(|q| q.fits(ModuleKind::WordPuzzles)).collect();
        assert_eq!(wp, vec![true, false, true, true, false, false, true]);
    }

    #[test]
    fn deal_no_repeats_and_fits() {
        let answers = numbered(40);
        let mut answers: Vec<&str> = answers.iter().map(String::as_str).collect();
        // make some answers multi-word, so they can't go in Word Puzzles
        answers[0] = "two words here";
        answers[1] = "another long answer";
        let qs = bank(&answers);
        let acts = vec![
            activity(1, ModuleKind::CardQuiz, 10),
            activity(2, ModuleKind::Matching, 8),
            activity(3, ModuleKind::Memory, 6),
            activity(4, ModuleKind::WordPuzzles, 8),
        ];
        for seed in 0..50 {
            let entries = deal(&qs, &acts, seed);
            let mut all: Vec<QuestionId> = entries
                .iter()
                .flat_map(|e| e.question_ids.clone())
                .collect();
            let n = all.len();
            all.sort_by_key(|id| id.0);
            all.dedup();
            assert_eq!(all.len(), n, "a question repeated");
            for (entry, act) in entries.iter().zip(&acts) {
                assert_eq!(entry.question_ids.len(), act.questions_per_play as usize);
                for id in &entry.question_ids {
                    let question = qs.iter().find(|q| q.id == *id).unwrap();
                    assert!(question.fits(act.kind));
                }
            }
        }
    }

    #[test]
    fn deal_word_puzzles_gets_scarce_answers() {
        // 4 one-word answers, 16 multi-word ones; WP is last in module order
        let answers = numbered(20);
        let mut answers: Vec<String> = answers;
        for a in answers.iter_mut().skip(4) {
            *a = format!("{a} and more words");
        }
        let answers: Vec<&str> = answers.iter().map(String::as_str).collect();
        let qs = bank(&answers);
        let acts = vec![
            activity(1, ModuleKind::CardQuiz, 8),
            activity(2, ModuleKind::Matching, 8),
            activity(3, ModuleKind::WordPuzzles, 4),
        ];
        for seed in 0..20 {
            let entries = deal(&qs, &acts, seed);
            assert_eq!(entries[2].question_ids.len(), 4);
        }
    }

    #[test]
    fn deal_module_order_and_same_seed() {
        let answers = numbered(30);
        let answers: Vec<&str> = answers.iter().map(String::as_str).collect();
        let qs = bank(&answers);
        let acts = vec![
            activity(1, ModuleKind::CardQuiz, 5),
            activity(2, ModuleKind::WordPuzzles, 5),
            activity(3, ModuleKind::Flashcards, 5),
        ];
        let a = deal(&qs, &acts, 7);
        let b = deal(&qs, &acts, 7);
        assert_eq!(a, b);
        let ids: Vec<_> = a.iter().map(|e| e.stable_module_id).collect();
        assert_eq!(
            ids,
            acts.iter().map(|a| a.stable_module_id).collect::<Vec<_>>()
        );
        let c = deal(&qs, &acts, 8);
        assert_ne!(a, c);
    }

    #[test]
    fn deal_short_bank() {
        let answers = numbered(7);
        let answers: Vec<&str> = answers.iter().map(String::as_str).collect();
        let qs = bank(&answers);
        let acts = vec![
            activity(1, ModuleKind::WordPuzzles, 6),
            activity(2, ModuleKind::CardQuiz, 12),
            activity(3, ModuleKind::Memory, 8),
        ];
        let entries = deal(&qs, &acts, 3);
        // WP takes 6, card-quiz gets the last one: too few, so it gets none and the
        // memory game can't reach 2 either.
        assert_eq!(entries[0].question_ids.len(), 6);
        assert!(entries[1].question_ids.is_empty());
        assert!(entries[2].question_ids.is_empty());

        let acts = vec![
            activity(1, ModuleKind::CardQuiz, 12),
            activity(2, ModuleKind::WordPuzzles, 6),
        ];
        let entries = deal(&qs[..3], &acts, 3);
        // too few for WP: its questions go back to the pool for card-quiz
        assert!(entries[1].question_ids.is_empty());
        assert_eq!(entries[0].question_ids.len(), 3);
    }

    #[test]
    fn deal_zero_activities_and_empty_bank() {
        let answers = numbered(5);
        let answers: Vec<&str> = answers.iter().map(String::as_str).collect();
        let qs = bank(&answers);
        assert!(deal(&qs, &[], 1).is_empty());
        let entries = deal(&[], &[activity(1, ModuleKind::CardQuiz, 4)], 1);
        assert_eq!(entries.len(), 1);
        assert!(entries[0].question_ids.is_empty());
    }

    #[test]
    fn brief_missing_and_defaults() {
        let brief: AssessReviewBrief = serde_json::from_str("{}").unwrap();
        assert_eq!(brief.language, "en");
        assert_eq!(
            brief.missing(),
            vec![
                BriefField::JigType,
                BriefField::Topic,
                BriefField::AgeGroup,
                BriefField::NumberOfQuestions,
                BriefField::Activities
            ]
        );
        assert_eq!(
            serde_json::to_string(&BriefField::NumberOfQuestions).unwrap(),
            "\"number_of_questions\""
        );
    }

    #[test]
    fn fixed_seed_fits_u32() {
        let id = JigId(Uuid::from_u128(u128::MAX));
        assert_eq!(fixed_seed(id), u32::MAX as u64);
    }
}
