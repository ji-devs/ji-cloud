use super::Kind;

pub struct HebrewButtonsConfig {
    pub kind: Kind,
    pub on_open_toggle: Box<dyn Fn(bool)>,
    /// The field to type into, as a selector in the same shadow root. The popup then opens next to
    /// it and in place, rather than in the page's `OverlayContainer`, which is behind modal
    /// dialogs.
    pub field: Option<&'static str>,
}

impl Default for HebrewButtonsConfig {
    fn default() -> Self {
        Self {
            kind: Kind::Full,
            on_open_toggle: Box::new(|_b| {}),
            field: None,
        }
    }
}
