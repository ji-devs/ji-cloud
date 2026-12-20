use dominator::{html, Dom};
use shared::domain::jig::codes::JigPlaySessionWordPuzzles;

const STR_NEVER_FINISHED: &str = "—";
const STR_BEST: &str = "Best ";
const STR_WORDS: &str = "Words ";
const STR_HINTS: &str = "Hints ";

/// The best attempt: score, words found of the total, and hints used.
pub fn render_word_puzzles(session: &JigPlaySessionWordPuzzles) -> Dom {
    let best = session
        .best_score
        .map(|score| format!("{score}%"))
        .unwrap_or_else(|| STR_NEVER_FINISHED.to_string());
    html!("div", {
        .class("wrapper")
        .child(html!("div", {
            .class("item")
            .child(html!("p", {
                .text(STR_BEST)
                .child(html!("strong", { .text(&best) }))
            }))
            .child(html!("p", {
                .text(STR_WORDS)
                .child(html!("strong", {
                    .text(&format!("{} / {}", session.best_words_found, session.words_total))
                }))
            }))
            .child(html!("p", {
                .text(STR_HINTS)
                .child(html!("strong", { .text(&session.hints_used_on_best.to_string()) }))
            }))
        }))
    })
}
