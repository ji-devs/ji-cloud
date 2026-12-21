//! Assess & Review JIGs: the player deals the question bank out to the activities at the start
//! of every play, passes each module its questions in the iframe URL, skips activities that got
//! none, and works out the score from the deal.

use std::rc::Rc;

use shared::{
    api::endpoints::ai_creator,
    domain::{
        asset::DraftOrLive,
        jig::{
            assess_review::{
                deal, fixed_seed, is_scored_activity, results::questions_to_review, DealEntry,
                QuestionBankGetDraftPath, QuestionBankGetLivePath, QuestionBankResponse,
            },
            codes::JigPlaySessionModule,
        },
        module::{ModuleKind, StableModuleId},
    },
};
use utils::prelude::ApiEndpointExt;

use super::state::JigPlayer;

/// The bank and the deal of the current play.
#[derive(Clone, Debug)]
pub struct AssessReviewPlay {
    /// The bank, its settings and its activities
    pub data: Rc<QuestionBankResponse>,
    /// The seed of the current deal
    pub seed: u64,
    /// The current deal, in module order
    pub deal: Vec<DealEntry>,
}

impl AssessReviewPlay {
    /// The dealt questions of a module, if the module is an activity of this JIG
    pub fn entry(&self, stable_module_id: StableModuleId) -> Option<&DealEntry> {
        self.deal
            .iter()
            .find(|entry| entry.stable_module_id == stable_module_id)
    }

    /// Whether this play skips the module (an activity that got no questions)
    pub fn skips(&self, stable_module_id: StableModuleId) -> bool {
        self.entry(stable_module_id)
            .map_or(false, |entry| entry.question_ids.is_empty())
    }
}

/// Fetch the bank of an Assess & Review JIG; `None` if it can't be had (the JIG then plays
/// without a deal, like any JIG).
pub async fn fetch(
    jig_id: shared::domain::jig::JigId,
    draft_or_live: DraftOrLive,
) -> Option<Rc<QuestionBankResponse>> {
    let res = match draft_or_live {
        DraftOrLive::Draft => {
            ai_creator::QuestionBankGetDraft::api_no_auth(QuestionBankGetDraftPath(jig_id), None)
                .await
        }
        DraftOrLive::Live => {
            ai_creator::QuestionBankGetLive::api_no_auth(QuestionBankGetLivePath(jig_id), None)
                .await
        }
    };
    match res {
        Ok(data) => Some(Rc::new(data)),
        Err(err) => {
            log::warn!("Assess & Review: no question bank, playing without a deal: {err:?}");
            None
        }
    }
}

impl JigPlayer {
    /// Make a new deal for this play (new seed unless the JIG keeps one deal), store it on the
    /// session, and set the points available.
    pub fn deal_assess_review(self: &Rc<Self>) {
        let Some(data) = self
            .assess_review
            .borrow()
            .as_ref()
            .map(|play| play.data.clone())
        else {
            return;
        };
        let seed = if data.settings.reshuffle_every_play {
            (js_sys::Math::random() * u32::MAX as f64) as u64
        } else {
            fixed_seed(self.jig_id)
        };
        let entries = deal(&data.bank.questions, &data.activities, seed);
        {
            let mut session = self.session_info.borrow_mut();
            session.seed = Some(seed);
            session.deal = entries.clone();
        }
        *self.assess_review.borrow_mut() = Some(AssessReviewPlay {
            data,
            seed,
            deal: entries,
        });
        self.assess_review_version.replace_with(|v| *v + 1);
        self.update_assess_review_max_points();
    }

    /// The query string a module's iframe URL gets: its deal and the seed
    pub fn assess_review_params(&self, stable_module_id: StableModuleId) -> Option<(String, u64)> {
        let play = self.assess_review.borrow();
        let play = play.as_ref()?;
        let entry = play.entry(stable_module_id)?;
        let ids = entry
            .question_ids
            .iter()
            .map(|id| id.to_string())
            .collect::<Vec<_>>()
            .join(",");
        Some((ids, play.seed))
    }

    /// Whether this play skips the module at `index`
    pub fn assess_review_skips(&self, index: usize) -> bool {
        let stable_id = self
            .jig
            .lock_ref()
            .as_ref()
            .and_then(|jig| jig.jig_data.modules.get(index).map(|m| m.stable_id));
        match (stable_id, self.assess_review.borrow().as_ref()) {
            (Some(stable_id), Some(play)) => play.skips(stable_id),
            _ => false,
        }
    }

    /// Points available in this play: 2 per dealt question in the scored activities. For Word
    /// Puzzles, once it has reported, its own word count (unplaced crossword words aren't
    /// scored).
    pub fn update_assess_review_max_points(&self) {
        let play = self.assess_review.borrow();
        let Some(play) = play.as_ref() else {
            return;
        };
        let session = self.session_info.borrow();
        let mut available = 0u32;
        for entry in &play.deal {
            let Some(activity) = play
                .data
                .activities
                .iter()
                .find(|a| a.stable_module_id == entry.stable_module_id)
            else {
                continue;
            };
            if !is_scored_activity(activity.kind) {
                continue;
            }
            let reported_words = if activity.kind == ModuleKind::WordPuzzles {
                session.modules.iter().find_map(|module| match module {
                    JigPlaySessionModule::WordPuzzles(wp)
                        if wp.stable_module_id == entry.stable_module_id =>
                    {
                        Some(wp.words_total as u32)
                    }
                    _ => None,
                })
            } else {
                None
            };
            available += 2 * reported_words.unwrap_or(entry.question_ids.len() as u32);
        }
        self.max_points.set(available);
    }
}

/// One question of the end-of-play "Questions to review" list
#[derive(serde::Serialize, Clone, Debug)]
pub struct ReviewItem {
    /// The question
    pub question: String,
    /// The correct answer
    pub answer: String,
}

impl JigPlayer {
    /// Assess & Review JIGs: the questions this play missed (a failed try, or a Word Puzzles word
    /// not found or found with a hint), with their answers; `None` for other JIGs.
    pub fn questions_to_review(&self) -> Option<Vec<ReviewItem>> {
        let play = self.assess_review.borrow();
        let play = play.as_ref()?;
        let session = self.session_info.borrow();
        Some(
            questions_to_review(&session)
                .into_iter()
                .filter_map(|id| {
                    play.data
                        .bank
                        .questions
                        .iter()
                        .find(|q| q.id == id)
                        .map(|q| ReviewItem {
                            question: q.question.clone(),
                            answer: q.answer.clone(),
                        })
                })
                .collect(),
        )
    }
}
