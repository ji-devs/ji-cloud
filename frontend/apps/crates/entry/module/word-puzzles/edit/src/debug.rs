#![allow(dead_code)]
use once_cell::sync::OnceCell;
use shared::domain::{
    asset::AssetId,
    module::{
        body::word_puzzles::{Mode, ModuleData as RawData, Origin, Step, WordLanguage},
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
    /// The Hanukkah sample. Query parameters:
    /// - `step=2|3|4` opens that step; `mode=crossword`; `lang=he`
    /// - `choose=1` starts on the choose-a-game screen
    /// - `fresh=1` keeps the sample words marked Suggested (the just-suggested look)
    pub fn debug() -> DebugSettings {
        if query_param("choose").is_some() {
            return DebugSettings {
                data: Some(RawData { content: None }),
                step: None,
                skip_save: true,
                skip_load_jig: true,
            };
        }
        let mode = match query_param("mode").as_deref() {
            Some("crossword") => Mode::Crossword,
            _ => Mode::WordSearch,
        };
        let language = match query_param("lang").as_deref() {
            Some("he") => WordLanguage::Hebrew,
            _ => WordLanguage::English,
        };
        let mut content = word_puzzles_common::debug::sample_content(mode, language);
        if query_param("fresh").is_none() {
            // as if the teacher has worked on the list: words are theirs, one clue edited
            for word in content.words.iter_mut() {
                word.origin = Origin::Teacher;
            }
            if let Some(word) = content.words.get_mut(1) {
                word.clue.origin = Origin::Teacher;
            }
        }
        let step = match query_param("step").as_deref() {
            Some("2") => Step::Two,
            Some("3") => Step::Three,
            Some("4") => Step::Four,
            _ => Step::One,
        };
        DebugSettings {
            data: Some(RawData {
                content: Some(content),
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
