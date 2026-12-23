use std::rc::Rc;

use components::player_popup::{PlayerPopup, PreviewPopupCallbacks};
use dominator::{clone, html, with_node, Dom};
use futures_signals::signal::{Mutable, SignalExt};
use js_sys::encode_uri_component;
use shared::domain::asset::DraftOrLive;
use utils::{asset::JigPlayerOptions, events};
use web_sys::HtmlInputElement;

use super::state::PlayCode;

impl PlayCode {
    pub fn render(self: Rc<Self>, on_close: impl Fn() + Clone + 'static) -> Dom {
        let state = self;
        html!("div", {
            .child_signal(state.name.signal_cloned().map(clone!(state => move |name| {
                Some(match name {
                    None if state.settings.scoring => state.render_name_input(),
                    name => state.render_jig(name, on_close.clone()),
                })
            })))
        })
    }

    fn render_name_input(self: &Rc<Self>) -> Dom {
        // name after finish typing
        let final_name = self.name.clone();
        // name signal that changes as the user types.
        let local_name = Mutable::new(String::new());

        html!("kids-student-code-name", {
            .children(&mut [
                html!("input" => HtmlInputElement, {
                    .with_node!(elem => {
                        .prop("slot", "input")
                        .prop("placeholder", "Type your name")
                        .prop_signal("value", local_name.signal_cloned())
                        .event(clone!(local_name => move |_: events::Input| {
                            local_name.set(elem.value());
                        }))
                    })
                }),
                html!("button", {
                    .prop("slot", "clear")
                    .child(html!("span", {
                        .text("×")
                        .style("font-size", "30px")
                    }))
                    .text("Clear")
                    .event(clone!(local_name => move |_: events::Click| {
                        local_name.set(String::new())
                    }))
                }),
                html!("button-rect", {
                    .prop("slot", "play")
                    .prop("color", "red")
                    .prop("size", "large")
                    .text("Play")
                    .child(html!("fa-icon", {
                        .prop("icon", "fa-light fa-play")
                        .style("color", "var(--main-yellow)")
                        .style("font-size", "20px")
                    }))
                    .prop_signal("disabled", local_name.signal_ref(|name| name.is_empty()))
                    .event(clone!(local_name => move |_: events::Click| {
                        let local_name = local_name.get_cloned();
                        if !local_name.is_empty() {
                            final_name.set(Some(local_name));
                        }
                    }))
                }),
            ])
        })
    }

    fn render_jig(
        self: &Rc<Self>,
        name: Option<String>,
        on_close: impl Fn() + Clone + 'static,
    ) -> Dom {
        let player_options = JigPlayerOptions {
            draft_or_live: DraftOrLive::Live,
            players_name: name.clone(),
            is_student: true,
            quota: false,
            direction: Some(self.settings.direction),
            scoring: Some(self.settings.scoring),
            drag_assist: Some(self.settings.drag_assist),
            ..Default::default()
        };

        let signed_url = match name {
            Some(name) => format!(
                "{}#players_name={}",
                self.share_url,
                encode_uri_component(&name)
            ),
            None => self.share_url.clone(),
        };

        PlayerPopup::new_signed_url(
            self.id.into(),
            signed_url,
            player_options.into(),
            PreviewPopupCallbacks::new(on_close),
        )
        .render(None)
    }
}
