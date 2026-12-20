#![allow(dead_code)]
use once_cell::sync::OnceCell;
use shared::domain::{
    asset::AssetId,
    jig::JigId,
    module::{
        body::{
            _groups::design::BaseContent,
            tracing::{Attempts, Content, ItemSource, ModuleData as RawData, PlaySettings},
            ModuleAssist,
        },
        ModuleId,
    },
};
use utils::prelude::*;

pub static SETTINGS: OnceCell<DebugSettings> = OnceCell::new();

#[derive(Debug, Default)]
pub struct DebugSettings {
    pub data: Option<RawData>,
    pub skip_load_jig: bool,
}

impl DebugSettings {
    /// Sample content. `?items=N` keeps only the first N items (e.g. 1 for a one-item
    /// module) and `?attempts=N` limits the tries per item.
    pub fn debug() -> DebugSettings {
        let mut items = tracing_common::debug::sample_items();
        if let Some(n) = query_param("items").and_then(|n| n.parse::<usize>().ok()) {
            items.truncate(n.max(1));
        }
        let mut play_settings = PlaySettings::default();
        if let Some(n) = query_param("attempts").and_then(|n| n.parse::<u8>().ok()) {
            play_settings.attempts = Attempts::Limited(n.max(1));
        }
        DebugSettings {
            data: Some(RawData {
                content: Some(Content {
                    base: BaseContent {
                        theme: ThemeId::Chalkboard,
                        instructions: ModuleAssist::default(),
                        feedback: ModuleAssist::default(),
                        stickers: Vec::new(),
                        ..BaseContent::default()
                    },
                    source: ItemSource::default(),
                    items,
                    play_settings,
                    ..Content::default()
                }),
            }),
            skip_load_jig: true,
        }
    }
}

fn query_param(name: &str) -> Option<String> {
    let search = web_sys::window()?.location().search().ok()?;
    url::form_urlencoded::parse(search.trim_start_matches('?').as_bytes())
        .find(|(key, _)| key == name)
        .map(|(_, value)| value.into_owned())
}

pub fn init(asset_id: AssetId, _module_id: ModuleId) {
    if asset_id == AssetId::JigId(JigId::from_u128(0)) {
        SETTINGS.set(DebugSettings::debug()).unwrap_ji();
    } else {
        SETTINGS.set(DebugSettings::default()).unwrap_ji();
    }
}

pub fn settings() -> &'static DebugSettings {
    SETTINGS.get().unwrap_ji()
}
