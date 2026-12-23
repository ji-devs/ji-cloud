//! Talking Poster: a picture with words, a recording, or both.

use std::rc::Rc;

use components::kidzone::hebrew_keys;
use dominator::{clone, events, html, with_node, Dom};
use futures_signals::{
    map_ref,
    signal::{LocalBoxSignal, Mutable, SignalExt},
};
use serde_json::json;
use shared::domain::module::{
    body::{
        _groups::design::{Sticker, Text},
        poster::{Mode, ModuleData},
        search_text::extract_rich_text,
        BodyExt, Image, ThemeId, Transform, Vec3,
    },
    ModuleBody, ModuleKind,
};
use web_sys::HtmlInputElement;

use super::{
    dom::{remember_typing, TYPING},
    editor::Editor,
    scene::{self, AREA_LIMITS},
    voice::Voice,
    Studio,
};

const WORDS_CHARS: usize = 60;
/// How far below the middle the words are, as a part of the height
const WORDS_DOWN: f64 = 0.36;

#[derive(Default)]
pub struct Poster {
    picture: Mutable<Option<Image>>,
    words: Mutable<String>,
    voice: Rc<Voice>,
}

/// The size for these words to fit on one line, out of a width of 1920.
fn font_size(words: &str) -> f64 {
    (2700.0 / words.chars().count().max(1) as f64).clamp(44.0, 110.0)
}

impl Poster {
    pub fn open(data: &ModuleData) -> Option<Self> {
        let content = data.content.as_ref()?;
        let words = content
            .base
            .stickers
            .iter()
            .find_map(|sticker| match sticker {
                Sticker::Text(text) => extract_rich_text(&text.value),
                _ => None,
            });
        Some(Self {
            picture: Mutable::new(scene::read(&content.base.backgrounds)),
            words: Mutable::new(words.unwrap_or_default()),
            voice: Rc::new(Voice::new(content.audio.clone())),
        })
    }

    fn sticker(&self) -> Option<Sticker> {
        let words = self.words.lock_ref().trim().to_owned();
        if words.is_empty() {
            return None;
        }
        let value = json!({
            "version": "0.1.0",
            "boxColor": "#ffffffe6",
            "content": [{ "children": [{
                "text": words,
                "element": "H1",
                "color": "#1b2250",
                "fontSize": font_size(&words),
            }] }],
        });
        Some(Sticker::Text(Text {
            transform: Transform {
                translation: Vec3([0.0, WORDS_DOWN, 0.0]),
                ..Transform::identity()
            },
            ..Text::from_value(value.to_string())
        }))
    }
}

impl Editor for Poster {
    fn ready(&self) -> LocalBoxSignal<'static, bool> {
        map_ref! {
            let picture = self.picture.signal_ref(Option::is_some),
            let words = self.words.signal_ref(|words| !words.trim().is_empty()),
            let recorded = self.voice.is_recorded() =>
            *picture && (*words || *recorded)
        }
        .boxed_local()
    }

    fn need(&self) -> &'static str {
        "Choose a picture. Then add words or a recording."
    }

    fn render(self: Rc<Self>, studio: &Rc<Studio>) -> Dom {
        let state = self;
        html!("div", {
            .class("editor")
            .child(scene::render(studio, &state.picture, AREA_LIMITS, None, clone!(state => move || {
                vec![html!("p", {
                    .class("poster-words")
                    .attr("dir", "auto")
                    // Out of a width of 1920, as in the player
                    .style_signal("font-size", state.words.signal_ref(|words| {
                        format!("{}cqw", font_size(words.trim()) / 19.2)
                    }))
                    .text_signal(state.words.signal_cloned())
                })]
            })))
            // Young students have the recording
            .apply_if(!studio.young, |dom| dom
                .child(html!("label", {
                    .class("field")
                    .text("Words on my poster")
                    .child(html!("input" => HtmlInputElement, {
                        .attr("dir", "auto")
                        .attr("maxlength", &WORDS_CHARS.to_string())
                        .attr("autocomplete", "off")
                        .prop("value", state.words.get_cloned())
                        .with_node!(input => {
                            .event(clone!(state, studio => move |_: events::Input| {
                                state.words.set(input.value());
                                studio.change();
                            }))
                        })
                        .apply(remember_typing)
                    }))
                }))
                .child(hebrew_keys::render(TYPING)))
            .child(html!("div", {
                .class("field")
                .text("What does your poster say?")
                .child(state.voice.render(studio, "the poster".to_owned()))
            }))
        })
    }

    fn write(&self, _: ModuleKind, saved: Option<&ModuleBody>) -> Option<ModuleBody> {
        let mut data = match saved {
            Some(ModuleBody::Poster(data)) => data.clone(),
            _ => ModuleData::new_with_mode_and_theme(Mode::Poster, ThemeId::Jigzi),
        };
        let content = data.content.as_mut()?;
        scene::write(&mut content.base.backgrounds, &self.picture);
        content.base.stickers = self.sticker().into_iter().collect();
        content.audio = self.voice.audio.get_cloned();
        Some(ModuleBody::Poster(data))
    }
}
