//! Finding a picture: in Jigzi's library or on the student's own device.

use std::{cell::RefCell, rc::Rc};

use dominator::{clone, events, html, with_node, Dom, DomBuilder};
use futures_signals::{
    signal::{Mutable, SignalExt},
    signal_vec::{MutableVec, SignalVecExt},
};
use shared::{domain::module::body::Image, media::PngImageFile};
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

pub struct Picker {
    /// What to do with the picture that's chosen
    choose: Box<dyn Fn(Image)>,
    words: Mutable<String>,
    /// `None` while looking, `Some(None)` if that failed
    found: Mutable<Option<Option<Rc<MutableVec<Image>>>>>,
    /// The words that `found` is for: the box may say something else by now
    searched: RefCell<String>,
    /// The next page, if there is one
    next_page: Mutable<Option<u32>>,
    /// Bringing a picture in
    busy: Mutable<bool>,
    error: Mutable<Option<&'static str>>,
}

impl Picker {
    /// Opens it over the studio, looking for `words`.
    pub fn open(studio: &Studio, words: &str, choose: impl Fn(Image) + 'static) {
        let picker = Rc::new(Self {
            choose: Box::new(choose),
            words: Mutable::new(words.to_owned()),
            found: Default::default(),
            searched: Default::default(),
            next_page: Default::default(),
            busy: Default::default(),
            error: Default::default(),
        });
        picker.search();
        studio.window.set(Some(Window::Picture(picker)));
    }

    fn search(self: &Rc<Self>) {
        let state = Rc::clone(self);
        let words = self.words.get_cloned();
        self.found.set(None);
        self.next_page.set(None);
        self.error.set(None);
        spawn_local(async move {
            let found = api::library_pictures(words.clone(), 0).await;
            // An answer to an earlier question
            if words != *state.words.lock_ref() {
                return;
            }
            state.searched.replace(words);
            state.found.set(Some(match found {
                Ok(found) => {
                    state.next_page.set((found.pages > 1).then_some(1));
                    Some(Rc::new(MutableVec::new_with_values(found.pictures)))
                }
                Err(_) => {
                    state.error.set(Some(FAILED));
                    None
                }
            }));
        });
    }

    /// Adds the next page of Jigzi's pictures to the ones that are there.
    fn show_more(self: &Rc<Self>, found: &Rc<MutableVec<Image>>) {
        let Some(page) = self.next_page.replace(None) else {
            return;
        };
        self.error.set(None);
        let (state, found) = (Rc::clone(self), Rc::clone(found));
        let words = self.searched.borrow().clone();
        spawn_local(async move {
            let more = api::library_pictures(words, page).await;
            // Something else was looked for meanwhile
            if !matches!(&*state.found.lock_ref(), Some(Some(now)) if Rc::ptr_eq(now, &found)) {
                return;
            }
            match more {
                Ok(more) => {
                    found.lock_mut().extend(more.pictures);
                    state
                        .next_page
                        .set((page + 1 < more.pages).then_some(page + 1));
                }
                Err(_) => {
                    state.error.set(Some(FAILED));
                    state.next_page.set(Some(page));
                }
            }
        });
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
                    Some(Some(found)) if found.lock_ref().is_empty() => html!("p", {
                        .text("No pictures here. Try another word.")
                    }),
                    Some(Some(found)) => html!("div", {
                        .class("results")
                        .child(html!("div", {
                            .class("found")
                            .children_signal_vec(found.signal_vec_cloned().enumerate().map(clone!(state, studio => move |(i, found)| {
                                state.render_found(&studio, found, i.get().unwrap_or_default() + 1)
                            })))
                        }))
                        .child_signal(state.next_page.signal().map(clone!(state => move |next| {
                            next.map(|_| html!("button", {
                                .class("text-button")
                                .attr("type", "button")
                                .text("More pictures")
                                .event(clone!(state, found => move |_: events::Click| state.show_more(&found)))
                            }))
                        })))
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

    fn render_found(self: &Rc<Self>, studio: &Rc<Studio>, image: Image, number: usize) -> Dom {
        let state = self;
        let address = module_image_url(image.lib, image.kind, PngImageFile::Thumbnail, image.id);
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
                state.finish(&studio, image.clone());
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
