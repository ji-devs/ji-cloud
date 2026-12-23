//! The KidZone characters. They are small, so they ship inside the app rather than on the media
//! server.

use std::{cell::RefCell, collections::HashMap};

use utils::unwrap::UnwrapJiExt;

const CHARACTERS: [&[u8]; shared::domain::class::STUDENT_CHARACTERS as usize] = [
    include_bytes!("./art/m0.png"),
    include_bytes!("./art/m1.png"),
    include_bytes!("./art/m2.png"),
    include_bytes!("./art/m3.png"),
    include_bytes!("./art/m4.png"),
];
/// In the order of `FeedbackSticker::ALL`
const STICKERS: [&[u8]; shared::domain::student::FeedbackSticker::ALL.len()] = [
    include_bytes!("./art/s0.png"),
    include_bytes!("./art/s1.png"),
    include_bytes!("./art/s2.png"),
    include_bytes!("./art/s3.png"),
    include_bytes!("./art/s4.png"),
    include_bytes!("./art/s5.png"),
];
const MASCOT: &[u8] = include_bytes!("./art/mascot.png");
const CARD_LOGO: &[u8] = include_bytes!("./art/card-logo.png");

thread_local! {
    static URLS: RefCell<HashMap<*const u8, String>> = Default::default();
}

/// An object URL for an embedded image, made once for the life of the page.
pub fn image_url(image: &'static [u8], mime: &str) -> String {
    URLS.with(|urls| {
        urls.borrow_mut()
            .entry(image.as_ptr())
            .or_insert_with(|| {
                let parts = js_sys::Array::of1(&js_sys::Uint8Array::from(image));
                let options = web_sys::BlobPropertyBag::new();
                options.set_type(mime);
                let blob = web_sys::Blob::new_with_u8_array_sequence_and_options(&parts, &options)
                    .unwrap_ji();
                web_sys::Url::create_object_url_with_blob(&blob).unwrap_ji()
            })
            .clone()
    })
}

fn png_url(png: &'static [u8]) -> String {
    image_url(png, "image/png")
}

/// The picture of a student's character.
pub fn character_url(character: i16) -> String {
    let index = character.rem_euclid(CHARACTERS.len() as i16) as usize;
    png_url(CHARACTERS[index])
}

pub fn sticker_url(sticker: shared::domain::student::FeedbackSticker) -> String {
    png_url(STICKERS[sticker as usize])
}

pub fn mascot_url() -> String {
    png_url(MASCOT)
}

pub fn card_logo_url() -> String {
    png_url(CARD_LOGO)
}
