//! Stored module bodies reach the client re-serialized, never raw: the
//! backend reads `jig_data_module.contents` into the typed body with `ModuleBody::transform_response_kind` and
//! serializes that. So aliased spellings in old rows come out as canonical variant names, missing defaulted
//! fields come out filled, an empty `item_targets` stays omitted, and `always_show` never appears.

use serde_json::{json, Map, Value};
use shared::domain::module::{ModuleBody, ModuleKind};

fn fixture(name: &str) -> Value {
    crate::all_fixtures()
        .into_iter()
        .find(|f| f.name == name)
        .unwrap_or_else(|| panic!("no fixture {name}"))
        .value
}

fn object(v: &mut Value) -> &mut Map<String, Value> {
    v.as_object_mut().expect("a JSON object")
}

/// Renames the single variant key of an externally tagged value.
fn retag(v: &Value, to: &str) -> Value {
    let (_, inner) = v
        .as_object()
        .and_then(|o| o.iter().next())
        .expect("a one-key object");
    json!({ to: inner.clone() })
}

/// What the backend sends for `contents` stored as `stored`.
fn served(stored: Value, kind: ModuleKind) -> Value {
    let body =
        ModuleBody::transform_response_kind(stored, kind).expect("the stored contents deserialize");
    serde_json::to_value(&body).expect("serialize")
}

fn keys(v: &Value, out: &mut Vec<String>) {
    match v {
        Value::Object(o) => {
            for (k, x) in o {
                out.push(k.clone());
                keys(x, out);
            }
        }
        Value::Array(a) => a.iter().for_each(|x| keys(x, out)),
        _ => {}
    }
}

fn strings(v: &Value, out: &mut Vec<String>) {
    match v {
        Value::String(s) => out.push(s.clone()),
        Value::Object(o) => o.values().for_each(|x| strings(x, out)),
        Value::Array(a) => a.iter().for_each(|x| strings(x, out)),
        _ => {}
    }
}

#[test]
fn stored_aliases_and_missing_defaults_are_served_canonical_and_filled() {
    // A drag-drop row written with every aliased spelling, without Image.kind and without item_targets.
    let mut content = fixture("omit-drag-drop-content-absent");
    assert!(content.get("item_targets").is_none());
    let base_item = content["items"][0].clone();
    let mut sprite = base_item["sticker"]["Sprite"].clone();
    object(&mut sprite["image"]).remove("kind");
    let text = fixture("design-sticker-aliases-input")[0]["text"].clone();
    let video = fixture("stored-video");
    let embed_sticker = video["content"]["base"]["stickers"]
        .as_array()
        .expect("stickers")
        .iter()
        .find(|s| s.get("Embed").is_some())
        .expect("the video fixture has an Embed sticker")
        .clone();
    let mut embed = embed_sticker["Embed"].clone();
    embed["host"] = retag(&embed["host"], "youtube");
    let mut items = Vec::new();
    for sticker in [
        json!({ "sprite": sprite }),
        json!({ "text": text }),
        json!({ "embed": embed }),
    ] {
        let mut item = base_item.clone();
        item["sticker"] = sticker;
        items.push(item);
    }
    content["items"] = Value::Array(items);
    let base_trace = content["target_areas"][0]["trace"].clone();
    let shapes = fixture("design-aliases-input");
    let mut areas = Vec::new();
    for (shape, kind) in shapes
        .as_array()
        .expect("shapes")
        .iter()
        .zip(["wrong", "correct", "regular", "wrong"])
    {
        let mut trace = base_trace.clone();
        trace["shape"] = shape.clone();
        trace["kind"] = json!(kind);
        areas.push(json!({ "trace": trace }));
    }
    content["target_areas"] = Value::Array(areas);
    content["instructions"]["always_show"] = json!(true);
    let sent = served(json!({ "content": content }), ModuleKind::DragDrop);
    let c = &sent["dragDrop"]["content"];

    let stickers: Vec<String> = c["items"]
        .as_array()
        .expect("items")
        .iter()
        .map(|i| {
            i["sticker"]
                .as_object()
                .and_then(|o| o.keys().next().cloned())
                .expect("tag")
        })
        .collect();
    assert_eq!(stickers, ["Sprite", "Text", "Embed"]);
    assert!(c["items"][2]["sticker"]["Embed"]["host"]
        .get("Youtube")
        .is_some());
    let shapes: Vec<String> = c["target_areas"]
        .as_array()
        .expect("areas")
        .iter()
        .map(|a| {
            a["trace"]["shape"]
                .as_object()
                .and_then(|o| o.keys().next().cloned())
                .expect("shape")
        })
        .collect();
    assert_eq!(shapes, ["Rect", "Ellipse", "Path", "PathCommands"]);
    let kinds: Vec<&Value> = c["target_areas"]
        .as_array()
        .expect("areas")
        .iter()
        .map(|a| &a["trace"]["kind"])
        .collect();
    assert_eq!(
        kinds,
        [
            &json!("Wrong"),
            &json!("Correct"),
            &json!("Regular"),
            &json!("Wrong")
        ]
    );
    // R1: Image.kind filled with its default.
    assert!(c["items"][0]["sticker"]["Sprite"]["image"]
        .get("kind")
        .is_some());
    // R2: an empty item_targets stays omitted.
    assert!(c.get("item_targets").is_none());

    let mut all_keys = Vec::new();
    keys(&sent, &mut all_keys);
    for alias in [
        "sprite",
        "embed",
        "youtube",
        "rect",
        "ellipse",
        "path",
        "pathCommands",
        "always_show",
    ] {
        assert!(
            !all_keys.iter().any(|k| k == alias),
            "{alias} must not be served"
        );
    }
    let mut all_strings = Vec::new();
    strings(&sent, &mut all_strings);
    for alias in ["wrong", "correct", "regular"] {
        assert!(
            !all_strings.iter().any(|s| s == alias),
            "{alias} must not be served"
        );
    }
}

#[test]
fn stored_rows_without_feedback_or_play_settings_are_served_filled() {
    let mut cover = fixture("stored-cover");
    object(&mut cover["content"]["base"]).remove("feedback");
    object(&mut cover["content"]).remove("play_settings");
    let sent = served(cover, ModuleKind::Cover);
    assert!(sent["cover"]["content"]["base"].get("feedback").is_some());
    assert!(sent["cover"]["content"].get("play_settings").is_some());

    let mut poster = fixture("stored-poster");
    object(&mut poster["content"]).remove("play_settings");
    let sent = served(poster, ModuleKind::Poster);
    assert!(sent["poster"]["content"].get("play_settings").is_some());

    let mut board = fixture("stored-tapping-board");
    object(&mut board["content"]).remove("play_settings");
    let sent = served(board, ModuleKind::TappingBoard);
    assert!(sent["tappingBoard"]["content"]
        .get("play_settings")
        .is_some());

    let mut memory = fixture("stored-memory");
    object(&mut memory["content"]["base"]).remove("feedback");
    let sent = served(memory, ModuleKind::Memory);
    assert!(sent["memoryGame"]["content"]["base"]
        .get("feedback")
        .is_some());
}
