//! Drag & Drop: things to put in their right place on a picture.

use std::rc::Rc;

use dominator::{clone, events, html, with_node, Dom};
use futures_signals::{
    map_ref,
    signal::{LocalBoxSignal, Mutable, SignalExt},
    signal_vec::{MutableVec, SignalVecExt},
};
use shared::{
    domain::{
        module::{
            body::{
                _groups::design::{Sprite, Sticker, TraceKind},
                drag_drop::{
                    Interactive, Item, ItemKind, Mode, ModuleData, TargetArea, TargetTransform,
                },
                BodyExt, Image, ThemeId, Transform, Vec3,
            },
            ModuleBody, ModuleKind,
        },
        student::MIN_STUDENT_DRAG_THINGS,
    },
    media::PngImageFile,
};
use utils::path::module_image_url;
use web_sys::{HtmlElement, HtmlImageElement};

use super::{
    dom::pressed,
    editor::Editor,
    pictures::Picker,
    scene::{self, Limits, Point},
    Studio,
};
use crate::kidzone::dom::icon;

const MOST: usize = 6;

/// The box a thing is made to fit, as a part of the picture. The same numbers are in styles.css.
const SIZE: Point = (0.13, 0.2);
/// The size of the picture in the player's own units
const STAGE: Point = (1920.0, 1080.0);
/// Where things wait to be dragged: a strip along the bottom
const WAITING_Y: f64 = 0.89;
/// Right places are above that strip
const LIMITS: Limits = Limits {
    min: (SIZE.0 / 2.0, SIZE.1 / 2.0),
    max: (1.0 - SIZE.0 / 2.0, 0.68),
};

struct Thing {
    image: Image,
    at: Mutable<Point>,
    /// From the picture's own size to one that fits. Known once it's on the screen.
    scale: Mutable<f64>,
}

impl Thing {
    fn transform(&self, (x, y): Point) -> Transform {
        let scale = self.scale.get();
        Transform {
            // From the middle
            translation: Vec3([x - 0.5, y - 0.5, 0.0]),
            scale: Vec3([scale, scale, 1.0]),
            ..Transform::identity()
        }
    }
}

#[derive(Default)]
pub struct Drag {
    picture: Mutable<Option<Image>>,
    things: MutableVec<Rc<Thing>>,
    chosen: Mutable<Option<Rc<Thing>>>,
}

impl Drag {
    pub fn open(data: &ModuleData) -> Option<Self> {
        let content = data.content.as_ref()?;
        let things = content.items.iter().filter_map(|item| {
            let (Sticker::Sprite(sprite), ItemKind::Interactive(data)) =
                (&item.sticker, &item.kind)
            else {
                return None;
            };
            let right_place = data.target_transform.as_ref().unwrap_or(&sprite.transform);
            let Vec3([x, y, _]) = right_place.translation;
            Some(Rc::new(Thing {
                image: sprite.image.clone(),
                at: Mutable::new((x + 0.5, y + 0.5)),
                scale: Mutable::new(sprite.transform.scale.0[0]),
            }))
        });
        Some(Self {
            picture: Mutable::new(scene::read(&content.backgrounds)),
            things: MutableVec::new_with_values(things.collect()),
            chosen: Default::default(),
        })
    }

    fn add(&self, studio: &Studio, image: Image) {
        // Not on top of each other
        let count = self.things.lock_ref().len() as f64;
        let thing = Rc::new(Thing {
            image,
            at: Mutable::new((0.17 + count * 0.13, 0.3)),
            scale: Mutable::new(0.5),
        });
        self.chosen.set(Some(Rc::clone(&thing)));
        self.things.lock_mut().push_cloned(thing);
        studio.change();
    }

    fn render_thing(self: &Rc<Self>, studio: &Rc<Studio>, number: usize, thing: &Rc<Thing>) -> Dom {
        let state = self;
        let is_chosen = clone!(thing => move |now: &Option<Rc<Thing>>| {
            matches!(now, Some(now) if Rc::ptr_eq(now, &thing))
        });
        html!("button" => HtmlElement, {
            .class("thing")
            .attr("type", "button")
            .attr("aria-label", &format!("Thing {number}. Move it with the arrow keys."))
            .attr_signal("aria-pressed", state.chosen.signal_ref(is_chosen).map(pressed))
            .apply(|dom| scene::movable(dom, studio, &thing.at, LIMITS))
            .event(clone!(state, thing => move |_: events::Focus| {
                state.chosen.set(Some(Rc::clone(&thing)));
            }))
            .event(clone!(state, thing => move |_: events::PointerDown| {
                state.chosen.set(Some(Rc::clone(&thing)));
            }))
            .child(html!("img" => HtmlImageElement, {
                .attr("alt", "")
                .attr("draggable", "false")
                // The file that the player uses, because its size matters
                .attr("src", &module_image_url(thing.image.lib, thing.image.kind, PngImageFile::Resized, thing.image.id))
                .with_node!(picture => {
                    .event(clone!(studio, thing => move |_: events::Load| {
                        let (width, height) = (picture.natural_width(), picture.natural_height());
                        if width > 0 && height > 0 {
                            let across = SIZE.0 * STAGE.0 / f64::from(width);
                            let down = SIZE.1 * STAGE.1 / f64::from(height);
                            let scale = across.min(down);
                            if (thing.scale.replace(scale) - scale).abs() > 1e-6 {
                                studio.change();
                            }
                        }
                    }))
                })
            }))
        })
    }
}

impl Editor for Drag {
    fn ready(&self) -> LocalBoxSignal<'static, bool> {
        map_ref! {
            let picture = self.picture.signal_ref(Option::is_some),
            let things = self.things.signal_vec_cloned().len() =>
            *picture && *things >= MIN_STUDENT_DRAG_THINGS
        }
        .boxed_local()
    }

    fn need(&self, _: bool) -> &'static str {
        "Choose a picture and add at least 2 things."
    }

    fn render(self: Rc<Self>, studio: &Rc<Studio>) -> Dom {
        let state = self;
        html!("div", {
            .class("editor")
            .child(html!("p", {
                .class("tip")
                .text("Add things. Then drag each one to its right place.")
            }))
            .child(scene::render(studio, &state.picture, LIMITS, None, clone!(state, studio => move || vec![
                html!("p", {
                    .class("waiting")
                    .text("Things wait here at the start")
                }),
                html!("div", {
                    .class("editor")
                    .children_signal_vec(state.things.signal_vec_cloned().to_signal_map(clone!(state, studio => move |things| {
                        (1..)
                            .zip(things)
                            .map(|(number, thing)| state.render_thing(&studio, number, thing))
                            .collect::<Vec<_>>()
                    })).to_signal_vec())
                }),
            ])))
            .child_signal(map_ref! {
                let picture = state.picture.signal_ref(Option::is_some),
                let count = state.things.signal_vec_cloned().len(),
                let chosen = state.chosen.signal_cloned() =>
                (*picture, *count, chosen.clone())
            }.map(clone!(state, studio => move |(picture, count, chosen)| {
                // Things go on the picture, so that comes first
                picture.then(|| html!("div", {
                    .class("actions")
                    .apply_if(count < MOST, |dom| dom.child(html!("button", {
                        .class("button")
                        .class("quiet")
                        .attr("type", "button")
                        .child(icon("fa-solid fa-plus"))
                        .text("Add a thing")
                        .event(clone!(state, studio => move |_: events::Click| {
                            Picker::open(&studio, "", clone!(state, studio => move |image| state.add(&studio, image)));
                        }))
                    })))
                    .apply(|dom| match chosen {
                        Some(chosen) => dom.child(html!("button", {
                            .class("text-button")
                            .attr("type", "button")
                            .child(icon("fa-regular fa-trash-can"))
                            .text("Remove the one I chose")
                            .event(clone!(state, studio => move |_: events::Click| {
                                state.things.lock_mut().retain(|thing| !Rc::ptr_eq(thing, &chosen));
                                state.chosen.set(None);
                                studio.change();
                            }))
                        })),
                        None => dom,
                    })
                }))
            })))
        })
    }

    fn write(&self, _: ModuleKind, saved: Option<&ModuleBody>) -> Option<ModuleBody> {
        let mut data = match saved {
            Some(ModuleBody::DragDrop(data)) if data.content.is_some() => data.clone(),
            _ => ModuleData::new_with_mode_and_theme(Mode::SceneBuilder, ThemeId::Jigzi),
        };
        let content = data.content.as_mut()?;
        let things = self.things.lock_ref();
        scene::write(&mut content.backgrounds, &self.picture);
        content.items = things
            .iter()
            .enumerate()
            .map(|(i, thing)| {
                // The other way round, so that they don't wait under their right places
                let x = (things.len() - i) as f64 - 0.5;
                Item {
                    sticker: Sticker::Sprite(Sprite {
                        image: thing.image.clone(),
                        transform: thing.transform((x / things.len() as f64, WAITING_Y)),
                        effects: Vec::new(),
                        flip_horizontal: false,
                        flip_vertical: false,
                        hover_animation: None,
                        hidden: None,
                    }),
                    kind: ItemKind::Interactive(Interactive {
                        audio: None,
                        target_transform: Some(thing.transform(thing.at.get())),
                    }),
                }
            })
            .collect();
        content.target_areas = things
            .iter()
            .map(|thing| TargetArea {
                trace: scene::area(thing.at.get(), TraceKind::Regular),
            })
            .collect();
        // Two of the same picture can go in each other's place
        content.item_targets = things
            .iter()
            .enumerate()
            .flat_map(|(sticker_idx, thing)| {
                things
                    .iter()
                    .enumerate()
                    .filter(|(_, other)| other.image == thing.image)
                    .map(move |(trace_idx, other)| TargetTransform {
                        sticker_idx,
                        transform: thing.transform(other.at.get()),
                        trace_idx,
                    })
            })
            .collect();
        Some(ModuleBody::DragDrop(data))
    }
}
