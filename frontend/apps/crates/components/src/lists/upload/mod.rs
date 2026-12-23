//! Lets the teacher fill a list from a file

mod parse;
pub mod strings;

pub use parse::{parse_pairs, parse_words, Pairs};

use std::{cell::RefCell, rc::Rc};

use dominator::{clone, html, with_node, Dom};
use js_sys::Uint8Array;
use utils::{prelude::*, text::limit_text};
use wasm_bindgen_futures::JsFuture;
use web_sys::{File, HtmlElement, HtmlInputElement, TextDecoder};

use crate::tooltip::{
    callbacks::TooltipErrorCallbacks,
    state::{
        Anchor, ContentAnchor, MoveStrategy, State as TooltipState, TooltipData, TooltipError,
        TooltipTarget,
    },
};

/// Word lists are tiny, anything bigger than this isn't one.
const MAX_FILE_BYTES: f64 = 1024.0 * 1024.0;

pub struct ListFile {
    pub text: String,
    /// Saved from a spreadsheet, so commas separate columns
    pub is_csv: bool,
}

/// Reads a text file. The error is a message for the teacher.
pub async fn read_file(file: &File) -> Result<ListFile, &'static str> {
    let name = file.name().to_lowercase();
    let is_csv = name.ends_with(".csv");

    if !(is_csv || name.ends_with(".txt") || name.ends_with(".tsv")) {
        return Err(strings::STR_WRONG_TYPE);
    }
    if file.size() > MAX_FILE_BYTES {
        return Err(strings::STR_TOO_LARGE);
    }

    let buffer = JsFuture::from(file.array_buffer())
        .await
        .map_err(|_| strings::STR_WRONG_TYPE)?;
    let bytes = Uint8Array::new(&buffer).to_vec();

    parse::decode(&bytes, decode_hebrew_windows)
        .map(|text| ListFile { text, is_csv })
        .ok_or(strings::STR_WRONG_TYPE)
}

/// Older Windows programs in Israel save text as windows-1255
fn decode_hebrew_windows(bytes: &[u8]) -> Option<String> {
    TextDecoder::new_with_label("windows-1255")
        .and_then(|decoder| decoder.decode_with_buffer_source(&Uint8Array::from(bytes)))
        .ok()
}

/// Cuts the word if it's too long for a card, and counts it in `shortened`
pub fn shorten(word: String, char_limit: usize, shortened: &mut usize) -> String {
    let limited = limit_text(char_limit, word.clone());
    if limited == word {
        word
    } else {
        *shortened += 1;
        limited.trim_end().to_string()
    }
}

/// Joins the messages that apply
pub fn join_messages<const N: usize>(messages: [Option<String>; N]) -> Option<String> {
    let messages: Vec<String> = messages.into_iter().flatten().collect();
    (!messages.is_empty()).then(|| messages.join(" "))
}

pub fn message_tooltip(
    target: HtmlElement,
    body: String,
    on_close: impl Fn() + 'static,
) -> Rc<TooltipState> {
    Rc::new(TooltipState::new(
        TooltipTarget::Element(target, MoveStrategy::None),
        TooltipData::Error(Rc::new(TooltipError {
            max_width: Some(185.0),
            target_anchor: Anchor::MiddleRight,
            content_anchor: ContentAnchor::OppositeH,
            body,
            callbacks: TooltipErrorCallbacks::new(Some(on_close)),
        })),
    ))
}

/// The upload button, for the `upload` slot of a list
pub fn render(on_file: impl Fn(File) + 'static) -> Dom {
    let input: Rc<RefCell<Option<HtmlInputElement>>> = Rc::new(RefCell::new(None));

    html!("div", {
        .prop("slot", "upload")
        .child(html!("input" => HtmlInputElement, {
            .style("display", "none")
            .prop("type", "file")
            .prop("accept", ".txt,.csv,.tsv,text/plain,text/csv")
            .after_inserted(clone!(input => move |elem| {
                *input.borrow_mut() = Some(elem);
            }))
            .with_node!(elem => {
                .event(move |_evt: events::Change| {
                    if let Some(file) = elem.files().and_then(|files| files.get(0)) {
                        on_file(file);
                    }
                    // So that choosing the same file again also triggers a change
                    elem.set_value("");
                })
            })
        }))
        .child(html!("button-rect", {
            .prop("kind", "outline")
            .prop("color", "blue")
            .prop("size", "regular")
            .style("background-color", "var(--white)")
            .child(html!("fa-icon", {
                .prop("icon", "fa-light fa-arrow-up-from-bracket")
            }))
            .text(strings::STR_UPLOAD)
            .event(move |_evt: events::Click| {
                if let Some(input) = input.borrow().as_ref() {
                    input.click();
                }
            })
        }))
    })
}
