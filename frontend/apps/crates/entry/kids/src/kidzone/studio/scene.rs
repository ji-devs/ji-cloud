//! The picture that an activity happens on, with things on it that can be moved. Positions are
//! parts of its width and height, from the top left, as the players have them.

use std::rc::Rc;

use dominator::{clone, events, html, with_node, Dom, DomBuilder, EventOptions};
use futures_signals::signal::{Mutable, Signal, SignalExt};
use shared::domain::module::body::{
    _groups::design::{Backgrounds, Trace, TraceKind, TraceShape},
    Background, Image, Transform, Vec3,
};
use utils::path::module_image_url;
use web_sys::{Element, HtmlElement};

use super::{pictures::Picker, Studio};
use crate::kidzone::dom::icon;

pub type Point = (f64, f64);

/// How far an arrow key moves something
const STEP: f64 = 0.02;

/// Where something may be.
#[derive(Clone, Copy)]
pub struct Limits {
    pub min: Point,
    pub max: Point,
}

impl Limits {
    fn hold(&self, (x, y): Point) -> Point {
        (
            x.clamp(self.min.0, self.max.0),
            y.clamp(self.min.1, self.max.1),
        )
    }
}

/// Half the width and height of a round area. The picture is 16 by 9, so this is a circle.
const RADIUS: Point = (0.06, 0.06 * 16.0 / 9.0);

/// Keeps a round area inside the picture
pub const AREA_LIMITS: Limits = Limits {
    min: RADIUS,
    max: (1.0 - RADIUS.0, 1.0 - RADIUS.1),
};

/// A round area to tap or to drop something on.
pub fn area((x, y): Point, kind: TraceKind) -> Trace {
    Trace {
        transform: Transform {
            translation: Vec3([x - RADIUS.0, y - RADIUS.1, 0.0]),
            ..Transform::identity()
        },
        shape: TraceShape::Ellipse(RADIUS.0, RADIUS.1),
        kind,
        audio: None,
        text: None,
    }
}

/// The middle of an area that this studio made.
pub fn middle(trace: &Trace) -> Point {
    let Vec3([x, y, _]) = trace.transform.translation;
    AREA_LIMITS.hold((x + RADIUS.0, y + RADIUS.1))
}

/// The picture behind an activity.
pub fn read(backgrounds: &Backgrounds) -> Option<Image> {
    match &backgrounds.layer_1 {
        Some(Background::Image(image)) => Some(image.clone()),
        _ => None,
    }
}

pub fn write(backgrounds: &mut Backgrounds, picture: &Mutable<Option<Image>>) {
    backgrounds.layer_1 = picture.get_cloned().map(Background::Image);
}

/// Shows the picture with `things` on it, and the button to choose it. `tap` gets the place of a
/// tap next to the things.
pub fn render(
    studio: &Rc<Studio>,
    picture: &Mutable<Option<Image>>,
    limits: Limits,
    tap: Option<Rc<dyn Fn(Point)>>,
    things: impl Fn() -> Vec<Dom> + 'static,
) -> Dom {
    let choose = clone!(studio, picture => move || {
        let chosen = picture.clone();
        Picker::open(&studio, "", move |image| chosen.set(Some(image)));
    });
    html!("div", {
        .class("scene-box")
        .child_signal(picture.signal_cloned().map(move |picture| Some(match picture {
            None => html!("button", {
                .class("scene")
                .class("empty")
                .attr("type", "button")
                .child(icon("fa-regular fa-image"))
                .text("Choose a picture")
                .event(clone!(choose => move |_: events::Click| choose()))
            }),
            Some(image) => html!("div", {
                .child(html!("div" => HtmlElement, {
                    .class("scene")
                    .child(html!("img-ui", {
                        .prop("path", "theme/jigzi/bg.jpg")
                    }))
                    .child(html!("img", {
                        .attr("alt", "")
                        .attr("draggable", "false")
                        .attr("src", &module_image_url(image.lib, image.kind, shared::media::PngImageFile::Resized, image.id))
                    }))
                    .apply(|dom| match tap.clone() {
                        Some(tap) => dom.child(html!("div" => HtmlElement, {
                            .class("taps")
                            .with_node!(taps => {
                                .event(move |e: events::Click| {
                                    tap(limits.hold(place(&taps, (e.x(), e.y()))));
                                })
                            })
                        })),
                        None => dom,
                    })
                    .children(things())
                }))
                .child(html!("button", {
                    .class("text-button")
                    .attr("type", "button")
                    .child(icon("fa-regular fa-image"))
                    .text("Change the picture")
                    .event(clone!(choose => move |_: events::Click| choose()))
                }))
            }),
        })))
    })
}

/// Where on an element a point of the window is.
fn place(element: &Element, (x, y): (impl Into<f64>, impl Into<f64>)) -> Point {
    let rect = element.get_bounding_client_rect();
    (
        (x.into() - rect.left()) / rect.width().max(1.0),
        (y.into() - rect.top()) / rect.height().max(1.0),
    )
}

/// Puts something on the scene, to be moved with a finger, the mouse or the arrow keys.
pub fn movable(
    dom: DomBuilder<HtmlElement>,
    studio: &Rc<Studio>,
    at: &Mutable<Point>,
    limits: Limits,
) -> DomBuilder<HtmlElement> {
    // From where it's held to its middle
    let held: Mutable<Option<Point>> = Mutable::new(None);
    let scene = |thing: &HtmlElement| thing.closest(".scene").ok().flatten();
    with_node!(dom, thing => {
        .class("movable")
        .style_signal("left", percent(at, |at| at.0))
        .style_signal("top", percent(at, |at| at.1))
        .event(clone!(thing, at, held => move |e: events::PointerDown| {
            let Some(scene) = scene(&thing) else { return };
            let (x, y) = place(&scene, (e.x(), e.y()));
            let now = at.get();
            held.set(Some((now.0 - x, now.1 - y)));
            let _ = thing.set_pointer_capture(e.pointer_id());
        }))
        .event(clone!(studio, thing, at, held => move |e: events::PointerMove| {
            let (Some(held), Some(scene)) = (held.get(), scene(&thing)) else { return };
            let (x, y) = place(&scene, (e.x(), e.y()));
            let to = limits.hold((x + held.0, y + held.1));
            if at.get() != to {
                at.set(to);
                studio.change();
            }
        }))
        .event(clone!(held => move |_: events::PointerUp| held.set(None)))
        .event(move |_: events::PointerCancel| held.set(None))
        .event_with_options(&EventOptions::preventable(), clone!(studio, at => move |e: events::KeyDown| {
            let (x, y) = match e.key().as_str() {
                "ArrowLeft" => (-STEP, 0.0),
                "ArrowRight" => (STEP, 0.0),
                "ArrowUp" => (0.0, -STEP),
                "ArrowDown" => (0.0, STEP),
                _ => return,
            };
            // The page would scroll
            e.prevent_default();
            let now = at.get();
            at.set(limits.hold((now.0 + x, now.1 + y)));
            studio.change();
        }))
    })
}

fn percent(at: &Mutable<Point>, side: fn(Point) -> f64) -> impl Signal<Item = String> {
    at.signal().map(move |at| format!("{}%", side(at) * 100.0))
}
