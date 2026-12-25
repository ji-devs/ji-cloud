use serde::{Deserialize, Serialize};

/// Play settings
#[derive(Clone, Default, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "ts", ts(rename = "TappingBoardPlaySettings"))]
pub struct PlaySettings {
    /// hint style
    pub hint: Hint,

    /// next style
    pub next: Next,
}

/// Hint
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "ts", ts(rename = "TappingBoardPlaySettingsHint"))]
pub enum Hint {
    /// None
    None,

    /// Highlight
    Highlight,
}

impl Default for Hint {
    fn default() -> Self {
        Self::None
    }
}

/// Next
#[derive(Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "PlaySettingsNext"))]
pub enum Next {
    /// Continue
    Continue,

    /// SelectAll
    SelectAll,
}

impl Default for Next {
    fn default() -> Self {
        Self::Continue
    }
}
