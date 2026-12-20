//! Sample content for the editor's and player's debug routes (no database needed): a
//! three-letter English range, one Hebrew cursive letter and an uploaded shape.

use shared::{
    domain::{
        image::ImageId,
        module::body::{
            tracing::{Guide, Stroke, TraceItem},
            Image,
        },
    },
    media::MediaLibrary,
};
use uuid::Uuid;

use crate::glyphs::GlyphSetId;

/// A picture from the global library, used as the uploaded shape's guide
pub const DEBUG_IMAGE_ID: &str = "9da11e0a-c17b-11eb-b863-570eea18a3bd";

/// The sample items
pub fn sample_items() -> Vec<TraceItem> {
    let upper = GlyphSetId::EnglishUpper.set();
    let mut items: Vec<TraceItem> = upper
        .range("A", "C")
        .into_iter()
        .enumerate()
        .map(|(i, glyph)| glyph.to_item(Uuid::from_u128(0x7ac1_0000 + i as u128)))
        .collect();

    if let Some(glyph) = GlyphSetId::HebrewCursive.set().glyph("ל") {
        items.push(glyph.to_item(Uuid::from_u128(0x7ac1_0010)));
    }

    let mut house = TraceItem::new(
        Uuid::from_u128(0x7ac1_0020),
        "House",
        vec![
            Stroke::new("M250 800 L250 450 L500 220 L750 450 L750 800"),
            Stroke::new("M250 800 L750 800"),
        ],
        140.0,
    );
    house.guide = Uuid::parse_str(DEBUG_IMAGE_ID).ok().map(|id| {
        Guide::Image(Image {
            id: ImageId(id),
            lib: MediaLibrary::Global,
            kind: Default::default(),
        })
    });
    items.push(house);

    items
}

#[cfg(test)]
mod tests {
    use super::*;
    use shared::domain::module::body::tracing::validate_item;

    #[test]
    fn sample_items_are_valid() {
        let items = sample_items();
        assert_eq!(items.len(), 5);
        assert!(items.iter().all(|i| validate_item(i).is_ok()));
    }
}
