//! `?debug=gallery`: every glyph of every built-in set, with lanes, numbered starts and a
//! direction arrow on each stroke, for checking the stroke data at a glance.

use crate::strings::STR_GALLERY_TITLE;
use dominator::{html, Dom};
use serde::Serialize;
use tracing_common::glyphs::GlyphSetId;
use utils::unwrap::UnwrapJiExt;
use wasm_bindgen::JsValue;

fn js<T: Serialize>(value: &T) -> JsValue {
    serde_wasm_bindgen::to_value(value).unwrap_ji()
}

/// Which sets to show: `?set=english_upper` shows one, otherwise all.
fn sets() -> Vec<GlyphSetId> {
    match crate::debug::query_param("set") {
        Some(name) => GlyphSetId::ALL
            .into_iter()
            .filter(|id| id.name() == name)
            .collect(),
        None => GlyphSetId::ALL.to_vec(),
    }
}

pub fn render() {
    // replace the app root (which shows the loading spinner) with the gallery
    let root = web_sys::window()
        .and_then(|w| w.document())
        .and_then(|d| d.get_element_by_id("root"));
    match root {
        Some(root) => {
            root.set_inner_html("");
            dominator::append_dom(&root, render_page());
        }
        None => {
            dominator::append_dom(&dominator::body(), render_page());
        }
    }
}

fn render_page() -> Dom {
    html!("main", {
        .style("position", "absolute")
        .style("inset", "0")
        .style("overflow-y", "auto")
        .style("font-family", "Poppins, sans-serif")
        .style("padding", "24px")
        .style("background", "#ffffff")
        .style("color", "#192150")
        .child(html!("h1", { .text(STR_GALLERY_TITLE) }))
        .children(sets().into_iter().map(|id| {
            let set = id.set();
            html!("section", {
                .child(html!("h2", { .text(id.title()) }))
                .child(html!("div", {
                    .style("display", "grid")
                    .style("grid-template-columns", "repeat(auto-fill, 180px)")
                    .style("gap", "12px")
                    .attr("dir", if set.is_rtl() { "rtl" } else { "ltr" })
                    .children(set.glyphs.iter().map(|glyph| {
                        html!("figure", {
                            .style("margin", "0")
                            .style("text-align", "center")
                            .style("border-width", "1px")
                            .style("border-style", "solid")
                            .style("border-color", "#e4e8f2")
                            .style("border-radius", "12px")
                            .child(html!("tracing-board", {
                                .style("width", "176px")
                                .style("height", "176px")
                                .prop("size", 176.0)
                                .prop("strokes", js(&glyph.strokes))
                                .prop("laneWidth", glyph.lane_width as f64)
                                .prop("starts", true)
                                .prop("arrows", true)
                                .prop("label", format!("{} {}", id.title(), glyph.label))
                            }))
                            .child(html!("figcaption", { .text(&glyph.label) }))
                        })
                    }))
                }))
            })
        }))
    })
}
