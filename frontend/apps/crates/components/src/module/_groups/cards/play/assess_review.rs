//! Assess & Review JIGs: which of a card module's pairs this play uses.
//!
//! The JIG player deals the bank's questions out to the activities and passes each module its
//! question ids in the iframe URL (`utils::iframe::AssessReviewDeal`). A card module keeps all
//! the bank's pairs, with `question_ids` parallel to them; this finds the dealt ones.

use shared::domain::{
    jig::QuestionId,
    module::body::_groups::cards::{CardContent, CardPair},
};
use utils::iframe::AssessReviewDeal;

/// The indices (into `pairs`) of the pairs dealt to this module in this play, in deal order.
/// `None` when there is no deal in the URL: the module then plays as usual. Ids the module
/// doesn't have are ignored.
pub fn dealt_pair_indices(question_ids: &[QuestionId]) -> Option<Vec<usize>> {
    let deal = AssessReviewDeal::from_url()?;
    Some(indices_for(&deal.question_ids, question_ids))
}

/// The indices of `dealt` in `question_ids`, in deal order
pub fn indices_for(dealt: &[QuestionId], question_ids: &[QuestionId]) -> Vec<usize> {
    dealt
        .iter()
        .filter_map(|id| question_ids.iter().position(|q| q == id))
        .collect()
}

/// The question id of the pair at `index`, if the module has question ids
pub fn question_id(question_ids: &[QuestionId], index: usize) -> Option<QuestionId> {
    question_ids.get(index).copied()
}

/// The text of a pair's second card (the answer), lowercased, for comparing answers
pub fn answer_key(pair: &CardPair) -> Option<String> {
    match &pair.1.card_content {
        CardContent::Text(text) => Some(text.trim().to_lowercase()),
        _ => None,
    }
}
