//! A JIG that a student made, as students, teachers and families see it.

use std::{cell::RefCell, future::Future, rc::Rc};

use dominator::{clone, html, with_node, Dom, DomBuilder};
use futures_signals::{
    map_ref,
    signal::{Mutable, SignalExt},
};
use gloo_timers::future::TimeoutFuture;
use js_sys::Array;
use shared::{
    api::endpoints,
    domain::{
        asset::DraftOrLive,
        jig::{JigGetDraftPath, JigId},
        module::ModuleKind,
        student::{FeedbackSticker, StudentJigFeedback},
    },
};
use utils::{
    asset::JigPlayerOptions,
    jig_pass,
    prelude::{ApiEndpointExt, SETTINGS},
    routes::{ModuleRoute, Route},
    screenshot::SCREENSHOT_PARAM,
    unwrap::UnwrapJiExt,
};
use wasm_bindgen::{closure::Closure, JsCast, JsValue};
use wasm_bindgen_futures::spawn_local;
use web_sys::{
    HtmlElement, HtmlIFrameElement, IntersectionObserver, IntersectionObserverEntry,
    IntersectionObserverInit,
};

use super::art;
use crate::player_popup::{PlayerPopup, PreviewPopupCallbacks};

/// How long the activity's pictures get to load before its first screen is shown
const SETTLE_MS: u32 = 1_000;

/// Shows which activity it is.
pub fn activity_picture(kind: ModuleKind) -> Dom {
    html!("img-ui", {
        .prop("path", format!("entry/jig/modules/large/{}.svg", kind.as_str()))
        .attr("aria-hidden", "true")
    })
}

/// Fills a card's picture with the JIG's first screen.
///
/// Other JIGs have a screenshot, which anyone can open. These are private, so this is the activity
/// itself, opened with the viewer's own pass and never started. It's only there while the card is
/// on or near the screen, to be light on a tablet. Until it's ready, or if it can't be opened,
/// there's a picture of the activity.
///
/// `play_url` gets the player's address. The parent needs a position.
pub fn first_screen(
    dom: DomBuilder<HtmlElement>,
    id: JigId,
    kind: ModuleKind,
    play_url: impl Future<Output = Option<String>> + 'static,
) -> DomBuilder<HtmlElement> {
    let near = Mutable::new(false);
    let address = Mutable::new(None);
    let observer = Rc::new(RefCell::new(None));
    dom.child(activity_picture(kind))
        .future(clone!(near, address => async move {
            near.signal().wait_for(true).await;
            if let Some(play_url) = play_url.await {
                address.set(first_screen_address(id, &play_url).await);
            }
        }))
        .child_signal(
            map_ref! {
                let near = near.signal(),
                let address = address.signal_cloned() =>
                address.clone().filter(|_| *near)
            }
            .dedupe_cloned()
            .map(|address| address.map(|address| render_first_screen(&address))),
        )
        .after_inserted(clone!(observer => move |elem| {
            *observer.borrow_mut() = watch_nearness(&elem, near);
        }))
        .after_removed(move |_| {
            if let Some((observer, _)) = observer.borrow_mut().take() {
                observer.disconnect();
            }
        })
}

type NearnessCallback = Closure<dyn FnMut(Array)>;

/// Keeps `near` up to date with whether the element is on or near the screen.
fn watch_nearness(
    elem: &HtmlElement,
    near: Mutable<bool>,
) -> Option<(IntersectionObserver, NearnessCallback)> {
    let callback = NearnessCallback::new(move |entries: Array| {
        if let Ok(entry) = entries.pop().dyn_into::<IntersectionObserverEntry>() {
            near.set_neq(entry.is_intersecting());
        }
    });
    let options = IntersectionObserverInit::new();
    options.set_root_margin("200px");
    let observer =
        IntersectionObserver::new_with_options(callback.as_ref().unchecked_ref(), &options).ok()?;
    observer.observe(elem);
    Some((observer, callback))
}

/// The address that shows the JIG's only activity the way screenshots are taken of it.
async fn first_screen_address(id: JigId, play_url: &str) -> Option<String> {
    let pass = jig_pass::from_address(play_url)?;
    let jig = endpoints::jig::GetDraft::api_with_jig_pass(pass, JigGetDraftPath(id), None)
        .await
        .ok()?;
    let module = jig.jig_data.modules.first()?;
    let route: String =
        Route::Module(ModuleRoute::Play(module.kind, id.into(), module.id)).to_string();
    let address = SETTINGS.get().unwrap_ji().remote_target.spa_iframe(&route);
    let url = web_sys::Url::new(&address).ok()?;
    url.search_params()
        .set("draft_or_live", DraftOrLive::Draft.as_str());
    url.search_params().set(SCREENSHOT_PARAM, "true");
    jig_pass::add_pass_to(&url, pass);
    Some(url.href())
}

// The one in `dominator_helpers` doesn't say who sent it
dominator_helpers::temp_make_event!(Message, "message" => web_sys::MessageEvent);

impl Message {
    fn is_from(&self, iframe: &HtmlIFrameElement) -> bool {
        let window = iframe.content_window().map(JsValue::from);
        window.is_some() && self.event.source().map(JsValue::from) == window
    }
}

fn render_first_screen(address: &str) -> Dom {
    let ready = Mutable::new(false);
    html!("iframe" => HtmlIFrameElement, {
        .attr("aria-hidden", "true")
        .attr("tabindex", "-1")
        .prop("src", address)
        // Drawn large and then shrunk, so that it looks like it does when it's played
        .style("position", "absolute")
        .style("top", "0")
        .style("left", "0")
        .style("width", "400%")
        .style("height", "400%")
        .style("transform", "scale(0.25)")
        .style("transform-origin", "top left")
        .style("border", "0")
        .style("pointer-events", "none")
        .style("transition", "opacity 0.3s")
        .style_signal("opacity", ready.signal().map(|ready| if ready { "1" } else { "0" }))
        .with_node!(iframe => {
            // The activity sends a message once it's drawn
            .global_event(move |e: Message| {
                if e.is_from(&iframe) {
                    spawn_local(clone!(ready => async move {
                        TimeoutFuture::new(SETTLE_MS).await;
                        ready.set_neq(true);
                    }));
                }
            })
        })
    })
}

/// Plays it. `play_url` comes from the server, and has a pass in it.
pub fn render_player(id: JigId, play_url: String, on_close: impl Fn() + 'static) -> Dom {
    let options = JigPlayerOptions {
        draft_or_live: DraftOrLive::Draft,
        is_student: true,
        quota: false,
        ..Default::default()
    };
    PlayerPopup::new_signed_url(
        id.into(),
        play_url,
        options.into(),
        PreviewPopupCallbacks::new(on_close),
    )
    .render(None)
}

/// A sticker's picture. `alt` says what it is when there are no words next to it.
pub fn sticker_picture(sticker: FeedbackSticker, alt: &str) -> Dom {
    html!("img", {
        .attr("alt", alt)
        .attr("src", &art::sticker_url(sticker))
    })
}

/// What the teacher said, in words.
pub fn feedback_words(feedback: &StudentJigFeedback) -> String {
    if feedback.comment.is_empty() {
        feedback
            .sticker
            .map_or("", FeedbackSticker::label)
            .to_owned()
    } else {
        feedback.comment.clone()
    }
}

/// What the teacher said: the sticker, with the comment or the sticker's name next to it.
pub fn feedback_contents(feedback: &StudentJigFeedback) -> Vec<Dom> {
    let has_comment = !feedback.comment.is_empty();
    let label = feedback.sticker.map_or("", FeedbackSticker::label);
    let mut contents = Vec::new();
    if let Some(sticker) = feedback.sticker {
        contents.push(sticker_picture(
            sticker,
            if has_comment { label } else { "" },
        ));
    }
    contents.push(html!("span", {
        .attr("dir", "auto")
        .text(&feedback_words(feedback))
    }));
    contents
}
