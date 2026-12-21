use crate::images::meta::state::{MutableImage, State as MetaState};
use dominator_helpers::futures::AsyncLoader;
use futures_signals::signal::{Mutable, Signal};
use shared::domain::image::{
    ai_edit::{
        ImageAiRunId, ImageAiSession, ImageAiSessionId, ImageAiVariation, ImageAiVariationId,
    },
    ImageId,
};
use std::{
    cell::{Cell, RefCell},
    collections::{HashMap, HashSet},
    rc::Rc,
};

/// A message that's being answered.
pub struct Pending {
    pub text: String,
    pub status_text: Mutable<Option<String>>,
    pub run_id: Mutable<Option<ImageAiRunId>>,
    /// Cancel was clicked before the run's ID was known
    pub cancel_asked: Cell<bool>,
    /// The `message` request returned
    pub done: Cell<bool>,
}

/// What was last sent, for "Try again".
#[derive(Clone, Debug)]
pub struct Sent {
    pub text: String,
    pub base: Option<ImageAiVariationId>,
}

pub struct AiEdit {
    pub meta: Rc<MetaState>,
    pub image: Rc<MutableImage>,
    pub id: ImageId,
    pub session_id: ImageAiSessionId,
    pub session: Mutable<Option<ImageAiSession>>,
    /// The first URLs seen for each variation (url, download_url); replaced only after an image
    /// fails to load (an expired URL), so polling doesn't make images flicker
    pub urls: RefCell<HashMap<ImageAiVariationId, (String, String)>>,
    pub text: Mutable<String>,
    pub pending: Mutable<Option<Rc<Pending>>>,
    pub last_sent: RefCell<Option<Sent>>,
    pub confirm_remove: Mutable<Option<ImageAiVariationId>>,
    pub confirm_discard: Mutable<bool>,
    pub save_open: Mutable<bool>,
    /// A problem to show above the composer
    pub notice: Mutable<Option<String>>,
    pub loader: AsyncLoader,
    pub scroll_key: Mutable<u32>,
    /// A run left running (a reload mid-turn, another tab) is being watched until it ends
    pub watching: Cell<bool>,
    /// Runs whose prompt is shown ("Show prompt")
    pub shown_prompts: Mutable<HashSet<ImageAiRunId>>,
}

impl AiEdit {
    pub fn new(
        meta: Rc<MetaState>,
        image: Rc<MutableImage>,
        session_id: ImageAiSessionId,
    ) -> Rc<Self> {
        Rc::new(Self {
            id: meta.id,
            meta,
            image,
            session_id,
            session: Mutable::new(None),
            urls: RefCell::new(HashMap::new()),
            text: Mutable::new(String::new()),
            pending: Mutable::new(None),
            last_sent: RefCell::new(None),
            confirm_remove: Mutable::new(None),
            confirm_discard: Mutable::new(false),
            save_open: Mutable::new(false),
            notice: Mutable::new(None),
            loader: AsyncLoader::new(),
            scroll_key: Mutable::new(0),
            watching: Cell::new(false),
            shown_prompts: Mutable::new(HashSet::new()),
        })
    }

    /// Take a session from the API, keeping the URLs already shown.
    pub fn set_session(&self, session: ImageAiSession) {
        {
            let mut urls = self.urls.borrow_mut();
            for variation in &session.variations {
                urls.entry(variation.id)
                    .or_insert_with(|| (variation.url.clone(), variation.download_url.clone()));
            }
        }
        self.session.set(Some(session));
        self.scroll_key.replace_with(|k| *k + 1);
    }

    /// The stable URL to show a variation
    pub fn url(&self, variation: &ImageAiVariation) -> String {
        self.urls
            .borrow()
            .get(&variation.id)
            .map_or_else(|| variation.url.clone(), |(url, _)| url.clone())
    }

    /// The stable URL to download a variation
    pub fn download_url(&self, variation: &ImageAiVariation) -> String {
        self.urls
            .borrow()
            .get(&variation.id)
            .map_or_else(|| variation.download_url.clone(), |(_, url)| url.clone())
    }

    pub fn current(&self) -> Option<ImageAiVariation> {
        let session = self.session.lock_ref();
        let session = session.as_ref()?;
        let id = session.current_variation_id?;
        session.variations.iter().find(|v| v.id == id).cloned()
    }

    pub fn source(&self) -> Option<ImageAiVariation> {
        self.session
            .lock_ref()
            .as_ref()
            .and_then(|s| s.variations.iter().find(|v| v.is_source).cloned())
    }

    pub fn current_signal(&self) -> impl Signal<Item = Option<ImageAiVariation>> {
        self.session.signal_ref(|session| {
            let session = session.as_ref()?;
            let id = session.current_variation_id?;
            session.variations.iter().find(|v| v.id == id).cloned()
        })
    }

    pub fn is_pending_signal(&self) -> impl Signal<Item = bool> {
        self.pending.signal_ref(Option::is_some)
    }
}
