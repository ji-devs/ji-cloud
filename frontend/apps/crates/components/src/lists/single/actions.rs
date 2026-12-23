use std::rc::Rc;

use dominator::clone;
use futures_signals::signal::Mutable;
use utils::unwrap::UnwrapJiExt;
use wasm_bindgen_futures::spawn_local;
use web_sys::File;

use super::state::State;
use crate::lists::upload::{
    join_messages, message_tooltip, parse_words, read_file, shorten, strings,
};

impl State {
    /// Adds the words in the file to the list
    pub fn upload_file(self: &Rc<Self>, file: File) {
        let state = self;
        (state.callbacks.set_tooltip_error)(None);

        spawn_local(clone!(state => async move {
            let message = match read_file(&file).await {
                Ok(file) => state.add_words(parse_words(&file.text)),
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
    fn add_words(&self, words: Vec<String>) -> Option<String> {
        let list = self.list.lock_ref();

        let (empty, filled): (Vec<&Mutable<String>>, Vec<_>) = list
            .iter()
            .partition(|row| row.lock_ref().trim().is_empty());

        let words: Vec<String> = words
            .into_iter()
            .filter(|word| {
                !filled
                    .iter()
                    .any(|row| row.lock_ref().trim() == word.as_str())
            })
            .collect();

        if words.is_empty() {
            return Some(strings::STR_NO_WORDS.to_string());
        }

        let left_out = words.len().saturating_sub(empty.len());
        let mut shortened = 0;

        for (row, word) in empty.into_iter().zip(words) {
            row.set(shorten(word, self.opts.char_limit, &mut shortened));
        }
        self.is_placeholder.set_neq(false);

        join_messages([
            (left_out > 0).then(|| strings::left_out(left_out, self.opts.max_rows, "word")),
            (shortened > 0).then(|| strings::shortened(shortened)),
        ])
    }
}
