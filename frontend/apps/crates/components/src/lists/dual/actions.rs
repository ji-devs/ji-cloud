use std::rc::Rc;

use dominator::clone;
use futures_signals::signal::Mutable;
use utils::unwrap::UnwrapJiExt;
use wasm_bindgen_futures::spawn_local;
use web_sys::File;

use super::state::State;
use crate::lists::upload::{
    join_messages, message_tooltip, parse_pairs, read_file, shorten, strings, Pairs,
};

impl State {
    /// Adds the pairs in the file to the list
    pub fn upload_file(self: &Rc<Self>, file: File) {
        let state = self;
        (state.callbacks.set_tooltip_error)(None);

        spawn_local(clone!(state => async move {
            let message = match read_file(&file).await {
                Ok(file) => {
                    let tabs_only = state.opts.has_sentences && !file.is_csv;
                    state.add_pairs(parse_pairs(&file.text, tabs_only))
                }
                Err(message) => Some(message.to_string()),
            };

            if let Some(message) = message {
                let target = state.error_element_ref.borrow().as_ref().unwrap_ji().clone();
                let tooltip = message_tooltip(target, message, clone!(state => move || {
                    (state.callbacks.set_tooltip_error)(None);
                }));
                (state.callbacks.set_tooltip_error)(Some(tooltip));
            }
        }));
    }

    /// Fills the empty rows, keeping what the teacher already typed. Returns a message if there's
    /// something that the teacher should know.
    fn add_pairs(&self, Pairs { pairs, had_extra }: Pairs) -> Option<String> {
        let left = self.left.lock_ref();
        let right = self.right.lock_ref();

        let (empty, filled): (Vec<(&Mutable<String>, &Mutable<String>)>, Vec<_>) =
            left.iter().zip(right.iter()).partition(|(left, right)| {
                left.lock_ref().trim().is_empty() && right.lock_ref().trim().is_empty()
            });

        let pairs: Vec<(String, String)> = pairs
            .into_iter()
            .filter(|pair| {
                !filled.iter().any(|(left, right)| {
                    left.lock_ref().trim() == pair.0 && right.lock_ref().trim() == pair.1
                })
            })
            .collect();

        if pairs.is_empty() {
            return Some(strings::STR_NO_WORDS.to_string());
        }

        let left_out = pairs.len().saturating_sub(empty.len());
        let mut shortened = 0;
        let mut incomplete = 0;

        for ((left, right), pair) in empty.into_iter().zip(pairs) {
            if pair.0.is_empty() || pair.1.is_empty() {
                incomplete += 1;
            }
            left.set(shorten(pair.0, self.opts.char_limit, &mut shortened));
            right.set(shorten(pair.1, self.opts.char_limit, &mut shortened));
        }
        self.is_placeholder.set_neq(false);

        join_messages([
            (left_out > 0).then(|| strings::left_out(left_out, self.opts.max_rows, "pair")),
            (incomplete > 0).then(|| strings::incomplete(incomplete)),
            had_extra.then(|| strings::STR_EXTRA_ITEMS.to_string()),
            (shortened > 0).then(|| strings::shortened(shortened)),
        ])
    }
}
