//! The links of menus (`StickerLink::Module` in the stickers of Cover and Poster) in a copied JIG.

use serde_json::Value;
use std::collections::HashMap;
use uuid::Uuid;

/// Points the links in a module's stored contents at the new stable ids of a copied JIG. A link to a
/// module that isn't in the JIG stays as it is. Works on the stored JSON, so that nothing else in it
/// changes, however old it is.
pub(super) fn follow_modules(contents: &mut Value, new_ids: &HashMap<Uuid, Uuid>) {
    let Some(stickers) = contents
        .pointer_mut("/content/base/stickers")
        .and_then(Value::as_array_mut)
    else {
        return;
    };
    for sticker in stickers {
        for kind in ["Sprite", "Text"] {
            let Some(link) = sticker.pointer_mut(&format!("/{kind}/link/Module")) else {
                continue;
            };
            let new_id = link
                .as_str()
                .and_then(|id| Uuid::parse_str(id).ok())
                .and_then(|id| new_ids.get(&id));
            if let Some(new_id) = new_id {
                *link = Value::String(new_id.to_string());
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn links_follow_their_modules() {
        let [old, new, deleted] = [1, 2, 3].map(Uuid::from_u128);
        let board = |to: Uuid| {
            json!({ "content": { "base": { "stickers": [
                { "Sprite": { "flip_vertical": false, "link": { "Module": to } } },
                { "Text": { "value": "Games", "link": { "Module": to } } },
                { "Text": { "value": "The end", "link": "Finish" } },
                { "Text": { "value": "No link" } },
                { "Text": { "value": "Gone", "link": { "Module": deleted } } },
                { "Embed": { "host": {} } },
            ] } } })
        };
        let mut contents = board(old);
        follow_modules(&mut contents, &HashMap::from([(old, new)]));
        assert_eq!(contents, board(new));
    }

    #[test]
    fn contents_without_stickers_stay_as_they_are() {
        for contents in [
            json!(null),
            json!({ "content": null }),
            json!({ "content": { "pairs": [] } }),
        ] {
            let mut changed = contents.clone();
            follow_modules(&mut changed, &HashMap::new());
            assert_eq!(changed, contents);
        }
    }
}
