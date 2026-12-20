use dominator::{html, Dom};
use shared::domain::{jig::codes::JigPlaySessionTracing, module::body::tracing};

const STR_NEVER_FINISHED: &str = "—";
const STR_BEST: &str = "Best ";
const STR_TRIES: &str = "Tries ";

/// One row per item: label, best score (or "—" if never finished), and finished tries.
pub fn render_tracing(module: &tracing::Content, session: &JigPlaySessionTracing) -> Dom {
    html!("div", {
        .children(session.items.iter().map(|item| {
            // match by id: the report keeps the order of the module's items when it was played
            let label = module
                .items
                .iter()
                .find(|i| i.id == item.item_id)
                .map(|i| i.label.clone())
                .unwrap_or_else(|| "?".to_string());
            let best = item
                .best_score
                .map(|score| format!("{score}%"))
                .unwrap_or_else(|| STR_NEVER_FINISHED.to_string());
            html!("div", {
                .class("wrapper")
                .child(html!("div", {
                    .class("item")
                    .child(html!("div", {
                        .attr("dir", "auto")
                        .text(&label)
                    }))
                    .child(html!("p", {
                        .text(STR_BEST)
                        .child(html!("strong", { .text(&best) }))
                    }))
                    .child(html!("p", {
                        .text(STR_TRIES)
                        .child(html!("strong", { .text(&item.tries.to_string()) }))
                    }))
                }))
            })
        }))
    })
}
