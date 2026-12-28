//! Types for Jig short codes for sharing

use std::collections::{HashMap, HashSet};

use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{api::endpoints::PathPart, domain::module::StableModuleId};

use super::{
    assess_review::{DealEntry, QuestionId},
    JigId, JigPlayerSettings, JigResponse,
};

/// Four-digit code identifying a Jig player session
#[derive(Serialize, Deserialize, Debug, Copy, Clone, PathPart, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[cfg_attr(feature = "backend", sqlx(transparent))]
pub struct JigCode(pub i32);

impl ToString for JigCode {
    fn to_string(&self) -> String {
        format!("{:06}", self.0)
    }
}

make_path_parts!(JigPlayerSessionCreatePath => "/v1/jig/codes");

/// Request to create a jig code.
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct JigPlayerSessionCreateRequest {
    /// ID of the Jig that the session is for
    pub jig_id: JigId,

    /// Display name
    pub name: Option<String>,

    /// Settings for the session
    pub settings: JigPlayerSettings,
}

/// Response from creating a jig code.
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct JigPlayerSessionCreateResponse {
    /// Four-digit code identifying a Jig player session
    pub index: JigCode,
}

make_path_parts!(JigCodePath => "/v1/jig/codes/{}" => JigCode);

/// Request to update a jig code.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct JigCodeUpdateRequest {
    /// Display name
    #[cfg_attr(feature = "ts", ts(as = "Option<String>"))]
    pub name: Option<Option<String>>,

    /// Settings for the session
    pub settings: Option<JigPlayerSettings>,
}

/// Over-the-wire representation of a jig player session
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigCodeResponse {
    /// Four-digit code identifying a Jig player session
    pub index: JigCode,

    /// Id of Jig this code is for.
    pub jig_id: JigId,

    /// Display name.
    pub name: Option<String>,

    /// Settings for the player session.
    pub settings: JigPlayerSettings,

    /// When the code was created
    pub created_at: DateTime<Utc>,

    /// When the code expires
    pub expires_at: DateTime<Utc>,
}

make_path_parts!(JigCodeListPath => "/v1/jig/codes");

/// Request for jig code list
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct JigCodeListRequest {
    /// Jig id
    #[serde(default)]
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub jig_id: Option<JigId>,
}

/// Lists all jig player sessions associated with a jig
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigCodeListResponse {
    /// Vector of the jig codes
    pub codes: Vec<JigCodeResponse>,
}

make_path_parts!(JigsWithCodesPath => "/v1/jig/codes/jig-codes");

/// Lists all jig player sessions associated with a jig
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigsWithCodesResponse {
    /// Vector of the jig that have jig codes
    pub jigs: Vec<JigWithCodes>,
}

/// Jig with codes
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigWithCodes {
    /// jig
    pub jig: JigResponse,
    /// codes
    pub codes: Vec<JigCodeResponse>,
}

make_path_parts!(JigCodeSessionsPath => "/v1/jig/codes/{}/sessions" => JigCode);

/// Lists all jig player sessions associated with a jig
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigCodeSessionsListResponse {
    /// Vector of the jig sessions
    pub sessions: Vec<JigCodeSessionResponse>,
}

/// Lists all jig player sessions associated with a jig
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigCodeSessionResponse {
    /// code
    pub code: JigCode,
    /// Playing's name
    pub players_name: Option<String>,
    /// star time
    pub started_at: DateTime<Utc>,
    /// end time
    pub finished_at: Option<DateTime<Utc>>,
    /// information about the session
    pub info: Option<JigPlaySession>,
}

/// Play session
#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySession {
    /// modules
    #[serde(default)]
    pub modules: Vec<JigPlaySessionModule>,
    /// Modules just visited
    #[serde(default)]
    pub visited: HashSet<StableModuleId>,
    /// Assess & Review JIGs: the seed of this play's deal
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub seed: Option<u64>,
    /// Assess & Review JIGs: the questions each activity got in this play
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub deal: Vec<DealEntry>,
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySession {
    fn get_points_earned(&self) -> PointsEarned {
        let mut available = 0.0;
        let mut earned = 0.0;
        for module in &self.modules {
            let module_points = module.get_points_earned();
            available += module_points.available;
            earned += module_points.earned;
        }
        PointsEarned { available, earned }
    }
}

/// modules
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum JigPlaySessionModule {
    /// Matching
    Matching(JigPlaySessionMatching),
    /// Card quiz
    CardQuiz(JigPlaySessionCardQuiz),
    /// Drag and drop
    DragDrop(JigPlaySessionDragDrop),
    /// Answer this
    FindAnswer(JigPlaySessionFindAnswer),
    /// Tracing
    Tracing(JigPlaySessionTracing),
    /// Word Puzzles
    WordPuzzles(JigPlaySessionWordPuzzles),
    /// A game of the Alef-Bet Wheel or the Shoresh Wheel
    Wheel(JigPlaySessionWheel),
    /// Dig Site
    DigSite(JigPlaySessionDigSite),
    /// Say It
    SayIt(JigPlaySessionSayIt),
}

impl JigPlaySessionModule {
    /// get stable module id
    pub fn stable_module_id(&self) -> StableModuleId {
        match self {
            Self::Matching(module) => module.stable_module_id,
            Self::CardQuiz(module) => module.stable_module_id,
            Self::DragDrop(module) => module.stable_module_id,
            Self::FindAnswer(module) => module.stable_module_id,
            Self::Tracing(module) => module.stable_module_id,
            Self::WordPuzzles(module) => module.stable_module_id,
            Self::Wheel(module) => module.stable_module_id,
            Self::DigSite(module) => module.stable_module_id,
            Self::SayIt(module) => module.stable_module_id,
        }
    }
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionModule {
    fn get_points_earned(&self) -> PointsEarned {
        match self {
            JigPlaySessionModule::Matching(module) => module.get_points_earned(),
            JigPlaySessionModule::CardQuiz(module) => module.get_points_earned(),
            JigPlaySessionModule::DragDrop(module) => module.get_points_earned(),
            JigPlaySessionModule::FindAnswer(module) => module.get_points_earned(),
            JigPlaySessionModule::Tracing(module) => module.get_points_earned(),
            JigPlaySessionModule::WordPuzzles(module) => module.get_points_earned(),
            JigPlaySessionModule::Wheel(module) => module.get_points_earned(),
            JigPlaySessionModule::DigSite(module) => module.get_points_earned(),
            JigPlaySessionModule::SayIt(module) => module.get_points_earned(),
        }
    }
}

/// get points earned trait
pub trait JigPlaySessionModuleGetPointsEarned {
    /// get points earned method
    fn get_points_earned(&self) -> PointsEarned;
}

/// Jig play session module points earned
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct PointsEarned {
    /// available points to earn
    pub available: f32,
    /// points actually earned
    pub earned: f32,
}
impl std::fmt::Display for PointsEarned {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}|{}", self.earned, self.available)
    }
}
impl PointsEarned {
    /// get percent of points earned
    pub fn percent(&self) -> u16 {
        let output = (self.earned / self.available) * 100.00;
        output as u16
    }
}

/// matching module
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionMatching {
    /// related module id
    pub stable_module_id: StableModuleId,

    /// list of rounds for this module
    pub rounds: Vec<HashMap<usize, JigPlaySessionMatchingCard>>,
}

impl JigPlaySessionMatching {
    /// create new from module id
    pub fn new(stable_module_id: StableModuleId) -> Self {
        Self {
            stable_module_id,
            rounds: vec![],
        }
    }
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionMatching {
    fn get_points_earned(&self) -> PointsEarned {
        let mut available = 0.0;
        let mut earned = 0.0;
        for round in &self.rounds {
            for (_, card) in round {
                available += 1.0;
                earned += match card.failed_tries {
                    0 => 1.0,
                    1 => 0.5,
                    _ => 0.0,
                };
            }
        }
        PointsEarned { available, earned }
    }
}

///
#[derive(Clone, Debug, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionMatchingCard {
    /// unsuccessful try count
    pub failed_tries: u16,
    /// Assess & Review JIGs: the question-bank id of the card's pair
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub question_id: Option<QuestionId>,
}

/// CardQuiz module
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionCardQuiz {
    /// related module id
    pub stable_module_id: StableModuleId,

    /// list of rounds for this module
    pub rounds: Vec<JigPlaySessionCardQuizRound>,
}

impl JigPlaySessionCardQuiz {
    /// create new from module id
    pub fn new(stable_module_id: StableModuleId) -> Self {
        Self {
            stable_module_id,
            rounds: Vec::new(),
        }
    }
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionCardQuiz {
    fn get_points_earned(&self) -> PointsEarned {
        let mut available = 0.0;
        let mut earned = 0.0;
        for card in &self.rounds {
            available += 1.0;
            earned += match card.failed_tries {
                0 => 1.0,
                1 => 0.5,
                _ => 0.0,
            };
        }
        PointsEarned { available, earned }
    }
}

///
#[derive(Clone, Debug, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionCardQuizRound {
    /// index of card
    pub card_index: usize,

    /// unsuccessful try count
    pub failed_tries: u16,

    /// Assess & Review JIGs: the question-bank id of the round's pair
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub question_id: Option<QuestionId>,
}

/// Drag and drop module
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionDragDrop {
    /// related module id
    pub stable_module_id: StableModuleId,

    /// list of rounds for this module. key is index in module.items.
    /// HashMap instead of Vec because not all items in modules.items are interactive.
    pub items: HashMap<usize, JigPlaySessionDragDropItem>,
}

impl JigPlaySessionDragDrop {
    /// create new from module id
    pub fn new(stable_module_id: StableModuleId) -> Self {
        Self {
            stable_module_id,
            items: HashMap::new(),
        }
    }
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionDragDrop {
    fn get_points_earned(&self) -> PointsEarned {
        let mut available = 0.0;
        let mut earned = 0.0;
        for card in self.items.values() {
            available += 1.0;
            earned += match card.failed_tries {
                0 => 1.0,
                1 => 0.5,
                _ => 0.0,
            };
        }
        PointsEarned { available, earned }
    }
}

///
#[derive(Clone, Debug, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionDragDropItem {
    /// unsuccessful try count
    pub failed_tries: u16,
}

/// Drag and drop module
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionFindAnswer {
    /// related module id
    pub stable_module_id: StableModuleId,

    /// list of rounds for this module
    pub items: Vec<JigPlaySessionFindAnswerItem>,
}

impl JigPlaySessionFindAnswer {
    /// create new from module id
    pub fn new(stable_module_id: StableModuleId) -> Self {
        Self {
            stable_module_id,
            items: Vec::new(),
        }
    }
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionFindAnswer {
    fn get_points_earned(&self) -> PointsEarned {
        let mut available = 0.0;
        let mut earned = 0.0;
        for card in &self.items {
            available += 1.0;
            earned += match card.failed_tries {
                0 => 1.0,
                1 => 0.5,
                _ => 0.0,
            };
        }
        PointsEarned { available, earned }
    }
}

///
#[derive(Clone, Debug, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionFindAnswerItem {
    /// unsuccessful try count
    pub failed_tries: u16,
}

/// Tracing module
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionTracing {
    /// related module id
    pub stable_module_id: StableModuleId,

    /// one entry per item, in the same order as the module's items
    pub items: Vec<JigPlaySessionTracingItem>,
}

impl JigPlaySessionTracing {
    /// create new from module id and the module's item ids
    pub fn new(stable_module_id: StableModuleId, item_ids: impl IntoIterator<Item = Uuid>) -> Self {
        Self {
            stable_module_id,
            items: item_ids
                .into_iter()
                .map(|item_id| JigPlaySessionTracingItem {
                    item_id,
                    best_score: None,
                    tries: 0,
                })
                .collect(),
        }
    }
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionTracing {
    fn get_points_earned(&self) -> PointsEarned {
        let available = self.items.len() as f32;
        let earned = self
            .items
            .iter()
            .map(|item| item.best_score.unwrap_or(0) as f32 / 100.0)
            .sum();
        PointsEarned { available, earned }
    }
}

/// One traced item
#[derive(Clone, Debug, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionTracingItem {
    /// the item's id ([`TraceItem::id`](crate::domain::module::body::tracing::TraceItem))
    pub item_id: Uuid,
    /// best score of the finished tries, 0–100; `None` if never finished
    pub best_score: Option<u8>,
    /// finished (scored) tries
    pub tries: u16,
}

/// Word Puzzles module: the best attempt of one module visit, reported once.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionWordPuzzles {
    /// related module id
    pub stable_module_id: StableModuleId,
    /// best score of the finished attempts, 0–100; `None` if never finished
    pub best_score: Option<u8>,
    /// words in the puzzle (placed crossword entries only)
    pub words_total: u8,
    /// words found or solved in the best attempt
    pub best_words_found: u8,
    /// hints used in the best attempt
    pub hints_used_on_best: u8,
    /// each word of the best attempt: found, and with a hint (placed words only)
    #[serde(default)]
    pub best_words: Vec<JigPlaySessionWordResult>,
}

/// One word of a Word Puzzles attempt.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionWordResult {
    /// The word's id; in Assess & Review JIGs, the question-bank id
    pub word_id: Uuid,
    /// Found or solved
    pub found: bool,
    /// A hint was used on it
    pub hinted: bool,
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionWordPuzzles {
    fn get_points_earned(&self) -> PointsEarned {
        PointsEarned {
            available: 1.0,
            earned: self.best_score.unwrap_or(0) as f32 / 100.0,
        }
    }
}

/// Alef-Bet Wheel or Shoresh Wheel module: a finished attempt at one of its games. The JIG player
/// keeps the best one of a play.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionWheel {
    /// related module id
    pub stable_module_id: StableModuleId,
    /// what was asked, in order
    pub items: Vec<JigPlaySessionWheelItem>,
}

/// One question, word, verb or round of a wheel game.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionWheelItem {
    /// What was asked, for the teacher to read. The games draw their questions while they are
    /// played, so the module's body does not have it.
    pub label: String,
    /// points earned
    pub points: u16,
    /// the most points it could give
    pub max_points: u16,
    /// wrong answers
    pub mistakes: u16,
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionWheel {
    fn get_points_earned(&self) -> PointsEarned {
        PointsEarned {
            available: self.items.len() as f32,
            earned: self
                .items
                .iter()
                .filter(|item| item.max_points > 0)
                .map(|item| (item.points as f32 / item.max_points as f32).min(1.0))
                .sum(),
        }
    }
}

/// Dig Site module: a round of digging. It is sent when the round starts and again whenever something
/// changes, so that an unfinished dig counts too. The JIG player keeps the best round of a play.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionDigSite {
    /// related module id
    pub stable_module_id: StableModuleId,
    /// the artifacts hidden in this round
    pub finds: Vec<JigPlaySessionDigSiteFind>,
    /// squares that were dug and held nothing
    pub empty_squares: u16,
}

/// An artifact hidden in a round of a dig.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionDigSiteFind {
    /// The artifact's id in the module's body
    pub artifact_id: Uuid,
    /// Its name when it was hidden, for when the teacher has removed it since
    pub name: String,
    /// dug up
    pub uncovered: bool,
    /// brushed clean and collected
    pub collected: bool,
    /// The teacher's recording was heard to its end; `None` if there was none
    pub heard_to_end: Option<bool>,
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionDigSite {
    fn get_points_earned(&self) -> PointsEarned {
        PointsEarned {
            available: self.finds.len() as f32,
            earned: self.finds.iter().filter(|find| find.collected).count() as f32,
        }
    }
}

/// Say It module: what a student said. It is sent when the activity starts and again after every
/// try, so that an unfinished one counts too. The JIG player keeps the best one of a play.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionSayIt {
    /// related module id
    pub stable_module_id: StableModuleId,
    /// Whether the teacher counted it in the score when it was played
    pub counts_in_score: bool,
    /// the words or sentences, in order
    pub items: Vec<JigPlaySessionSayItItem>,
}

/// A word or sentence that the student was asked to say.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct JigPlaySessionSayItItem {
    /// The item's id in the module's body
    pub item_id: Uuid,
    /// The text as it was then, for when the teacher has changed it since
    pub text: String,
    /// The score of the best try, up to 100; `None` before the first one
    pub best_score: Option<u8>,
    /// The number of tries that got a score
    pub tries: u8,
    /// The student went on without a score, because the microphone or the check did not work
    pub skipped: bool,
}

impl JigPlaySessionModuleGetPointsEarned for JigPlaySessionSayIt {
    fn get_points_earned(&self) -> PointsEarned {
        let counted = self
            .items
            .iter()
            .filter(|item| self.counts_in_score && !item.skipped);
        PointsEarned {
            available: counted.clone().count() as f32,
            earned: counted
                .map(|item| f32::from(item.best_score.unwrap_or(0).min(100)) / 100.0)
                .sum(),
        }
    }
}

/// Types for Jig session instance endpoints
pub mod instance {
    use macros::make_path_parts;
    use serde::{Deserialize, Serialize};

    use crate::domain::jig::{
        codes::{JigCode, JigPlaySession},
        JigId, JigPlayerSettings,
    };

    make_path_parts!(PlayerSessionInstanceCreatePath => "/v1/jig/codes/instance");

    /// Request to create a player (who is not the author) session for a JIG.
    #[derive(Serialize, Deserialize, Debug, Clone)]
    #[cfg_attr(feature = "ts", derive(ts_rs::TS))]
    pub struct PlayerSessionInstanceCreateRequest {
        /// Four-digit code identifying a JIG player session
        pub code: JigCode,
    }

    /// Response for successfully creating an instance of a JIG player session. contains the token
    #[derive(Serialize, Deserialize, Debug, Clone)]
    #[cfg_attr(feature = "ts", derive(ts_rs::TS))]
    #[serde(rename_all = "camelCase")]
    pub struct PlayerSessionInstanceResponse {
        /// ID of the JIG that the session is for
        pub jig_id: JigId,

        /// Settings for the player session.
        pub settings: JigPlayerSettings,

        /// Token that will be passed to confirm a JIG was played all the way through
        pub token: String,

        /// Signed URL for playing the JIG as a student.
        pub share_url: String,
    }

    make_path_parts!(PlayerSessionInstanceCompletePath => "/v1/jig/codes/instance/complete");

    /// Request to complete a player session for a JIG.
    #[derive(Serialize, Deserialize, Debug, Clone)]
    #[cfg_attr(feature = "ts", derive(ts_rs::TS))]
    #[serde(rename_all = "camelCase")]
    pub struct PlayerSessionInstanceCompleteRequest {
        /// Token that will be passed to confirm a JIG was played all the way through
        pub token: String,

        /// session
        pub session: JigPlaySession,

        /// Playing's name
        pub players_name: Option<String>,
    }
}
