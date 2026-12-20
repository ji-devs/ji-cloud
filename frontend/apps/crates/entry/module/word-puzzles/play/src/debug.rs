#![allow(dead_code)]
use once_cell::sync::OnceCell;
use shared::domain::{
    asset::AssetId,
    jig::JigId,
    module::{
        body::word_puzzles::{
            CheckAnswers, CrosswordInput, Mode, ModuleData as RawData, Timer, WordLanguage,
            WordListShows,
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
    /// The Hanukkah sample. Query parameters:
    /// - `mode=crossword`, `lang=he`
    /// - `shows=pictures|sound`, `timer=up|down`, `input=tiles`, `check=type`
    /// - `score=off`, `hints=off`
    pub fn debug() -> DebugSettings {
        let mode = match query_param("mode").as_deref() {
            Some("crossword") => Mode::Crossword,
            _ => Mode::WordSearch,
        };
        let language = match query_param("lang").as_deref() {
            Some("he") => WordLanguage::Hebrew,
            _ => WordLanguage::English,
        };
        let mut content = word_puzzles_common::debug::sample_content(mode, language);
        content.base.theme = ThemeId::Blank;
        let settings = &mut content.play_settings;
        settings.word_list_shows = match query_param("shows").as_deref() {
            Some("pictures") => WordListShows::Pictures,
            Some("sound") => WordListShows::SoundOnly,
            _ => WordListShows::Words,
        };
        settings.timer = match query_param("timer").as_deref() {
            Some("up") => Timer::CountUp,
            Some("down") => Timer::CountDown { seconds: 180 },
            _ => Timer::Off,
        };
        if query_param("input").as_deref() == Some("tiles") {
            settings.crossword_input = CrosswordInput::LetterTiles;
        }
        if query_param("check").as_deref() == Some("type") {
            settings.check_answers = CheckAnswers::AsTheyType;
        }
        if query_param("score").as_deref() == Some("off") {
            settings.show_score = false;
        }
        if query_param("hints").as_deref() == Some("off") {
            settings.hints = false;
        }
        DebugSettings {
            data: Some(RawData {
                content: Some(content),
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
