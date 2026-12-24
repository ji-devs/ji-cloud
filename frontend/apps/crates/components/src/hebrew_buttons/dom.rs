use std::rc::Rc;

use dominator::{clone, html, with_node, Dom};
use futures_signals::signal::SignalExt;
use utils::{events, unwrap::UnwrapJiExt};
use web_sys::HtmlElement;

use crate::overlay::handle::OverlayHandle;

use super::{
    state::{HebrewButtons, Popup},
    HebrewButtonOpened, Kind,
};

const SEFARIA_URL: &str = "https://www.sefaria.org/texts/Tanakh";
const SEFARIA_IFRAME_WIDTH: u32 = 700;
const DICTA_URL: &str = "https://embed.dicta.org.il/";
const DICTA_IFRAME_WIDTH: u32 = 550;
/// Leaves room for the popup's close button, which sticks out
const FIELD_MARGIN: u32 = 20;

impl HebrewButtons {
    pub fn render(self: Rc<Self>, slot: Option<&str>) -> Dom {
        let state = self;
        html!("hebrew-buttons" => HtmlElement, {
            .with_node!(elem => {
                .future(state.active_popup.signal().for_each(clone!(state => move |active_popup| {
                    (state.on_open_toggle)(active_popup.is_some());
                    async {}
                })))
                .prop_signal("full", state.active_popup.signal().map(clone!(state => move |active_popup| {
                    match state.kind {
                        Kind::Full => true,
                        Kind::Reveal => active_popup.is_some(),
                        Kind::KeyboardOnly => false,
                    }
                })))
                .apply_if(slot.is_some(), |dom| {
                    dom.prop("slot", slot.unwrap_ji())
                })
                .child_signal(state.active_popup.signal().map(clone!(state, elem => move|active_popup| {
                    active_popup.map(|popup| state.render_popups(popup, elem.clone()))
                })))
                .apply_if(state.kind != Kind::KeyboardOnly, |dom| {
                    dom.children(&mut [
                        html!("hebrew-inputs-action", {
                            .prop("slot", "full-only")
                            .prop("kind", Popup::Sefaria.str())
                            .prop_signal("active", state.active_popup.signal().map(|active_popup| {
                                active_popup == Some(Popup::Sefaria)
                            }))
                            .event(clone!(state, elem => move|_: events::Click| {
                                state.on_action_click(Popup::Sefaria);
                                state.focus_field(&elem);
                            }))
                        }),
                        html!("div", {
                            .prop("slot", "full-only")
                            .class("divider")
                        }),
                        html!("hebrew-inputs-action", {
                            .prop("slot", "full-only")
                            .prop("kind", Popup::Dicta.str())
                            .prop_signal("active", state.active_popup.signal().map(|active_popup| {
                                active_popup == Some(Popup::Dicta)
                            }))
                            .event(clone!(state, elem => move|_: events::Click| {
                                state.on_action_click(Popup::Dicta);
                                state.focus_field(&elem);
                            }))
                        }),
                        html!("div", {
                            .prop("slot", "full-only")
                            .class("divider")
                        }),
                    ])
                })
                .child(html!("hebrew-inputs-action", {
                    .prop("slot", "always")
                    .prop("kind", Popup::Keyboard.str())
                    .prop_signal("active", state.active_popup.signal().map(|active_popup| {
                        active_popup == Some(Popup::Keyboard)
                    }))
                    .event(clone!(state, elem => move|_: events::Click| {
                        state.on_action_click(Popup::Keyboard);
                        state.focus_field(&elem);
                    }))
                }))
                .global_event(clone!(state => move|_: HebrewButtonOpened| {
                    state.active_popup.set_neq(None);
                }))
            })
        })
    }

    fn render_popups(self: &Rc<Self>, active_popup: Popup, elem: HtmlElement) -> Dom {
        let state = Rc::clone(self);
        if state.field.is_some() {
            return html!("overlay-container" => HtmlElement, {
                .prop("slot", "always")
                .child(state.render_popup(active_popup, &elem))
            });
        }
        html!("empty-fragment" => HtmlElement, {
            .apply(OverlayHandle::lifecycle(move || state.render_popup(active_popup, &elem)))
        })
    }

    fn render_popup(self: &Rc<Self>, popup: Popup, elem: &HtmlElement) -> Dom {
        let (overlay, content) = match popup {
            Popup::Keyboard => ("overlay-drag", html!("hebrew-keyboard")),
            Popup::Dicta => (
                "overlay-content",
                render_iframe(DICTA_URL, DICTA_IFRAME_WIDTH),
            ),
            Popup::Sefaria => (
                "overlay-content",
                render_iframe(SEFARIA_URL, SEFARIA_IFRAME_WIDTH),
            ),
        };
        // Without a field yet, such as before one is tapped, it goes next to these buttons
        let target = self
            .field
            .map(|_| self.find_field(elem).unwrap_or_else(|| elem.clone()));
        html!(overlay, {
            .apply(|dom| match &target {
                // Under the field, or above it if there's no room
                Some(target) => dom
                    .prop("target", target)
                    .prop("keepInside", true)
                    .prop("marginX", FIELD_MARGIN)
                    .prop("targetAnchor", "br")
                    .prop("contentAnchor", "tr")
                    .prop("marginY", FIELD_MARGIN),
                None => dom.prop("target", elem).prop("contentAnchor", "rt"),
            })
            .child(self.render_closable_popup(content, elem))
        })
    }

    fn render_closable_popup(self: &Rc<Self>, dom: Dom, elem: &HtmlElement) -> Dom {
        let state = Rc::clone(self);

        html!("hebrew-inputs-closable-popup", {
            .apply_if(self.field.is_some(), |dom| dom.style("width", "max-content"))
            .event(clone!(state, elem => move|_: events::Close| {
                state.focus_field(&elem);
                state.active_popup.set(None);
            }))
            .child(dom)
        })
    }
}

fn render_iframe(src: &str, width: u32) -> Dom {
    html!("hebrew-inputs-iframe", {
        .prop("src", src)
        .prop("width", width)
    })
}
