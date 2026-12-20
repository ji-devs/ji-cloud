#![allow(dead_code)]
use once_cell::sync::OnceCell;
use shared::domain::{
    asset::AssetId,
    module::{
        body::{
            _groups::design::BaseContent,
            tracing::{Content, ItemSource, ModuleData as RawData, Selection, Step},
            ModuleAssist,
        },
        ModuleId,
    },
};
use utils::prelude::*;
use uuid::Uuid;

pub static SETTINGS: OnceCell<DebugSettings> = OnceCell::new();

#[derive(Debug, Default)]
pub struct DebugSettings {
    pub data: Option<RawData>,
    pub step: Option<Step>,
    pub skip_save: bool,
    pub skip_load_jig: bool,
}

impl DebugSettings {
    /// Sample content (a 3-letter English range, a Hebrew cursive letter and an uploaded
    /// shape). `?step=2` or `?step=3` opens that step.
    pub fn debug() -> DebugSettings {
        let items = tracing_common::debug::sample_items();
        let step = match query_param("step").as_deref() {
            Some("2") => Step::Two,
            Some("3") => Step::Three,
            Some("4") => Step::Four,
            _ => Step::One,
        };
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
                    selection: Selection::Pick,
                    items,
                    ..Content::default()
                }),
            }),
            step: Some(step),
            skip_save: true,
            skip_load_jig: true,
        }
    }
}

pub fn query_param(name: &str) -> Option<String> {
    let search = web_sys::window()?.location().search().ok()?;
    url::form_urlencoded::parse(search.trim_start_matches('?').as_bytes())
        .find(|(key, _)| key == name)
        .map(|(_, value)| value.into_owned())
}

pub fn init(asset_id: AssetId, _module_id: ModuleId) {
    if asset_id.uuid() == &Uuid::from_u128(0) {
        SETTINGS.set(DebugSettings::debug()).unwrap_ji();
    } else {
        SETTINGS.set(DebugSettings::default()).unwrap_ji();
    }
}

pub fn settings() -> &'static DebugSettings {
    SETTINGS.get().unwrap_ji()
}
