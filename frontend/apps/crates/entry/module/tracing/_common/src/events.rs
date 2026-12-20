//! Custom events sent by the tracing elements (`frontend/elements/src/module/tracing`).

use dominator_helpers::make_custom_event_serde;
use serde::Deserialize;
use wasm_bindgen::{JsCast, JsValue};

use crate::geometry::Point;

/// A point in glyph units
#[derive(Deserialize, Debug, Clone, Copy)]
pub struct TracePointData {
    /// x
    pub x: f32,
    /// y
    pub y: f32,
}

impl From<TracePointData> for Point {
    fn from(d: TracePointData) -> Self {
        Point::new(d.x, d.y)
    }
}

make_custom_event_serde!("trace-down", TraceDown, TracePointData);
make_custom_event_serde!("trace-move", TraceMove, TracePointData);
make_custom_event_serde!("trace-up", TraceUp, TracePointData);

impl TraceDown {
    /// The point
    pub fn point(&self) -> Point {
        self.data().into()
    }
}
impl TraceMove {
    /// The point
    pub fn point(&self) -> Point {
        self.data().into()
    }
}
impl TraceUp {
    /// The point
    pub fn point(&self) -> Point {
        self.data().into()
    }
}

/// A stroke tool point handle
#[derive(Deserialize, Debug, Clone, Copy)]
pub struct PointHandleData {
    /// stroke index
    pub stroke: usize,
    /// point index in the stroke
    pub index: usize,
    /// x (moves only)
    #[serde(default)]
    pub x: f32,
    /// y (moves only)
    #[serde(default)]
    pub y: f32,
}

make_custom_event_serde!("point-move", PointMove, PointHandleData);
make_custom_event_serde!("point-up", PointUp, PointHandleData);
make_custom_event_serde!("point-delete", PointDelete, PointHandleData);

/// What an editor control did (see `edit/action.ts`)
#[derive(Deserialize, Debug, Clone, Default)]
pub struct TracingActionData {
    /// which control
    pub kind: String,
    /// string value
    #[serde(default)]
    pub value: Option<String>,
    /// index
    #[serde(default)]
    pub index: Option<usize>,
    /// target index (reorders)
    #[serde(default)]
    pub to: Option<usize>,
    /// number value
    #[serde(default)]
    pub number: Option<f64>,
    /// boolean value
    #[serde(default)]
    pub flag: Option<bool>,
}

make_custom_event_serde!("tracing-action", TracingAction, TracingActionData);

/// A glyph read from a font in the browser
#[derive(Deserialize, Debug, Clone)]
pub struct FontGlyphData {
    /// the character
    pub label: String,
    /// "upper", "lower" or none
    #[serde(default)]
    pub case: Option<String>,
    /// SVG path data in the 1000 box
    pub outline: String,
}

/// The Add language dialog was submitted
#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AddLanguageData {
    /// name
    pub name: String,
    /// "ltr" or "rtl"
    pub direction: String,
    /// "font" or "pictures"
    pub source: String,
    /// has upper and lower case
    pub has_case: bool,
    /// glyphs read from the font
    #[serde(default)]
    pub glyphs: Vec<FontGlyphData>,
    /// labels of the uploaded pictures, in order
    #[serde(default)]
    pub labels: Vec<String>,
}

make_custom_event_serde!("tracing-add-language", TracingAddLanguage, AddLanguageData);

dominator_helpers::temp_make_event!(TracingPictures, "tracing-pictures" => web_sys::CustomEvent);

impl TracingPictures {
    /// The picked files
    pub fn files(&self) -> Vec<web_sys::File> {
        let detail = self.event.detail();
        let files = js_sys::Reflect::get(&detail, &JsValue::from_str("files"))
            .unwrap_or(JsValue::UNDEFINED);
        js_sys::Array::from(&files)
            .iter()
            .filter_map(|f| f.dyn_into::<web_sys::File>().ok())
            .collect()
    }
}
