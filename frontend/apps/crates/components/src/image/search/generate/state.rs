use std::{cell::RefCell, rc::Rc};

use dominator_helpers::futures::AsyncLoader;
use futures_signals::signal::Mutable;
use shared::domain::image::generate::{
    ImageGenerateResponse, ImageGenerationShape, ImageGenerationStyle,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GenerateStep {
    /// The picker shows its search
    Closed,
    Describe,
    Drawing,
    Results,
}

impl GenerateStep {
    /// The step of the `image-generate` element
    pub(super) fn to_str(self) -> &'static str {
        match self {
            Self::Closed | Self::Describe => "describe",
            Self::Drawing => "drawing",
            Self::Results => "results",
        }
    }
}

pub struct ImageGenerate {
    pub(super) background: bool,
    pub(super) step: Mutable<GenerateStep>,
    pub(super) prompt: Mutable<String>,
    /// The search the prompt was last filled in from
    pub(super) prompt_query: RefCell<String>,
    pub(super) style: Mutable<ImageGenerationStyle>,
    pub(super) shape: Mutable<ImageGenerationShape>,
    pub(super) transparent: Mutable<bool>,
    /// The last pictures made, kept until one is used or others are made
    pub(super) made: Mutable<Option<Rc<ImageGenerateResponse>>>,
    /// What the pictures were asked to be
    pub(super) summary: Mutable<String>,
    pub(super) picked: Mutable<usize>,
    /// The picked image is being saved
    pub(super) saving: Mutable<bool>,
    pub(super) error: Mutable<Option<&'static str>>,
    pub(super) loader: AsyncLoader,
}

impl ImageGenerate {
    pub fn new(background: bool) -> Rc<Self> {
        Rc::new(Self {
            background,
            step: Mutable::new(GenerateStep::Closed),
            prompt: Mutable::new(String::new()),
            prompt_query: RefCell::new(String::new()),
            style: Mutable::new(ImageGenerationStyle::Cartoon),
            shape: Mutable::new(match background {
                true => ImageGenerationShape::Background,
                false => ImageGenerationShape::Square,
            }),
            // a background fills the screen; an image is usually a sticker
            transparent: Mutable::new(!background),
            made: Mutable::new(None),
            summary: Mutable::new(String::new()),
            picked: Mutable::new(0),
            saving: Mutable::new(false),
            error: Mutable::new(None),
            loader: AsyncLoader::new(),
        })
    }

    /// The `mode` of the `image-generate` elements
    pub(super) fn mode(&self) -> &'static str {
        match self.background {
            true => "background",
            false => "image",
        }
    }
}
