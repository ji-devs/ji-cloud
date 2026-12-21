use dominator::{clone, html, Dom};
use futures_signals::signal::SignalExt;
use std::rc::Rc;

use super::super::{
    actions::{fetch_data, search},
    state::Home,
};

pub fn render(state: Rc<Home>, is_search: bool) -> Dom {
    fetch_data(state.clone(), is_search);

    html!("home-search-section", {
        .prop_signal("mode", state.mode.signal_cloned().map(|mode| mode.to_string()))
        .prop_signal("resultsCount", state.total_assets_count.signal().map(|x| x as f64))
        .prop_signal("user", state.search_bar.selected_user.signal_ref(|user| {
            user.as_ref().map(|user| user.given_name.to_string()).unwrap_or_default()
        }))
        // .child(html!("home-search-section-help", {
        //     .prop("slot", "help")
        // }))
        .child(state.search_bar.render_bar(Rc::new(clone!(state => move || {
            search(&state)
        }))))
        // E1: the AI Creator button
        .child_signal(utils::ai_creator::show_entry_points_signal().map(|show| show.then(|| {
            html!("ai-creator-home-button", {
                .prop("slot", "ai-creator")
                .event(|_: AiCreatorOpen| utils::ai_creator::open())
            })
        })))
    })
}

mod ai_creator_events {
    use wasm_bindgen::JsValue;
    dominator_helpers::make_custom_event!(AiCreatorOpen, "open");
}
use ai_creator_events::AiCreatorOpen;
