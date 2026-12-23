//! Finding a picture: in Jigzi's library, on the web or on the student's own device.

use std::rc::Rc;

use dominator::{clone, events, html, with_node, Dom, DomBuilder};
use futures_signals::signal::{Mutable, SignalExt};
use shared::{
    domain::{module::body::Image, search::WebImageSearchItem},
    media::PngImageFile,
};
use utils::{events::Cancel, path::module_image_url};
use wasm_bindgen::{closure::Closure, JsCast, JsValue};
use wasm_bindgen_futures::{spawn_local, JsFuture};
use web_sys::{
    Blob, CanvasRenderingContext2d, File, HtmlCanvasElement, HtmlDialogElement, HtmlImageElement,
    HtmlInputElement, Url,
};

use super::{super::api, Studio, Window};
use crate::kidzone::{aloud::said, api::Refusal, dom::icon};

/// Longest side of a picture that's sent. Nothing shows one larger.
const MAX_SIDE: f64 = 1440.0;

const FAILED: &str = "That didn’t work. Check the internet and try again.";
const NOT_A_PICTURE: &str = "That one can’t be used. Try another picture.";

#[derive(Clone, Copy, PartialEq, Eq)]
enum Place {
    Jigzi,
    Web,
}

#[derive(Clone)]
enum Found {
    Jigzi(Image),
    Web(WebImageSearchItem),
}

pub struct Picker {
    /// What to do with the picture that's chosen
    choose: Box<dyn Fn(Image)>,
    place: Mutable<Place>,
    words: Mutable<String>,
    /// `None` while looking, `Some(None)` if that failed
    found: Mutable<Option<Option<Vec<Found>>>>,
    /// Bringing a picture in
    busy: Mutable<bool>,
    error: Mutable<Option<&'static str>>,
}

impl Picker {
    /// Opens it over the studio, looking for `words`.
    pub fn open(studio: &Studio, words: &str, choose: impl Fn(Image) + 'static) {
        let picker = Rc::new(Self {
            choose: Box::new(choose),
            place: Mutable::new(Place::Jigzi),
            words: Mutable::new(words.to_owned()),
            found: Default::default(),
            busy: Default::default(),
            error: Default::default(),
        });
        picker.search();
        studio.window.set(Some(Window::Picture(picker)));
    }

    fn search(self: &Rc<Self>) {
        let state = Rc::clone(self);
        let (place, words) = (self.place.get(), self.words.get_cloned());
        self.found.set(None);
        self.error.set(None);
        spawn_local(async move {
            let found = match place {
                Place::Jigzi => api::library_pictures(words.clone())
                    .await
                    .map(|found| found.into_iter().map(Found::Jigzi).collect()),
                // The web has too much of everything to show without knowing what for
                Place::Web if words.trim().is_empty() => Ok(Vec::new()),
                Place::Web => api::web_pictures(words.clone())
                    .await
                    .map(|found| found.into_iter().map(Found::Web).collect()),
            };
            // An answer to an earlier question
            if place != state.place.get() || words != *state.words.lock_ref() {
                return;
            }
            if found.is_err() {
                state.error.set(Some(FAILED));
            }
            state.found.set(Some(found.ok()));
        });
    }

    fn take(self: &Rc<Self>, studio: &Rc<Studio>, found: Found) {
        match found {
            Found::Jigzi(image) => self.finish(studio, image),
            Found::Web(item) => self.bring_in(studio, async move {
                api::add_web_picture(item.url).await.map_err(|_| FAILED)
            }),
        }
    }

    fn bring_in(
        self: &Rc<Self>,
        studio: &Rc<Studio>,
        picture: impl std::future::Future<Output = Result<Image, &'static str>> + 'static,
    ) {
        if self.busy.replace(true) {
            return;
        }
        self.error.set(None);
        let (state, studio) = (Rc::clone(self), Rc::clone(studio));
        spawn_local(async move {
            match picture.await {
                Ok(image) => state.finish(&studio, image),
                Err(error) => state.error.set(Some(error)),
            }
            state.busy.set(false);
        });
    }

    fn finish(&self, studio: &Rc<Studio>, image: Image) {
        (self.choose)(image);
        studio.change();
        studio.window.set(None);
    }

    pub fn render(self: &Rc<Self>, studio: &Rc<Studio>) -> Dom {
        let state = self;
        html!("dialog" => HtmlDialogElement, {
            .class("window")
            .class("picker")
            .attr("aria-labelledby", "window-title")
            .after_inserted(|dialog| {
                let _ = dialog.show_modal();
            })
            .event(clone!(studio => move |_: Cancel| studio.window.set(None)))
            .child(said(html!("h2", {
                .attr("id", "window-title")
                .text("Find a picture")
            }), || "Find a picture. Tap My own to use one from this device.".to_owned()))
            .child(html!("form", {
                .class("find")
                .event_with_options(&dominator::EventOptions::preventable(), clone!(state => move |e: events::Submit| {
                    e.prevent_default();
                    state.search();
                }))
                .child(html!("input" => HtmlInputElement, {
                    .attr("type", "search")
                    .attr("dir", "auto")
                    .attr("maxlength", "80")
                    .attr("aria-label", "What to look for")
                    .attr("placeholder", "Apple")
                    .prop("value", state.words.get_cloned())
                    .with_node!(input => {
                        .event(clone!(state => move |_: events::Input| {
                            state.words.set(input.value());
                        }))
                    })
                }))
                .child(html!("button", {
                    .class("button")
                    .attr("type", "submit")
                    .text("Find")
                }))
            }))
            .child(html!("div", {
                .class("choices")
                .child(state.render_place(Place::Jigzi, "Jigzi pictures"))
                .child(state.render_place(Place::Web, "From the web"))
                .child(state.render_own(studio))
            }))
            .child(html!("p", {
                .class("error")
                .attr("role", "alert")
                .text_signal(state.error.signal().map(|error| error.unwrap_or_default()))
            }))
            .child_signal(state.found.signal_cloned().map(clone!(state, studio => move |found| {
                Some(match found {
                    Some(None) => return None,
                    None => html!("progress", {
                        .attr("aria-label", "Looking for pictures")
                    }),
                    Some(Some(found)) if found.is_empty() => html!("p", {
                        .text(match state.place.get() {
                            Place::Web if state.words.lock_ref().trim().is_empty() => "Type what you’re looking for.",
                            _ => "No pictures here. Try another word.",
                        })
                    }),
                    Some(Some(found)) => html!("div", {
                        .class("found")
                        .children(found.into_iter().enumerate().map(|(i, found)| {
                            state.render_found(&studio, found, i + 1)
                        }))
                    }),
                })
            })))
            .child(html!("button", {
                .class("text-button")
                .attr("type", "button")
                .text("Close")
                .event(clone!(studio => move |_: events::Click| studio.window.set(None)))
            }))
        })
    }

    fn render_place(self: &Rc<Self>, place: Place, label: &str) -> Dom {
        let state = self;
        html!("button", {
            .class("choice")
            .attr("type", "button")
            .attr_signal("aria-pressed", state.place.signal().map(move |now| {
                Some(if now == place { "true" } else { "false" })
            }))
            .text(label)
            .event(clone!(state => move |_: events::Click| {
                state.place.set(place);
                state.search();
            }))
        })
    }

    /// Opens the device's own file or camera chooser.
    fn render_own(self: &Rc<Self>, studio: &Rc<Studio>) -> Dom {
        let state = self;
        html!("label", {
            .class("choice")
            .class("own")
            .child(icon("fa-regular fa-image"))
            .text("My own")
            .child(html!("input" => HtmlInputElement, {
                .attr("type", "file")
                .attr("accept", "image/*")
                .prop_signal("disabled", state.busy.signal())
                .with_node!(input => {
                    .event(clone!(state, studio => move |_: events::Change| {
                        let Some(file) = input.files().and_then(|files| files.get(0)) else {
                            return;
                        };
                        // So that choosing the same file again counts as a change
                        input.set_value("");
                        state.bring_in(&studio, async move {
                            let picture = shrink(&file).await.map_err(|_| NOT_A_PICTURE)?;
                            api::upload_picture(&picture).await.map_err(|refusal| match refusal {
                                Refusal::NotUsable => NOT_A_PICTURE,
                                _ => FAILED,
                            })
                        });
                    }))
                })
            }))
        })
    }

    fn render_found(self: &Rc<Self>, studio: &Rc<Studio>, found: Found, number: usize) -> Dom {
        let state = self;
        let address = match &found {
            Found::Jigzi(image) => {
                module_image_url(image.lib, image.kind, PngImageFile::Thumbnail, image.id)
            }
            Found::Web(item) => item.thumbnail_url.to_string(),
        };
        html!("button", {
            .attr("type", "button")
            .attr("aria-label", &format!("Picture {number}"))
            .prop_signal("disabled", state.busy.signal())
            .child(html!("img", {
                .attr("alt", "")
                .attr("loading", "lazy")
                .attr("src", &address)
            }))
            .event(clone!(state, studio => move |_: events::Click| {
                state.take(&studio, found.clone());
            }))
        })
    }
}

/// Shows a picture that was chosen.
pub fn show(
    dom: DomBuilder<web_sys::HtmlElement>,
    image: &Image,
) -> DomBuilder<web_sys::HtmlElement> {
    dom.child(html!("img", {
        .attr("alt", "")
        .attr("src", &module_image_url(image.lib, image.kind, PngImageFile::Resized, image.id))
    }))
}

/// Draws a photo again at a sensible size, the right way up. Phone photos are large, and only say
/// which way up they are in a note that the server doesn't read.
async fn shrink(file: &File) -> Result<Blob, JsValue> {
    let address = Url::create_object_url_with_blob(file)?;
    let image = HtmlImageElement::new()?;
    image.set_src(&address);
    let decoded = JsFuture::from(image.decode()).await;
    let _ = Url::revoke_object_url(&address);
    decoded?;

    let (width, height) = (
        f64::from(image.natural_width()),
        f64::from(image.natural_height()),
    );
    let scale = (MAX_SIDE / width.max(height)).min(1.0);
    let (width, height) = ((width * scale).max(1.0), (height * scale).max(1.0));
    let canvas: HtmlCanvasElement = web_sys::window()
        .and_then(|window| window.document())
        .ok_or(JsValue::NULL)?
        .create_element("canvas")?
        .unchecked_into();
    canvas.set_width(width as u32);
    canvas.set_height(height as u32);
    let context: CanvasRenderingContext2d = canvas
        .get_context("2d")?
        .ok_or(JsValue::NULL)?
        .unchecked_into();
    context.draw_image_with_html_image_element_and_dw_and_dh(&image, 0.0, 0.0, width, height)?;

    let blob = js_sys::Promise::new(&mut |resolve, _| {
        let done = Closure::once_into_js(move |blob: JsValue| {
            let _ = resolve.call1(&JsValue::NULL, &blob);
        });
        let _ = canvas.to_blob(done.unchecked_ref());
    });
    JsFuture::from(blob).await?.dyn_into()
}
