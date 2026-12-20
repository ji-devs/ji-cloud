use std::{collections::HashSet, rc::Rc};

use futures_signals::signal::Mutable;
use shared::domain::admin::SearchSettingsResponse;

/// Admin page for the search settings: activity-text translation and its budget.
pub struct SearchSettings {
    /// The settings as last returned by the server. `None` until loaded.
    pub(super) loaded: Mutable<Option<SearchSettingsResponse>>,
    /// Message shown when loading fails.
    pub(super) load_error: Mutable<Option<String>>,
    /// Message shown when saving (or resetting) fails.
    pub(super) save_error: Mutable<Option<String>>,
    /// A request is in flight.
    pub(super) saving: Mutable<bool>,

    // The form, initialised from `loaded`.
    pub(super) enabled: Mutable<bool>,
    /// Selected target languages, as Google codes.
    pub(super) languages: Mutable<HashSet<String>>,
    /// The character budget as typed.
    pub(super) char_budget: Mutable<String>,

    /// Show the "really switch translation on?" confirmation.
    pub(super) confirm_enable: Mutable<bool>,
    /// Show the "really reset characters used?" confirmation.
    pub(super) confirm_reset: Mutable<bool>,
}

impl SearchSettings {
    pub fn new() -> Rc<Self> {
        Rc::new(Self {
            loaded: Mutable::new(None),
            load_error: Mutable::new(None),
            save_error: Mutable::new(None),
            saving: Mutable::new(false),
            enabled: Mutable::new(false),
            languages: Mutable::new(HashSet::new()),
            char_budget: Mutable::new(String::new()),
            confirm_enable: Mutable::new(false),
            confirm_reset: Mutable::new(false),
        })
    }
}
