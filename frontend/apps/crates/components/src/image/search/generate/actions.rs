use std::rc::Rc;

use dominator::clone;
use futures_signals::signal_vec::MutableVec;
use shared::{
    api::endpoints::image::generate::{Generate, Use},
    domain::{
        image::{
            generate::{
                ImageGenerateRequest, ImageGenerationPath, ImageGenerationUsePath,
                ImageGenerationUseRequest,
            },
            ImageFileKind,
        },
        module::body::Image,
    },
    media::MediaLibrary,
};
use utils::{prelude::*, toasts};

use super::state::{GenerateStep, ImageGenerate};
use crate::image::search::{
    state::{PremiumableImage, SearchMode},
    ImageSearch,
};

const STR_UNSUITABLE: &str =
    "We can't make that one for a classroom. Try describing something else.";
const STR_UNAVAILABLE: &str = "Making images with AI isn't available right now.";
const STR_FAILED: &str = "That didn't work. Please try again.";
const STR_USE_FAILED: &str = "We couldn't save that image. Try again, or make new ones.";

const STR_BACKGROUND_APPLIED: &str = "Background applied";
const STR_IMAGE_ADDED: &str = "Image added, and saved in My recent";
const STR_IMAGE_SAVED: &str = "Saved in My recent. Drag it to where you want it.";

impl ImageGenerate {
    /// Opens the last pictures made, if none was used. Otherwise, or after a new search, opens
    /// the description, filled in from what was searched for (unless it already was, so changes
    /// to it are kept).
    pub(super) fn open(&self, query: &str) {
        let query = query.trim();
        if !query.is_empty() && *self.prompt_query.borrow() != query {
            *self.prompt_query.borrow_mut() = query.to_string();
            self.prompt.set(query.to_string());
            self.made.set(None);
        }
        self.show(match self.made.lock_ref().is_some() {
            true => GenerateStep::Results,
            false => GenerateStep::Describe,
        });
    }

    /// From the description back to the last pictures made, if any, and otherwise to the search.
    pub(super) fn back(&self) {
        let to_results =
            self.step.get() == GenerateStep::Describe && self.made.lock_ref().is_some();
        self.show(match to_results {
            true => GenerateStep::Results,
            false => GenerateStep::Closed,
        });
    }

    /// Goes to a step, dropping whatever was loading.
    pub(super) fn show(&self, step: GenerateStep) {
        self.loader.cancel();
        self.saving.set_neq(false);
        self.error.set_neq(None);
        self.step.set_neq(step);
    }

    pub(super) fn generate(self: &Rc<Self>) {
        let state = self;
        let req = ImageGenerateRequest {
            prompt: state.prompt.get_cloned(),
            style: state.style.get(),
            shape: state.shape.get(),
            transparent: state.transparent.get(),
        };
        let summary = format!(
            "“{}” · {} · {}",
            req.prompt.trim(),
            req.style.label(),
            req.shape.label()
        );
        state.show(GenerateStep::Drawing);

        state.loader.load(clone!(state => async move {
            let (res, status) = Generate::api_with_auth_status(ImageGenerationPath(), Some(req)).await;
            side_effect_status_code(status).await;
            match res {
                Ok(made) => {
                    state.picked.set_neq(0);
                    state.summary.set(summary);
                    state.made.set(Some(Rc::new(made)));
                    state.step.set(GenerateStep::Results);
                }
                Err(_) => {
                    state.error.set(Some(match status {
                        422 => STR_UNSUITABLE,
                        501 => STR_UNAVAILABLE,
                        _ => STR_FAILED,
                    }));
                    state.step.set(GenerateStep::Describe);
                }
            }
        }));
    }

    /// Saves the picked image to the user's library and selects it in the picker.
    pub(super) fn use_picked(self: &Rc<Self>, search: &Rc<ImageSearch>) {
        let state = self;
        let Some(made) = state.made.get_cloned() else {
            return;
        };
        if state.saving.replace(true) {
            return;
        }
        state.error.set_neq(None);

        let req = ImageGenerationUseRequest {
            option: state.picked.get(),
        };
        state.loader.load(clone!(state, search => async move {
            let res = Use::api_with_auth(ImageGenerationUsePath(made.id), Some(req)).await;
            state.saving.set(false);
            match res {
                Ok(res) => {
                    state.made.set(None);
                    state.step.set(GenerateStep::Closed);
                    toasts::success(match (state.background, search.callbacks.on_select.is_some()) {
                        (true, _) => STR_BACKGROUND_APPLIED,
                        (false, true) => STR_IMAGE_ADDED,
                        // the card games take images only by dragging
                        (false, false) => STR_IMAGE_SAVED,
                    });
                    let image = Image {
                        id: res.id,
                        lib: MediaLibrary::User,
                        kind: ImageFileKind::Png,
                    };
                    if let SearchMode::Generated(images) = search.search_mode.get_cloned() {
                        let mut images = images.lock_ref().to_vec();
                        images.insert(0, PremiumableImage::from_image_free(image.clone()));
                        search.search_mode.set(SearchMode::Generated(Rc::new(
                            MutableVec::new_with_values(images),
                        )));
                    }
                    // last: selecting may close the picker, and this with it
                    search.set_selected(image);
                }
                Err(_) => state.error.set(Some(STR_USE_FAILED)),
            }
        }));
    }
}
