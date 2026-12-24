use std::rc::Rc;

use dominator::clone;
use shared::{
    api::endpoints::admin::{GetImageGenerationSettings, UpdateImageGenerationSettings},
    domain::admin::{
        AdminImageGenerationSettingsPath, ImageGenerationSettingsResponse,
        UpdateImageGenerationSettingsRequest,
    },
};
use utils::{fetch::ApiEndpointExt, toasts};
use wasm_bindgen_futures::spawn_local;

use super::ImageGeneration;

impl ImageGeneration {
    pub(super) fn load(self: &Rc<Self>) {
        let state = self;
        spawn_local(clone!(state => async move {
            match GetImageGenerationSettings::api_with_auth(AdminImageGenerationSettingsPath(), None).await {
                Ok(resp) => state.apply_response(resp),
                Err(err) => {
                    state.error.set(Some(format!("Couldn't load the settings: {err}")));
                }
            }
        }));
    }

    fn apply_response(&self, resp: ImageGenerationSettingsResponse) {
        self.model.set(resp.model);
        self.loaded.set(Some(resp));
    }

    pub(super) fn save(self: &Rc<Self>) {
        let state = self;
        if state.saving.replace(true) {
            return;
        }

        state.error.set(None);
        spawn_local(clone!(state => async move {
            let req = UpdateImageGenerationSettingsRequest {
                model: state.model.get(),
            };
            match UpdateImageGenerationSettings::api_with_auth(AdminImageGenerationSettingsPath(), Some(req)).await {
                Ok(resp) => {
                    state.apply_response(resp);
                    toasts::success("Settings saved");
                }
                Err(err) => {
                    state.error.set(Some(format!("Couldn't save the settings: {err}")));
                }
            }
            state.saving.set(false);
        }));
    }
}
