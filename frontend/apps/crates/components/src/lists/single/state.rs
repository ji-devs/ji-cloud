use std::cell::RefCell;
use std::rc::Rc;

use super::callbacks::Callbacks;
use futures_signals::{
    signal::{Mutable, Signal},
    signal_vec::{MutableVec, SignalVecExt},
};
use web_sys::HtmlElement;

pub struct State {
    pub list: Rc<MutableVec<Mutable<String>>>,
    pub is_placeholder: Mutable<bool>,
    pub error_element_ref: RefCell<Option<HtmlElement>>,
    pub callbacks: Callbacks,
    pub opts: Options,
    pub confirm_clear: Mutable<bool>,
}

pub struct Options {
    /// number of rows to show
    pub max_rows: usize,
    /// minimum number of valid entries required
    pub min_valid: usize,
    /// longest word that can be uploaded
    pub char_limit: usize,
}

#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub enum Error {
    NumWords,
}

impl Error {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::NumWords => super::strings::error::STR_NUM_WORDS,
        }
    }
}

impl State {
    pub fn new(opts: Options, callbacks: Callbacks) -> Self {
        Self {
            list: Rc::new(MutableVec::new_with_values(
                (0..opts.max_rows)
                    .map(|_| Mutable::new(String::default()))
                    .collect(),
            )),
            is_placeholder: Mutable::new(true),
            error_element_ref: RefCell::new(None),
            callbacks,
            opts,
            confirm_clear: Mutable::new(false),
        }
    }

    pub fn derive_list(&self) -> Option<Vec<String>> {
        let list: Vec<String> = self
            .list
            .lock_ref()
            .iter()
            .map(|value| value.get_cloned())
            .filter(|value| !value.trim().is_empty())
            .collect();

        if list.len() < self.opts.min_valid {
            None
        } else {
            Some(list)
        }
    }

    pub fn is_valid_signal(&self) -> impl Signal<Item = bool> {
        let min_valid = self.opts.min_valid;

        self.list
            .signal_vec_cloned()
            .map_signal(|inner| inner.signal_cloned())
            .to_signal_map(move |values| {
                let len = values
                    .iter()
                    .filter(|value| !value.trim().is_empty())
                    .count();

                len >= min_valid
            })
    }

    pub fn clear(&self) {
        for mutable_string in self.list.lock_ref().iter() {
            mutable_string.set(String::default());
        }

        self.is_placeholder.set_neq(true);
    }
}
