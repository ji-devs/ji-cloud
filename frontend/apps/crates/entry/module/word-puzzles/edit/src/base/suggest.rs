//! Suggested words and clues from the API (`/v1/word-puzzles/suggest-*`).
//!
//! - 501: suggestions aren't configured: every suggestion control is hidden.
//! - 429: "Too many suggestions for now — try again in a few minutes."
//! - anything else that fails: "Couldn't get suggestions — try again".

use super::state::*;
use crate::strings::*;
use dominator::clone;
use shared::{
    api::endpoints::word_puzzles,
    domain::{
        module::body::word_puzzles::{
            grid_form, Mode, Origin, Topic, WordItem, MAX_TOPIC_CHARS, MAX_WORDS,
        },
        word_puzzles::{
            SuggestCluesPath, SuggestCluesRequest, SuggestWordsPath, SuggestWordsRequest,
        },
    },
};
use std::rc::Rc;
use utils::prelude::*;
use uuid::Uuid;
use wasm_bindgen_futures::spawn_local;

/// The shortest topic that gets suggestions
const MIN_TOPIC_CHARS: usize = 2;
/// Words "Add 4 more" asks for
const ADD_MORE: usize = 4;
/// Most entries the API takes in `exclude`
const MAX_EXCLUDE: usize = 50;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Failure {
    NotConfigured,
    RateLimited,
    Failed,
}

fn failure(status: u16) -> Failure {
    match status {
        501 => Failure::NotConfigured,
        429 => Failure::RateLimited,
        _ => Failure::Failed,
    }
}

/// How suggested words join the list
#[derive(Clone, Copy, PartialEq, Eq)]
enum Placement {
    /// replace every row
    ReplaceAll,
    /// replace the suggested rows, keep the teacher's
    ReplaceSuggested,
    /// add to the end
    Append,
}

thread_local! {
    /// The probe's answer, kept for the page's life (undo and redo re-init the editor)
    static CONFIGURED: std::cell::Cell<Option<bool>> = const { std::cell::Cell::new(None) };
}

impl Base {
    /// Find out once whether suggestions are configured: an empty-topic request is checked
    /// before anything else and costs no quota. 501 (not configured) or 404 (an API without the
    /// routes yet) keeps suggestions hidden; any other answer (400 when configured) shows them.
    pub fn probe_suggestions(self: &Rc<Self>) {
        // Assess & Review: the words come from the bank, so nothing is suggested
        if self.assess_review {
            return;
        }
        if let Some(configured) = CONFIGURED.with(|c| c.get()) {
            self.suggestions_available.set(configured);
            if configured {
                self.fetch_missing_clues();
            }
            return;
        }
        let base = self.clone();
        spawn_local(async move {
            let req = SuggestWordsRequest {
                topic: String::new(),
                age: Default::default(),
                language: Default::default(),
                count: 1,
                exclude: Vec::new(),
            };
            let (_, status) =
                word_puzzles::SuggestWords::api_with_auth_status(SuggestWordsPath(), Some(req))
                    .await;
            // 404: the API doesn't have the routes yet (it deploys separately). Treat it as
            // off, but ask again on the next editor init rather than remembering it.
            let configured = status != 501 && status != 404;
            if status != 404 {
                CONFIGURED.with(|c| c.set(Some(configured)));
            }
            base.suggestions_available.set(configured);
            if configured {
                base.fetch_missing_clues();
            }
        });
    }

    fn topic_ok(topic: &Topic) -> bool {
        topic.text.trim().chars().count() >= MIN_TOPIC_CHARS
    }

    /// The topic box lost focus or Enter was pressed.
    pub fn topic_commit(self: &Rc<Self>, text: String) {
        let text: String = text.trim().chars().take(MAX_TOPIC_CHARS).collect();
        let mut topic = self.topic.get_cloned();
        if topic.text == text {
            // the same topic: suggest only if the list is still empty
            if self.words.lock_ref().is_empty() && Self::topic_ok(&topic) {
                self.suggest_words(Placement::ReplaceAll);
            }
            return;
        }
        topic.text = text;
        self.change_topic(topic);
    }

    pub fn set_age(self: &Rc<Self>, id: &str) {
        if let Some(age) = shared::domain::module::body::word_puzzles::AgeBand::from_str_id(id) {
            let mut topic = self.topic.get_cloned();
            if topic.age != age {
                topic.age = age;
                self.change_topic(topic);
            }
        }
    }

    pub fn set_language(self: &Rc<Self>, code: &str) {
        if let Some(language) =
            shared::domain::module::body::word_puzzles::WordLanguage::from_code(code)
        {
            let mut topic = self.topic.get_cloned();
            if topic.language != language {
                topic.language = language;
                self.change_topic(topic);
            }
        }
    }

    /// A new topic, age or language: suggest for an empty list, or ask before replacing.
    fn change_topic(self: &Rc<Self>, topic: Topic) {
        let can_suggest = Self::topic_ok(&topic) && self.suggestions_available.get();
        if self.words.lock_ref().is_empty() || !can_suggest {
            let language_changed = topic.language != self.language();
            self.set_topic(topic);
            if language_changed {
                // the rows are checked against the new alphabet
                self.regenerate(false, false);
                self.save();
            }
            if can_suggest && self.words.lock_ref().is_empty() {
                self.suggest_words(Placement::ReplaceAll);
            }
        } else {
            self.pending.set(Some(topic));
        }
    }

    /// The Replace prompt's answer.
    pub fn resolve_pending(self: &Rc<Self>, replace: bool) {
        let Some(topic) = self.pending.replace(None) else {
            return;
        };
        let language_changed = topic.language != self.language();
        self.set_topic(topic);
        if replace {
            self.suggest_words(Placement::ReplaceAll);
        } else if language_changed {
            self.regenerate(false, false);
            self.save();
        }
    }

    /// New list: new suggestions in place of the suggested rows.
    pub fn new_list(self: &Rc<Self>) {
        self.suggest_words(Placement::ReplaceSuggested);
    }

    /// Add 4 more / Suggest more words.
    pub fn add_more(self: &Rc<Self>) {
        self.suggest_words(Placement::Append);
    }

    fn suggest_words(self: &Rc<Self>, placement: Placement) {
        if !self.suggestions_available.get()
            || matches!(self.suggest.get_cloned(), SuggestState::Loading(_))
        {
            return;
        }
        let topic = self.topic.get_cloned();
        if !Self::topic_ok(&topic) {
            return;
        }
        let words = self.words.get_cloned();
        let teacher_rows = words.iter().filter(|w| w.origin == Origin::Teacher).count();
        let target = self.count.get() as usize;
        let count = match placement {
            Placement::ReplaceAll => target,
            Placement::ReplaceSuggested => target
                .saturating_sub(teacher_rows)
                .max(1)
                .min(MAX_WORDS - teacher_rows.min(MAX_WORDS)),
            Placement::Append => ADD_MORE.min(MAX_WORDS.saturating_sub(words.len())),
        };
        if count == 0 {
            return;
        }
        let exclude: Vec<String> = match placement {
            Placement::ReplaceAll => Vec::new(),
            Placement::ReplaceSuggested => words
                .iter()
                .filter(|w| w.origin == Origin::Teacher)
                .map(|w| w.text.clone())
                .collect(),
            Placement::Append => words.iter().map(|w| w.text.clone()).collect(),
        }
        .into_iter()
        .filter(|w| !w.trim().is_empty() && w.chars().count() <= 40)
        .take(MAX_EXCLUDE)
        .collect();

        self.suggest.set(SuggestState::Loading(topic.text.clone()));
        self.note_closed.set(false);
        let req = SuggestWordsRequest {
            topic: topic.text.clone(),
            age: topic.age,
            language: topic.language,
            count: count as u8,
            exclude,
        };
        let base = self.clone();
        let rows_before = words.len();
        spawn_local(async move {
            let (result, status) =
                word_puzzles::SuggestWords::api_with_auth_status(SuggestWordsPath(), Some(req))
                    .await;
            match result {
                Ok(res) => {
                    // the teacher moved on while waiting: a new topic, or rows typed meanwhile
                    let stale = base.topic.lock_ref().text != topic.text
                        || (placement != Placement::Append
                            && base.words.lock_ref().len() != rows_before);
                    if stale {
                        base.suggest.set(SuggestState::Idle);
                    } else {
                        base.apply_words(res.words, placement, &topic);
                    }
                }
                Err(_) => base.suggest_failed(failure(status)),
            }
        });
    }

    fn apply_words(&self, suggested: Vec<String>, placement: Placement, topic: &Topic) {
        let new_rows: Vec<WordItem> = suggested
            .into_iter()
            .map(|text| WordItem::new(Uuid::new_v4(), text, Origin::Suggested))
            .collect();
        let added = new_rows.len();
        {
            let mut words = self.words.lock_mut();
            match placement {
                Placement::ReplaceAll => *words = new_rows,
                Placement::ReplaceSuggested => {
                    words.retain(|w| w.origin == Origin::Teacher);
                    words.extend(new_rows);
                }
                Placement::Append => words.extend(new_rows),
            }
            words.truncate(MAX_WORDS);
        }
        self.selected.set(None);
        self.panel.set(None);
        self.suggest.set(SuggestState::Suggested {
            count: added,
            topic: topic.text.clone(),
            age: topic.age.range_label(),
        });
        self.regenerate(false, false);
        self.save();
    }

    fn suggest_failed(&self, failure: Failure) {
        match failure {
            Failure::NotConfigured => {
                self.suggestions_available.set(false);
                self.suggest.set(SuggestState::Idle);
            }
            Failure::RateLimited => self.suggest.set(SuggestState::RateLimited),
            Failure::Failed => self.suggest.set(SuggestState::Error),
        }
    }

    // ---- clues ----

    /// Placed crossword words with no clue text get suggested clues, in one call.
    pub fn fetch_missing_clues(&self) {
        if self.assess_review
            || self.mode.get() != Mode::Crossword
            || !self.suggestions_available.get()
        {
            return;
        }
        let placed: Vec<Uuid> = self
            .crossword
            .lock_ref()
            .as_ref()
            .map(|l| l.entries.iter().map(|e| e.word_id).collect())
            .unwrap_or_default();
        let wanted: Vec<(Uuid, String)> = self
            .words
            .lock_ref()
            .iter()
            .filter(|w| placed.contains(&w.id) && w.clue.text.trim().is_empty())
            .map(|w| (w.id, w.text.clone()))
            .filter(|key| !self.clue_requested.borrow().contains(key))
            .collect();
        if wanted.is_empty() {
            return;
        }
        self.clue_requested
            .borrow_mut()
            .extend(wanted.iter().cloned());
        self.request_clues(wanted.into_iter().map(|(id, _)| id).collect(), false);
    }

    /// ↻ on one clue
    pub fn refresh_clue(&self, index: usize) {
        if let Some(id) = self.words.lock_ref().get(index).map(|w| w.id) {
            self.request_clues(vec![id], true);
        }
    }

    /// "Suggest new clues for all": only the clues still marked Suggested
    pub fn suggest_all_clues(&self) {
        let placed: Vec<Uuid> = self
            .crossword
            .lock_ref()
            .as_ref()
            .map(|l| l.entries.iter().map(|e| e.word_id).collect())
            .unwrap_or_default();
        let ids: Vec<Uuid> = self
            .words
            .lock_ref()
            .iter()
            .filter(|w| placed.contains(&w.id) && w.clue.origin == Origin::Suggested)
            .map(|w| w.id)
            .collect();
        if !ids.is_empty() {
            self.request_clues(ids, true);
        }
    }

    /// Ask for clues for these words; `replace` overwrites (still Suggested) clue text.
    fn request_clues(&self, ids: Vec<Uuid>, replace: bool) {
        let topic = self.topic.get_cloned();
        let words: Vec<(Uuid, String)> = self
            .words
            .lock_ref()
            .iter()
            .filter(|w| ids.contains(&w.id))
            .map(|w| (w.id, w.text.clone()))
            .collect();
        if words.is_empty() || !self.suggestions_available.get() {
            return;
        }
        {
            let mut loading = self.clue_loading.lock_mut();
            loading.extend(words.iter().map(|(id, _)| *id));
        }
        self.clue_error.set(None);
        let req = SuggestCluesRequest {
            topic: if topic.text.trim().chars().count() >= MIN_TOPIC_CHARS {
                topic.text.clone()
            } else {
                // a word list with no topic still gets clues
                words
                    .iter()
                    .map(|(_, w)| w.as_str())
                    .collect::<Vec<_>>()
                    .join(", ")
                    .chars()
                    .take(MAX_TOPIC_CHARS)
                    .collect()
            },
            age: topic.age,
            language: topic.language,
            words: words.iter().map(|(_, w)| w.clone()).collect(),
        };
        let language = topic.language;
        let history = self.history.clone();
        let words_state = self.words.clone();
        let loading = self.clue_loading.clone();
        let error = self.clue_error.clone();
        let available = self.suggestions_available.clone();
        spawn_local(clone!(words => async move {
            let (result, status) =
                word_puzzles::SuggestClues::api_with_auth_status(SuggestCluesPath(), Some(req))
                    .await;
            {
                let mut l = loading.lock_mut();
                for (id, _) in &words {
                    l.remove(id);
                }
            }
            match result {
                Ok(res) => {
                    let mut changed = false;
                    {
                        let mut all = words_state.lock_mut();
                        for clue in res.clues {
                            let form = grid_form(&clue.word, language);
                            let Some((id, _)) = words.iter().find(|(_, w)| grid_form(w, language) == form) else {
                                continue;
                            };
                            if let Some(word) = all.iter_mut().find(|w| w.id == *id) {
                                let open = word.clue.text.trim().is_empty();
                                let replaceable = replace && word.clue.origin == Origin::Suggested;
                                // a ↻ on an edited clue replaces it too
                                let single = replace && words.len() == 1;
                                if open || replaceable || single {
                                    word.clue.text = clue.clue;
                                    word.clue.origin = Origin::Suggested;
                                    changed = true;
                                }
                            }
                        }
                    }
                    if changed {
                        let words = words_state.get_cloned();
                        history.push_modify(move |raw| {
                            if let Some(content) = &mut raw.content {
                                content.words = words;
                            }
                        });
                    }
                }
                Err(_) => match failure(status) {
                    Failure::NotConfigured => available.set(false),
                    Failure::RateLimited => error.set(Some(STR_RATE_LIMITED)),
                    Failure::Failed => error.set(Some(STR_SUGGEST_FAILED)),
                },
            }
        }));
    }
}
