//! Tracing: letters, numbers and shapes from Jigzi's own sets.

use std::rc::Rc;

use dominator::{clone, events, html, svg, Dom};
use futures_signals::signal::{LocalBoxSignal, Mutable, SignalExt};
use shared::domain::module::{
    body::{
        tracing::{BuiltInSet, ItemSource, LetterCase, ModuleData, Selection, TraceItem},
        BodyExt, ThemeId,
    },
    ModuleBody, ModuleKind,
};
use tracing_common::glyphs::{Glyph, GlyphSetId};
use uuid::Uuid;

use super::{dom::pressed, editor::Editor, Studio};

const MOST: usize = 6;
const FULL: &str = "You can choose 6. Tap one again to take it out.";

const SETS: [(&str, BuiltInSet); 4] = [
    ("אבג", BuiltInSet::HebrewPrint),
    ("ABC", BuiltInSet::English),
    ("123", BuiltInSet::Numbers),
    ("Shapes", BuiltInSet::Shapes),
];

pub struct Tracing {
    set: Mutable<BuiltInSet>,
    chosen: Mutable<Vec<TraceItem>>,
}

impl Default for Tracing {
    fn default() -> Self {
        Self {
            set: Mutable::new(BuiltInSet::HebrewPrint),
            chosen: Default::default(),
        }
    }
}

fn is_same(item: &TraceItem, glyph: &Glyph) -> bool {
    item.label == glyph.label && item.strokes == glyph.strokes()
}

/// Letters and numbers as text, shapes as a drawing.
fn render_glyph(label: &str, strokes: &[String]) -> Dom {
    if label.chars().count() == 1 {
        return html!("bdi", {
            .text(label)
        });
    }
    svg!("svg", {
        .attr("viewBox", "0 0 1000 1000")
        .attr("aria-hidden", "true")
        .children(strokes.iter().map(|stroke| svg!("path", {
            .attr("d", stroke)
        })))
    })
}

impl Tracing {
    pub fn open(data: &ModuleData) -> Option<Self> {
        let content = data.content.as_ref()?;
        let set = match content.source {
            ItemSource::BuiltIn { set, .. } => set,
            _ => BuiltInSet::HebrewPrint,
        };
        Some(Self {
            set: Mutable::new(set),
            chosen: Mutable::new(content.items.clone()),
        })
    }

    fn tap(&self, studio: &Studio, glyph: &Glyph) {
        let mut chosen = self.chosen.lock_mut();
        if let Some(index) = chosen.iter().position(|item| is_same(item, glyph)) {
            chosen.remove(index);
        } else if chosen.len() < MOST {
            chosen.push(glyph.to_item(Uuid::new_v4()));
        } else {
            studio.error.set(Some(FULL));
            return;
        }
        drop(chosen);
        studio.change();
    }

    fn render_set(self: &Rc<Self>, studio: &Rc<Studio>, set: BuiltInSet) -> Dom {
        let state = self;
        let glyphs = GlyphSetId::for_source(set, LetterCase::Upper).set();
        html!("div", {
            .class("signs")
            .class("glyphs")
            .attr("dir", if glyphs.is_rtl() { "rtl" } else { "ltr" })
            .children(glyphs.glyphs.iter().map(|glyph| html!("button", {
                .attr("type", "button")
                .attr("aria-label", &glyph.label)
                .attr_signal("aria-pressed", state.chosen.signal_ref(move |chosen| {
                    pressed(chosen.iter().any(|item| is_same(item, glyph)))
                }))
                .child(render_glyph(&glyph.label, &glyph.strokes))
                .event(clone!(state, studio => move |_: events::Click| state.tap(&studio, glyph)))
            })))
        })
    }
}

impl Editor for Tracing {
    fn ready(&self) -> LocalBoxSignal<'static, bool> {
        self.chosen
            .signal_ref(|chosen| !chosen.is_empty())
            .boxed_local()
    }

    fn need(&self, _: bool) -> &'static str {
        "Choose at least one."
    }

    fn render(self: Rc<Self>, studio: &Rc<Studio>) -> Dom {
        let state = self;
        html!("div", {
            .class("editor")
            .child(html!("p", {
                .class("tip")
                .text("Choose what to trace. Up to 6.")
            }))
            .child(html!("div", {
                .class("choices")
                .children(SETS.map(|(label, set)| html!("button", {
                    .class("choice")
                    .attr("type", "button")
                    .attr_signal("aria-pressed", state.set.signal().map(move |now| pressed(now == set)))
                    .text(label)
                    .event(clone!(state => move |_: events::Click| state.set.set(set)))
                })))
            }))
            .child_signal(state.set.signal().map(clone!(state, studio => move |set| {
                Some(state.render_set(&studio, set))
            })))
            .child_signal(state.chosen.signal_ref(|chosen| {
                (!chosen.is_empty()).then(|| html!("div", {
                    .class("traced")
                    .attr("role", "status")
                    .text("Chosen:")
                    .children(chosen.iter().map(|item| {
                        let strokes: Vec<String> =
                            item.strokes.iter().map(|stroke| stroke.path.clone()).collect();
                        html!("span", {
                            .attr("title", &item.label)
                            .child(render_glyph(&item.label, &strokes))
                        })
                    }))
                }))
            }))
        })
    }

    fn write(&self, _: ModuleKind, saved: Option<&ModuleBody>) -> Option<ModuleBody> {
        let mut data = match saved {
            Some(ModuleBody::Tracing(data)) if data.content.is_some() => data.clone(),
            _ => ModuleData::new_with_mode_and_theme((), ThemeId::Jigzi),
        };
        let content = data.content.as_mut()?;
        content.base.stickers.clear();
        content.source = ItemSource::BuiltIn {
            set: self.set.get(),
            case: LetterCase::Upper,
        };
        content.selection = Selection::Pick;
        content.items = self.chosen.get_cloned();
        Some(ModuleBody::Tracing(data))
    }
}
