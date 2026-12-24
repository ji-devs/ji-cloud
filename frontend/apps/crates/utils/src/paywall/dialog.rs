use dominator::{html, DomBuilder};
use gloo::utils::document;
use web_sys::{HtmlElement, ShadowRoot};

use crate::{
    component::Component,
    dialog, events,
    routes::{HomePricingRoute, HomeRoute, Route},
    unwrap::UnwrapJiExt,
};

pub fn dialog_play(msg: &str) {
    show_dialog(msg, "paywall-popups/illustration-play.webp", false)
}

pub fn dialog_premium(msg: &str) {
    show_dialog(msg, "paywall-popups/illustration-premium.webp", false)
}

pub fn dialog_limit(msg: &str) {
    show_dialog(msg, "paywall-popups/illustration-limit.webp", true)
}

pub fn dialog_image_theme(msg: &str) {
    show_dialog(msg, "paywall-popups/illustration-image-theme.webp", true)
}

/// For something that no plan has yet
pub fn dialog_coming_soon(msg: &str) {
    render_dialog(msg, "paywall-popups/illustration-play.webp", Actions::Close)
}

enum Actions {
    /// Close the dialog, as there's nothing to buy
    Close,
    Plans {
        show_no_thanks: bool,
    },
}

struct PaywallDialog {
    el_id: String,
    msg: String,
    img: String,
    actions: Actions,
}
impl Component<PaywallDialog> for PaywallDialog {
    fn styles() -> &'static str {
        include_str!("./styles.css")
    }

    fn apply_on_host(&self, host: DomBuilder<HtmlElement>) -> DomBuilder<HtmlElement> {
        host.prop("id", &self.el_id)
    }

    fn dom(&self, dom: DomBuilder<ShadowRoot>) -> DomBuilder<ShadowRoot> {
        let cancel_el_id = self.el_id.clone();
        let close_button = |kind: &str, text: &str| {
            let el_id = self.el_id.clone();
            html!("button-rect", {
                .prop("kind", kind)
                .prop("color", "blue")
                .text(text)
                .event(move |_: events::Click| {
                    document().get_element_by_id(&el_id).unwrap_ji().remove();
                })
            })
        };
        dom
            .child(dialog! {
                .event(move |_: events::Cancel| {
                    if let Some(el) = document().get_element_by_id(&cancel_el_id) {
                        el.remove();
                    }
                })
                .child(html!("div", {
                    .class("dialog")
                    .children(&mut [
                        html!("img-ui", {
                            .prop("path", &self.img)
                        }),
                        html!("div", {
                            .children(self.msg.lines().map(|line| {
                                html!("p", {
                                    .text(line.trim())
                                })
                            }))
                        }),
                        html!("div", {
                            .class("actions")
                            .apply(|dom| match self.actions {
                                Actions::Close => dom.child(close_button("filled", "OK")),
                                Actions::Plans { show_no_thanks } => dom
                                    .apply_if(show_no_thanks, |dom| {
                                        dom.child(close_button("text", "No, thanks"))
                                    })
                                    .child(html!("button-rect", {
                                        .prop("kind", "filled")
                                        .prop("color", "blue")
                                        .prop("href", Route::Home(HomeRoute::Pricing(HomePricingRoute::Individual)).to_string())
                                        .text("See our plans")
                                    })),
                            })
                        })
                    ])
                }))
            })
    }
}

fn show_dialog(msg: &str, img: &str, show_no_thanks: bool) {
    render_dialog(msg, img, Actions::Plans { show_no_thanks });
}

fn render_dialog(msg: &str, img: &str, actions: Actions) {
    let paywall_dialog = PaywallDialog {
        el_id: js_sys::Math::random().to_string(),
        msg: msg.to_owned(),
        img: img.to_owned(),
        actions,
    };
    dominator::append_dom(&document().body().unwrap_ji(), paywall_dialog.render());
}
