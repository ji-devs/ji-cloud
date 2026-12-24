use std::rc::Rc;

use futures_signals::signal::Mutable;
use shared::domain::{
    admin::ImageGenerationSettingsResponse, image::generate::ImageGenerationModel,
};

/// Admin page for "Generate with AI" in the image picker: which model draws the pictures, and
/// what they cost.
pub struct ImageGeneration {
    /// The settings as last returned by the server. `None` until loaded.
    pub(super) loaded: Mutable<Option<ImageGenerationSettingsResponse>>,
    /// Message shown when loading or saving fails.
    pub(super) error: Mutable<Option<String>>,
    pub(super) saving: Mutable<bool>,
    /// The model chosen in the form
    pub(super) model: Mutable<ImageGenerationModel>,
}

impl ImageGeneration {
    pub fn new() -> Rc<Self> {
        Rc::new(Self {
            loaded: Mutable::new(None),
            error: Mutable::new(None),
            saving: Mutable::new(false),
            model: Mutable::new(ImageGenerationModel::default()),
        })
    }
}
