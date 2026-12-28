//! What a play's session records say about each question of the bank: the end-of-play
//! "Questions to review" list, and the classroom's per-question view.
//!
//! A question counts as missed in a play when its card-quiz round or matching card had a failed
//! try, or when its Word Puzzles word (best attempt) wasn't found or was found with a hint.

use std::collections::HashMap;

use super::QuestionId;
use crate::domain::jig::codes::{JigPlaySession, JigPlaySessionModule};

/// The most questions the end-of-play popup lists
pub const MAX_REVIEW_QUESTIONS: usize = 10;

/// Every question a play's records name, with whether it was right on the first try, in
/// record order. A question named twice keeps its first record.
pub fn question_results(session: &JigPlaySession) -> Vec<(QuestionId, bool)> {
    let mut results: Vec<(QuestionId, bool)> = Vec::new();
    for_each_record(session, |id, first_try| {
        if !results.iter().any(|(seen, _)| *seen == id) {
            results.push((id, first_try));
        }
    });
    results
}

/// Every bank question record of a play, in order, with whether it went right first time
fn for_each_record(session: &JigPlaySession, mut push: impl FnMut(QuestionId, bool)) {
    for module in &session.modules {
        match module {
            JigPlaySessionModule::CardQuiz(quiz) => {
                for round in &quiz.rounds {
                    if let Some(id) = round.question_id {
                        push(id, round.failed_tries == 0);
                    }
                }
            }
            JigPlaySessionModule::Matching(matching) => {
                for round in &matching.rounds {
                    let mut cards: Vec<_> = round.iter().collect();
                    cards.sort_by_key(|(index, _)| **index);
                    for (_, card) in cards {
                        if let Some(id) = card.question_id {
                            push(id, card.failed_tries == 0);
                        }
                    }
                }
            }
            JigPlaySessionModule::WordPuzzles(puzzle) => {
                for word in &puzzle.best_words {
                    push(QuestionId(word.word_id), word.found && !word.hinted);
                }
            }
            _ => {}
        }
    }
}

/// The questions to review after a play: those missed in any of their records (an activity
/// may be visited twice), in record order, at most [`MAX_REVIEW_QUESTIONS`].
pub fn questions_to_review(session: &JigPlaySession) -> Vec<QuestionId> {
    let mut missed: Vec<QuestionId> = Vec::new();
    for_each_record(session, |id, right| {
        if !right && !missed.contains(&id) {
            missed.push(id);
        }
    });
    missed.truncate(MAX_REVIEW_QUESTIONS);
    missed
}

/// How one question went across many plays
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct QuestionStats {
    /// Plays whose records name the question
    pub plays: u32,
    /// Of those, plays where it was right on the first try
    pub first_try: u32,
}

impl QuestionStats {
    /// Percent right on the first try, rounded; `None` with no plays
    pub fn first_try_percent(&self) -> Option<u32> {
        (self.plays > 0)
            .then(|| ((self.first_try as f64 / self.plays as f64) * 100.0).round() as u32)
    }
}

/// Per-question figures over many plays (the sessions of a JIG code)
pub fn question_stats<'a>(
    sessions: impl IntoIterator<Item = &'a JigPlaySession>,
) -> HashMap<QuestionId, QuestionStats> {
    let mut stats: HashMap<QuestionId, QuestionStats> = HashMap::new();
    for session in sessions {
        for (id, first_try) in question_results(session) {
            let entry = stats.entry(id).or_default();
            entry.plays += 1;
            if first_try {
                entry.first_try += 1;
            }
        }
    }
    stats
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;

    use uuid::Uuid;

    use super::*;
    use crate::domain::{
        jig::codes::{
            JigPlaySessionCardQuiz, JigPlaySessionCardQuizRound, JigPlaySessionMatching,
            JigPlaySessionMatchingCard, JigPlaySessionWordPuzzles, JigPlaySessionWordResult,
        },
        module::StableModuleId,
    };

    fn qid(n: u128) -> QuestionId {
        QuestionId(Uuid::from_u128(n))
    }

    fn session() -> JigPlaySession {
        let mut quiz = JigPlaySessionCardQuiz::new(StableModuleId(Uuid::from_u128(100)));
        quiz.rounds = vec![
            JigPlaySessionCardQuizRound {
                card_index: 0,
                failed_tries: 0,
                question_id: Some(qid(1)),
            },
            JigPlaySessionCardQuizRound {
                card_index: 1,
                failed_tries: 2,
                question_id: Some(qid(2)),
            },
            // a non-bank record
            JigPlaySessionCardQuizRound {
                card_index: 2,
                failed_tries: 1,
                question_id: None,
            },
        ];
        let mut matching = JigPlaySessionMatching::new(StableModuleId(Uuid::from_u128(101)));
        let mut round = HashMap::new();
        round.insert(
            1,
            JigPlaySessionMatchingCard {
                failed_tries: 1,
                question_id: Some(qid(4)),
            },
        );
        round.insert(
            0,
            JigPlaySessionMatchingCard {
                failed_tries: 0,
                question_id: Some(qid(3)),
            },
        );
        matching.rounds = vec![round];
        let words = JigPlaySessionWordPuzzles {
            stable_module_id: StableModuleId(Uuid::from_u128(102)),
            best_words: vec![
                JigPlaySessionWordResult {
                    word_id: qid(5).0,
                    found: true,
                    hinted: false,
                },
                JigPlaySessionWordResult {
                    word_id: qid(6).0,
                    found: true,
                    hinted: true,
                },
                JigPlaySessionWordResult {
                    word_id: qid(7).0,
                    found: false,
                    hinted: false,
                },
            ],
            best_score: Some(50),
            words_total: 3,
            best_words_found: 2,
            hints_used_on_best: 1,
        };
        JigPlaySession {
            modules: vec![
                JigPlaySessionModule::CardQuiz(quiz),
                JigPlaySessionModule::Matching(matching),
                JigPlaySessionModule::WordPuzzles(words),
            ],
            ..Default::default()
        }
    }

    #[test]
    fn review_lists_missed_in_order() {
        assert_eq!(
            questions_to_review(&session()),
            vec![qid(2), qid(4), qid(6), qid(7)]
        );
    }

    #[test]
    fn a_miss_on_a_revisit_is_listed() {
        let mut session = session();
        let mut again = JigPlaySessionCardQuiz::new(StableModuleId(Uuid::from_u128(100)));
        again.rounds = vec![JigPlaySessionCardQuizRound {
            card_index: 0,
            failed_tries: 1,
            question_id: Some(qid(1)),
        }];
        session.modules.push(JigPlaySessionModule::CardQuiz(again));
        assert!(questions_to_review(&session).contains(&qid(1)));
        // the first try still counts as right
        assert!(question_results(&session).contains(&(qid(1), true)));
    }

    #[test]
    fn review_is_capped() {
        let mut quiz = JigPlaySessionCardQuiz::new(StableModuleId(Uuid::from_u128(100)));
        quiz.rounds = (0..15)
            .map(|i| JigPlaySessionCardQuizRound {
                card_index: i,
                failed_tries: 1,
                question_id: Some(qid(i as u128 + 1)),
            })
            .collect();
        let session = JigPlaySession {
            modules: vec![JigPlaySessionModule::CardQuiz(quiz)],
            ..Default::default()
        };
        assert_eq!(questions_to_review(&session).len(), MAX_REVIEW_QUESTIONS);
    }

    #[test]
    fn stats_across_plays() {
        let a = session();
        let mut b = session();
        // in the second play question 2 went right
        if let JigPlaySessionModule::CardQuiz(quiz) = &mut b.modules[0] {
            quiz.rounds[1].failed_tries = 0;
        }
        let stats = question_stats([&a, &b]);
        assert_eq!(
            stats[&qid(2)],
            QuestionStats {
                plays: 2,
                first_try: 1
            }
        );
        assert_eq!(stats[&qid(2)].first_try_percent(), Some(50));
        assert_eq!(stats[&qid(1)].first_try_percent(), Some(100));
        assert_eq!(stats[&qid(7)].first_try_percent(), Some(0));
        assert_eq!(stats.len(), 7);
        assert_eq!(QuestionStats::default().first_try_percent(), None);
    }
}
