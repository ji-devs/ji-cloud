//! A small Hebrew keyboard that types into one field. The site's floating keyboard opens behind
//! modal dialogs, so dialogs and student screens use this one.

use dominator::{clone, events, html, Dom};
use futures_signals::signal::{Mutable, SignalExt};
use wasm_bindgen::JsCast;
use web_sys::{HtmlInputElement, HtmlTextAreaElement, Node};

/// The key that takes away the letter before the cursor
const DELETE: char = '\u{8}';

const LETTERS: &str = "אבגדהוזחטיכךלמםנןסעפףצץקרשת";

/// Renders the button and the keys. `field` finds the input or textarea to type into, starting
/// from the root these keys are in. Styled by the `hebrew-keys` classes of the host component.
pub fn render(field: &'static str) -> Dom {
    let open = Mutable::new(false);
    html!("div", {
        .class("hebrew-keys")
        .child(html!("button", {
            .class("hebrew-toggle")
            .attr("type", "button")
            .attr_signal("aria-expanded", open.signal_ref(|open| Some(if *open { "true" } else { "false" })))
            .text("א Hebrew keyboard")
            .event(clone!(open => move |_: events::Click| {
                open.set(!open.get());
            }))
        }))
        .child(html!("div", {
            .class("keys")
            .attr("dir", "rtl")
            .style_signal("display", open.signal().map(|open| (!open).then_some("none")))
            .children(LETTERS.chars().map(|letter| key(letter, &letter.to_string(), field)))
            .child(key(' ', "Space", field))
            .child(key(DELETE, "Delete", field))
        }))
    })
}

fn key(letter: char, label: &str, field: &'static str) -> Dom {
    html!("button", {
        .attr("type", "button")
        .attr("aria-label", label)
        .text(match letter {
            ' ' => "␣",
            DELETE => "⌫",
            _ => label,
        })
        .event(move |e: events::Click| {
            if let Some(button) = e.dyn_target::<web_sys::Element>() {
                insert(&button, field, letter);
            }
        })
    })
}

fn insert(button: &web_sys::Element, field: &str, letter: char) {
    let root: Node = button.get_root_node();
    let Some(target) = root
        .dyn_ref::<web_sys::DocumentFragment>()
        .and_then(|root| root.query_selector(field).ok().flatten())
    else {
        return;
    };
    // Without a selection, Delete takes the letter before the cursor
    let from = |start: u32, end: u32| match letter {
        DELETE if start == end => start.saturating_sub(1),
        _ => start,
    };
    let text = if letter == DELETE {
        String::new()
    } else {
        letter.to_string()
    };
    if let Some(input) = target.dyn_ref::<HtmlInputElement>() {
        let start = input.selection_start().ok().flatten().unwrap_or_default();
        let end = input.selection_end().ok().flatten().unwrap_or(start);
        let at_limit = letter != DELETE
            && input.max_length() > 0
            && input.value().encode_utf16().count() as i32 >= input.max_length()
            && start == end;
        if !at_limit {
            let _ = input.set_range_text_with_start_and_end_and_selection_mode(
                &text,
                from(start, end),
                end,
                web_sys::SelectionMode::End,
            );
        }
    } else if let Some(area) = target.dyn_ref::<HtmlTextAreaElement>() {
        let start = area.selection_start().ok().flatten().unwrap_or_default();
        let end = area.selection_end().ok().flatten().unwrap_or(start);
        let _ =
            area.set_range_text_with_start_and_end_and_mode(&text, from(start, end), end, "end");
    }
    // The field's own listeners keep the state
    let options = web_sys::EventInit::new();
    options.set_bubbles(true);
    if let Ok(event) = web_sys::Event::new_with_event_init_dict("input", &options) {
        let _ = target.dispatch_event(&event);
    }
}
