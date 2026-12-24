//! What the chat does: turns, the fixed line of each step, sources, brief edits, build.

use std::rc::Rc;

use chrono::Datelike;
use dominator::clone;
use shared::{
    api::endpoints::{ai_creator, jig, meta},
    domain::{
        ai_creator::{
            BuildPath, BuildRequest, ChatMessage, ChatPath, ChatRequest, ChatResponse, ChatRole,
            ChatStep, SourceFilePath, SourceFileQuery, SourceLinkPath, SourceLinkRequest,
            SourceResponse, SuggestionsPath, MAX_BRIEF_PDF_BYTES, MAX_SOURCES, MAX_SOURCE_BYTES,
        },
        jig::{
            assess_review::{
                themes::theme_info, AssessReviewBrief, Difficulty, SourceKind, SourceSummary,
                JIG_TYPE_ASSESS_REVIEW,
            },
            JigCreatePath, JigCreateRequest, JigId,
        },
        meta::{AgeRangeId, GetMetadataPath},
        module::ModuleKind,
    },
};
use utils::{
    fetch::api_upload_file_with_auth_abortable,
    paywall,
    prelude::ApiEndpointExt,
    routes::{AssetEditRoute, AssetRoute, JigEditRoute, Route},
    unwrap::UnwrapJiExt,
};
use uuid::Uuid;
use wasm_bindgen::JsCast;
use wasm_bindgen_futures::spawn_local;
use web_sys::File;

use super::{
    activity_label, default_activities, mock, AiCreator, Entry, EntryKind, Source, SourceProblem,
    SourceStatus, Widget,
};

const STR_UNAVAILABLE: &str = "The AI Creator isn't available right now. Please try again later.";
const STR_JIG_LIMIT: &str =
    "Wanting to create more than 3 JIGs? Upgrade to Pro to create unlimited JIGs.";
const STR_IN_USE: &str = "This JIG was changed in another tab. Reload the page to see it.";
const STR_RATE_LIMITED: &str =
    "That's a lot of requests in a short time. Please try again in a little while.";
const STR_TOO_LARGE: &str =
    "That file is over 5 MB. Try a smaller copy, or paste a link to the page instead.";
const STR_UNREADABLE: &str = "I couldn't read this file. It may be a scanned picture or password-protected. Try another copy, or tell me the topic and I'll write the questions myself.";
const STR_UNREADABLE_LINK: &str = "I couldn't read that page. Try another link, or tell me the topic and I'll write the questions myself.";
const STR_UNSUPPORTED: &str =
    "I can read PDF and text files, or a link to a web page. Could you send it in one of those?";
const STR_TOO_MANY_SOURCES: &str = "That's the most material I can read for one JIG (5 sources).";

/// Brief fields, as tag keys
pub const F_TYPE: &str = "jig_type";
pub const F_TOPIC: &str = "topic";
pub const F_AGE: &str = "age_group";
pub const F_SOURCES: &str = "sources";
pub const F_COUNT: &str = "number_of_questions";
pub const F_ACTIVITIES: &str = "activities";
pub const F_DIFFICULTY: &str = "difficulty";
pub const F_LANGUAGE: &str = "language";

/// Today's date line, for example "FRIDAY 27 NOVEMBER"
pub fn today_label() -> String {
    let date = chrono::Local::now().date_naive();
    format!(
        "{} {} {}",
        date.format("%A").to_string().to_uppercase(),
        date.day(),
        date.format("%B").to_string().to_uppercase()
    )
}

fn plural(n: usize, one: &str, many: &str) -> String {
    if n == 1 {
        format!("{n} {one}")
    } else {
        format!("{n} {many}")
    }
}

impl AiCreator {
    /// Load metadata and suggestions, and greet
    pub fn init(self: &Rc<Self>) {
        let state = self;
        if state.greeted.replace(true) {
            return;
        }
        state.push(EntryKind::Divider(today_label()));
        let greeting = if state.given_name.is_empty() {
            "Hi! What kind of JIG do you want to create?".to_owned()
        } else {
            format!(
                "Hi {}! What kind of JIG do you want to create?",
                state.given_name
            )
        };
        state.push_ai(greeting, Some(Widget::TypeCards));
        state.load_lists();
    }

    /// Start over from a build that was given up: back to the plan with the same brief
    pub fn restart_with(self: &Rc<Self>, brief: Option<AssessReviewBrief>) {
        let state = self;
        let Some(brief) = brief else { return };
        state.greeted.set(true);
        state.push(EntryKind::Divider(today_label()));
        for field in [F_TYPE, F_TOPIC, F_AGE, F_COUNT, F_ACTIVITIES] {
            state.set_tag(field, "chosen");
        }
        state.tiles.set(brief.activities.clone());
        state.brief.set(brief);
        state.load_lists();
        state.send("", false, false);
    }

    fn load_lists(self: &Rc<Self>) {
        let state = self;
        spawn_local(clone!(state => async move {
            if state.debug {
                state.age_ranges.set(mock::age_ranges());
                state.suggestions.set(Some(mock::suggestions()));
                return;
            }
            if let Ok(meta) = meta::Get::api_with_auth(GetMetadataPath(), None).await {
                state.age_ranges.set(
                    meta.age_ranges
                        .into_iter()
                        .map(|range| (range.id, range.display_name))
                        .collect(),
                );
            }
            let (res, _status) =
                ai_creator::Suggestions::api_with_auth_status(SuggestionsPath(), None).await;
            if let Ok(suggestions) = res {
                state.suggestions.set(Some(suggestions));
            }
        }));
    }

    fn push(&self, kind: EntryKind) -> usize {
        let id = self.next_id.get();
        self.next_id.set(id + 1);
        self.entries
            .lock_mut()
            .push_cloned(Rc::new(Entry { id, kind }));
        id
    }

    /// An AI message; its widget becomes the live one
    pub fn push_ai(&self, text: impl Into<String>, widget: Option<Widget>) {
        let text = text.into();
        if !text.is_empty() {
            self.history.borrow_mut().push(ChatMessage {
                role: ChatRole::Assistant,
                text: text.clone(),
            });
        }
        let id = self.push(EntryKind::Ai { text, widget });
        self.active.set(id);
    }

    /// A teacher message
    pub fn push_user(&self, text: impl Into<String>, file: Option<(String, Option<String>)>) {
        let text = text.into();
        if !text.is_empty() {
            self.history.borrow_mut().push(ChatMessage {
                role: ChatRole::User,
                text: text.clone(),
            });
        }
        self.push(EntryKind::User { text, file });
    }

    fn set_tag(&self, field: &'static str, tag: &'static str) {
        self.tags.lock_mut().insert(field, tag);
    }

    /// Change the brief locally (chips, cards, widgets, brief edits)
    pub fn update_brief(
        &self,
        field: &'static str,
        tag: &'static str,
        f: impl FnOnce(&mut AssessReviewBrief),
    ) {
        let mut brief = self.brief.lock_mut();
        let topic_before = brief.topic.clone();
        f(&mut brief);
        if brief.topic != topic_before {
            brief.theme = None;
        }
        drop(brief);
        self.set_tag(field, tag);
    }

    /// Send a turn. `show` puts `text` in a teacher bubble first.
    pub fn send(self: &Rc<Self>, text: &str, typed: bool, show: bool) {
        let state = self;
        if state.pending.get() {
            return;
        }
        if show && !text.is_empty() {
            state.push_user(text, None);
        }
        *state.last_turn.borrow_mut() = Some((text.to_owned(), typed));
        let req = ChatRequest {
            brief: state.brief.get_cloned(),
            messages: state.history.borrow().clone(),
            user_text: text.to_owned(),
            typed,
        };
        let before = req.brief.clone();
        let step_before = state.step.get();
        state.pending.set(true);
        spawn_local(clone!(state => async move {
            let res = if state.debug {
                Ok(mock::chat(&req))
            } else if let Err(err) = state.create_jig().await {
                Err(err)
            } else {
                let (res, status) = ai_creator::Chat::api_with_auth_status(ChatPath(), Some(req)).await;
                match (res, status) {
                    (Ok(res), _) => Ok(res),
                    (Err(_), 401 | 403) => {
                        utils::fetch::side_effect_status_code(status).await;
                        Err(None)
                    }
                    (Err(_), 429) => Err(Some(STR_RATE_LIMITED)),
                    (Err(_), _) => Err(Some(STR_UNAVAILABLE)),
                }
            };
            state.pending.set(false);
            match res {
                Ok(res) => state.apply(res, &before, step_before, typed, show),
                Err(Some(message)) => state.push_ai(message, Some(Widget::Retry)),
                Err(None) => {}
            }
        }));
    }

    /// The first answer creates the JIG, and the chat goes on in its editor. The error is what
    /// to say, if anything.
    async fn create_jig(self: &Rc<Self>) -> Result<(), Option<&'static str>> {
        if self.jig_id.get().is_some() {
            return Ok(());
        }
        let (res, status) =
            jig::Create::api_with_auth_status(JigCreatePath(), Some(JigCreateRequest::default()))
                .await;
        match (res, status) {
            (Ok(res), _) => {
                self.jig_id.set(Some(res.id));
                self.keep();
                utils::init::user::refresh().await;
                // in place of the page without a JIG: "Back" would only make another one
                Route::Asset(AssetRoute::Edit(AssetEditRoute::Jig(
                    res.id,
                    JigEditRoute::AiCreator,
                )))
                .replace_with();
                Ok(())
            }
            (Err(_), 402) => {
                paywall::dialog_limit(STR_JIG_LIMIT);
                Err(Some(STR_JIG_LIMIT))
            }
            (Err(_), 401 | 403) => {
                utils::fetch::side_effect_status_code(status).await;
                Err(None)
            }
            (Err(_), _) => Err(Some(STR_UNAVAILABLE)),
        }
    }

    /// Retry the last turn
    pub fn retry(self: &Rc<Self>) {
        if let Some((text, typed)) = self.last_turn.borrow().clone() {
            self.send(&text, typed, false);
        }
    }

    fn apply(
        self: &Rc<Self>,
        res: ChatResponse,
        before: &AssessReviewBrief,
        step_before: ChatStep,
        typed: bool,
        shown: bool,
    ) {
        // values the AI read from typed text are "from chat"
        if typed {
            let after = &res.brief;
            if after.topic != before.topic {
                self.set_tag(super::actions::F_TOPIC, "from chat");
            }
            if after.age_ranges != before.age_ranges {
                self.set_tag(F_AGE, "from chat");
            }
            if after.question_count != before.question_count {
                self.set_tag(F_COUNT, "from chat");
            }
            if after.activities != before.activities {
                self.set_tag(F_ACTIVITIES, "from chat");
            }
            if after.difficulty != before.difficulty {
                self.set_tag(F_DIFFICULTY, "from chat");
            }
            if after.language != before.language {
                self.set_tag(F_LANGUAGE, "from chat");
            }
        }
        self.brief.set(res.brief.clone());
        // a source read while the turn was out isn't lost
        self.sources_changed();
        self.missing.set(res.missing.clone());
        self.theme_preview.set(res.theme_preview);
        self.step.set(res.step);
        if res.step == ChatStep::Activities && self.tiles.lock_ref().is_empty() {
            self.tiles.set(default_activities());
        }
        // Start has two lines: the topic, then the age group
        let changed = res.step != step_before
            || (res.step == ChatStep::Start && res.brief.topic.is_some() != before.topic.is_some());
        if !(typed || shown || changed || res.assistant_text.is_some()) {
            return;
        }
        let lines = self.step_lines(&res);
        let count = lines.len();
        for (i, (text, widget)) in lines.into_iter().enumerate() {
            // the AI's own words replace the step's first line
            let text = match (&res.assistant_text, i) {
                (Some(own), 0) => own.clone(),
                _ => text,
            };
            self.push_ai(text, widget);
            let _ = count;
        }
        if !res.chips.is_empty() && res.assistant_text.is_some() {
            self.push_ai("", Some(Widget::ModelChips(res.chips.clone())));
        }
    }

    /// The step's line(s) and widgets (§7.4)
    fn step_lines(&self, res: &ChatResponse) -> Vec<(String, Option<Widget>)> {
        let brief = &res.brief;
        match res.step {
            ChatStep::Type => vec![(
                "What kind of JIG do you want to create?".to_owned(),
                Some(Widget::TypeCards),
            )],
            ChatStep::Start if brief.topic.is_none() => {
                let suggestions = self.suggestions.get_cloned().unwrap_or_default();
                match (&suggestions.holiday, &suggestions.parsha) {
                    (Some(holiday), _) => {
                        let when = if holiday.days_until == 7 {
                            "in a week".to_owned()
                        } else if holiday.days_until == 0 {
                            "today".to_owned()
                        } else {
                            format!("in {}", plural(holiday.days_until as usize, "day", "days"))
                        };
                        vec![(
                            format!(
                                "Great choice. **{} starts {when}** — want to make one for it? Or on this week's parsha? I'll turn it into one JIG with several activities.",
                                holiday.name
                            ),
                            Some(Widget::Suggestions),
                        )]
                    }
                    (None, Some(_)) => vec![(
                        "Great choice. Want to make one on this week's parsha, or something else?".to_owned(),
                        Some(Widget::Suggestions),
                    )],
                    (None, None) => vec![("Sure. What should the JIG be about?".to_owned(), None)],
                }
            }
            ChatStep::Start => vec![(
                "Which age group is it for?".to_owned(),
                Some(Widget::AgeChips),
            )],
            ChatStep::Sources => vec![(
                "Great. Did you teach a lesson on it? Add it and I'll write the questions from it. No material? I'll write everything myself.".to_owned(),
                Some(Widget::Upload),
            )],
            ChatStep::Count => {
                let text = if brief.source_ids.is_empty() {
                    "How many questions should the bank have?".to_owned()
                } else {
                    let pages: u32 = brief.sources.iter().filter_map(|s| s.pages).sum();
                    let lesson = if pages > 0 {
                        format!("your {pages}-page lesson")
                    } else {
                        "your lesson".to_owned()
                    };
                    format!("Got it — I read {lesson}. I'll only ask about what's in it, so the review matches what your class learned. How many questions should the bank have?")
                };
                vec![(text, Some(Widget::CountChips))]
            }
            ChatStep::Activities => vec![(
                format!(
                    "{} it is. Which activities should the questions go into? Every question has one answer, so it can work in any of these. I've picked {} to start — tap to change.",
                    brief.question_count.unwrap_or_default(),
                    match default_activities().len() {
                        4 => "four".to_owned(),
                        3 => "three".to_owned(),
                        n => n.to_string(),
                    }
                ),
                Some(Widget::Activities),
            )],
            ChatStep::Ready => {
                let plan = if brief.activities.contains(&ModuleKind::WordPuzzles) {
                    "Here's the plan. Word puzzle answers must be one word, so I'll keep those answers short."
                } else {
                    "Here's the plan."
                };
                vec![
                    (plan.to_owned(), Some(Widget::Plan)),
                    ("Ready to build?".to_owned(), Some(Widget::ReadyChips)),
                ]
            }
            ChatStep::ShortLesson => {
                let n = res.recommended_count.unwrap_or(5);
                vec![(
                    format!(
                        "Your lesson covers enough for about **{n}** good questions. If I write {}, some will repeat or go beyond what you taught. How many should I make?",
                        brief.question_count.unwrap_or_default()
                    ),
                    Some(Widget::ShortLesson { n }),
                )]
            }
        }
    }

    // ---- AR0 / AR1 ----

    /// AR0: Assess & Review
    pub fn pick_type(self: &Rc<Self>) {
        self.update_brief(F_TYPE, "chosen", |brief| {
            brief.jig_type = Some(JIG_TYPE_ASSESS_REVIEW.to_owned());
        });
        self.send("Assess & Review", false, true);
    }

    /// AR1: a suggested topic
    pub fn pick_topic(self: &Rc<Self>, topic: &str, label: &str) {
        let topic = topic.to_owned();
        self.update_brief(F_TOPIC, "suggested", move |brief| brief.topic = Some(topic));
        self.send(label, false, true);
    }

    /// AR1: "Something else"
    pub fn something_else(&self) {
        self.push_user("Something else", None);
        self.push_ai("Sure. What should the JIG be about?", None);
    }

    /// AR1: an age range chip
    pub fn pick_age(self: &Rc<Self>, id: AgeRangeId, label: &str) {
        self.update_brief(F_AGE, "chosen", move |brief| brief.age_ranges = vec![id]);
        self.send(label, false, true);
    }

    // ---- AR2 sources ----

    fn pdf_total(&self) -> usize {
        self.sources
            .lock_ref()
            .iter()
            .filter(|s| s.status.get() != SourceStatus::Error)
            .map(|s| s.pdf_bytes)
            .sum()
    }

    fn source_problem(&self, problem: SourceProblem, file: Option<(&str, &str)>) {
        if let Some((name, reason)) = file {
            self.push_user("", Some((name.to_owned(), Some(reason.to_owned()))));
        }
        let text = match problem {
            SourceProblem::TooLarge => STR_TOO_LARGE,
            SourceProblem::Unreadable => STR_UNREADABLE,
            SourceProblem::UnreadableLink => STR_UNREADABLE_LINK,
            SourceProblem::Unsupported => STR_UNSUPPORTED,
        };
        self.push_ai(text, Some(Widget::SourceProblem(problem)));
    }

    /// A service problem (rate limit, AI unavailable) while adding a source
    fn service_problem(&self, status: u16) {
        let text = if status == 429 {
            STR_RATE_LIMITED
        } else {
            STR_UNAVAILABLE
        };
        self.push_ai(text, Some(Widget::Upload));
    }

    fn sources_changed(&self) {
        let read: Vec<Rc<Source>> = self
            .sources
            .lock_ref()
            .iter()
            .filter(|s| s.status.get() == SourceStatus::Read)
            .cloned()
            .collect();
        let mut brief = self.brief.lock_mut();
        let ids: Vec<Uuid> = read.iter().filter_map(|s| s.id.get()).collect();
        if ids != brief.source_ids {
            // a new set of sources needs a new estimate
            brief.source_capacity = None;
        }
        brief.source_ids = ids;
        brief.sources = read
            .iter()
            .map(|s| SourceSummary {
                name: s.name.clone(),
                kind: s.kind,
                pages: s.pages.get(),
            })
            .collect();
        drop(brief);
        if !read.is_empty() {
            self.set_tag(F_SOURCES, "uploaded");
        }
    }

    fn can_add_source(&self) -> bool {
        let count = self
            .sources
            .lock_ref()
            .iter()
            .filter(|s| s.status.get() != SourceStatus::Error)
            .count();
        if count >= MAX_SOURCES {
            self.push_ai(STR_TOO_MANY_SOURCES, Some(Widget::Upload));
            return false;
        }
        true
    }

    /// Open the file picker
    pub fn pick_document(self: &Rc<Self>) {
        let state = self;
        let document = web_sys::window().unwrap_ji().document().unwrap_ji();
        let input: web_sys::HtmlInputElement = document
            .create_element("input")
            .unwrap_ji()
            .unchecked_into();
        input.set_type("file");
        input.set_accept(".pdf,.txt,application/pdf,text/plain");
        let closure = wasm_bindgen::closure::Closure::once(clone!(state, input => move || {
            if let Some(file) = input.files().and_then(|files| files.get(0)) {
                state.add_file(file);
            }
        }));
        input.set_onchange(Some(closure.as_ref().unchecked_ref()));
        closure.forget();
        input.click();
    }

    /// Upload a file (picked or dropped)
    pub fn add_file(self: &Rc<Self>, file: File) {
        let state = self;
        let name = file.name();
        let size = file.size() as usize;
        let is_pdf = name.to_lowercase().ends_with(".pdf") || file.type_() == "application/pdf";
        if size > MAX_SOURCE_BYTES || (is_pdf && state.pdf_total() + size > MAX_BRIEF_PDF_BYTES) {
            state.source_problem(SourceProblem::TooLarge, Some((&name, "Over 5 MB")));
            return;
        }
        if !state.can_add_source() {
            return;
        }
        state.push_user("", Some((name.clone(), None)));
        let source = Rc::new(Source {
            name: name.clone(),
            meta: Mutable::new(if is_pdf { "PDF".into() } else { "Text".into() }),
            status: Mutable::new(SourceStatus::Uploading),
            error: Mutable::new(String::new()),
            id: Default::default(),
            pages: Default::default(),
            pdf_bytes: if is_pdf { size } else { 0 },
            kind: if is_pdf {
                SourceKind::Pdf
            } else {
                SourceKind::Text
            },
        });
        state.sources.lock_mut().push_cloned(source.clone());
        spawn_local(clone!(state => async move {
            source.status.set(SourceStatus::Reading);
            let result: Result<SourceResponse, u16> = if state.debug {
                Ok(mock::source(&name, is_pdf))
            } else {
                let query = SourceFileQuery {
                    name: name.clone(),
                    kind: if is_pdf { "pdf".into() } else { "text".into() },
                };
                let path = <SourceFilePath as shared::api::PathParts>::PATH;
                match api_upload_file_with_auth_abortable::<SourceResponse, _>(
                    path,
                    shared::api::Method::Post,
                    &file,
                    Some(query),
                    None,
                )
                .await
                {
                    Ok((Ok(res), _)) => Ok(res),
                    Ok((Err(_), status)) => Err(status),
                    Err(_) => Err(0),
                }
            };
            match result {
                Ok(res) => {
                    source.id.set(Some(res.source_id));
                    source.pages.set(res.pages);
                    if let Some(pages) = res.pages {
                        source.meta.set(plural(pages as usize, "page", "pages"));
                    }
                    source.status.set(SourceStatus::Read);
                    state.sources_changed();
                }
                Err(status) => {
                    source.status.set(SourceStatus::Error);
                    let (problem, reason) = match status {
                        413 => (SourceProblem::TooLarge, "Over 5 MB"),
                        415 => (SourceProblem::Unsupported, "Can't read"),
                        401 | 403 => {
                            utils::fetch::side_effect_status_code(status).await;
                            return;
                        }
                        429 | 501 | 502 | 0 => {
                            source.error.set("Not read".to_owned());
                            state.service_problem(status);
                            return;
                        }
                        _ => (SourceProblem::Unreadable, "Can't read"),
                    };
                    source.error.set(reason.to_owned());
                    state.source_problem(problem, None);
                }
            }
        }));
    }

    /// Read a web page
    pub fn add_link(self: &Rc<Self>, url: String) {
        let state = self;
        if !state.can_add_source() {
            return;
        }
        let host = url::Url::parse(&url)
            .ok()
            .and_then(|u| {
                u.host_str()
                    .map(|h| h.trim_start_matches("www.").to_owned())
            })
            .unwrap_or_else(|| url.clone());
        state.push_user(url.clone(), None);
        let source = Rc::new(Source {
            name: host.clone(),
            meta: Mutable::new(host),
            status: Mutable::new(SourceStatus::Reading),
            error: Mutable::new(String::new()),
            id: Default::default(),
            pages: Default::default(),
            pdf_bytes: 0,
            kind: SourceKind::Link,
        });
        state.sources.lock_mut().push_cloned(source.clone());
        spawn_local(clone!(state => async move {
            let result = if state.debug {
                Ok(mock::source(&url, false))
            } else {
                let (res, status) = ai_creator::SourceLink::api_with_auth_status(
                    SourceLinkPath(),
                    Some(SourceLinkRequest { url }),
                ).await;
                res.map_err(|_| status)
            };
            match result {
                Ok(res) => {
                    source.id.set(Some(res.source_id));
                    source.status.set(SourceStatus::Read);
                    state.sources_changed();
                }
                Err(status) => {
                    if matches!(status, 401 | 403) {
                        utils::fetch::side_effect_status_code(status).await;
                        return;
                    }
                    source.status.set(SourceStatus::Error);
                    if matches!(status, 429 | 501 | 502 | 0) {
                        source.error.set("Not read".to_owned());
                        state.service_problem(status);
                        return;
                    }
                    source.error.set("Can't read".to_owned());
                    state.source_problem(SourceProblem::UnreadableLink, None);
                }
            }
        }));
    }

    /// AR2 footer: done with sources (`label` is the teacher's bubble)
    pub fn sources_done(self: &Rc<Self>, label: &str, use_sources: bool) {
        if !use_sources {
            // "write it all for me": the sources added so far aren't used
            self.sources.lock_mut().clear();
            self.sources_changed();
        }
        self.update_brief(
            F_SOURCES,
            if use_sources { "uploaded" } else { "default" },
            |brief| {
                brief.sources_done = true;
            },
        );
        self.send(label, false, true);
    }

    // ---- AR3 / AR4 / AR5 ----

    /// AR3, ARX1 and AR5: set the number of questions
    pub fn set_count(self: &Rc<Self>, count: u8) {
        self.update_brief(F_COUNT, "chosen", move |brief| {
            brief.question_count = Some(count)
        });
        self.send(&count.to_string(), false, true);
    }

    /// AR4: tick or untick a tile
    pub fn toggle_tile(&self, kind: ModuleKind) {
        let mut tiles = self.tiles.lock_mut();
        if let Some(pos) = tiles.iter().position(|k| *k == kind) {
            tiles.remove(pos);
        } else {
            tiles.push(kind);
        }
    }

    /// AR4: "Use these {k}"
    pub fn use_activities(self: &Rc<Self>) {
        let tiles = self.tiles.get_cloned();
        if tiles.is_empty() {
            return;
        }
        let label = format!(
            "Use these {}: {}",
            tiles.len(),
            tiles
                .iter()
                .map(|k| activity_label(*k))
                .collect::<Vec<_>>()
                .join(", ")
        );
        self.update_brief(F_ACTIVITIES, "chosen", move |brief| {
            brief.activities = tiles
        });
        self.send(&label, false, true);
    }

    /// AR5: "Change the split"
    pub fn change_split(self: &Rc<Self>) {
        let current = self.brief.lock_ref().activities.clone();
        self.tiles.set(current);
        self.update_brief(F_ACTIVITIES, "chosen", |brief| brief.activities.clear());
        self.send("Change the split", false, true);
    }

    /// ARX1: allow general knowledge
    pub fn allow_general_knowledge(self: &Rc<Self>) {
        self.update_brief(F_SOURCES, "uploaded", |brief| {
            brief.allow_general_knowledge = true
        });
        self.send("Let AI add more from general knowledge", false, true);
    }

    /// ARX1: add another file
    pub fn add_another_file(self: &Rc<Self>) {
        self.update_brief(F_SOURCES, "uploaded", |brief| brief.sources_done = false);
        self.send("Add another file", false, true);
    }

    /// A value from the brief panel's inline editor
    pub fn edit_brief(self: &Rc<Self>, field: &str, value: serde_json::Value) {
        let text = |v: &serde_json::Value| v.as_str().unwrap_or_default().trim().to_owned();
        match field {
            F_TOPIC => {
                let topic = text(&value);
                if topic.is_empty() {
                    return;
                }
                self.update_brief(F_TOPIC, "chosen", move |b| b.topic = Some(topic));
            }
            F_AGE => {
                let ids: Vec<AgeRangeId> = value
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(|v| v.as_str()?.parse().ok().map(AgeRangeId))
                    .collect();
                if ids.is_empty() {
                    return;
                }
                self.update_brief(F_AGE, "chosen", move |b| b.age_ranges = ids);
            }
            F_COUNT => {
                let Ok(count) = text(&value).parse::<u8>() else {
                    return;
                };
                self.update_brief(F_COUNT, "chosen", move |b| {
                    b.question_count = Some(count.clamp(5, 50));
                });
            }
            F_ACTIVITIES => {
                let kinds: Vec<ModuleKind> = value
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(|v| serde_json::from_value(v.clone()).ok())
                    .collect();
                if kinds.is_empty() {
                    return;
                }
                self.tiles.set(kinds.clone());
                self.update_brief(F_ACTIVITIES, "chosen", move |b| b.activities = kinds);
            }
            F_DIFFICULTY => {
                let difficulty: Option<Difficulty> =
                    serde_json::from_value(serde_json::Value::String(text(&value))).ok();
                self.update_brief(F_DIFFICULTY, "chosen", move |b| b.difficulty = difficulty);
            }
            F_LANGUAGE => {
                let language = text(&value);
                if !matches!(language.as_str(), "en" | "he") {
                    return;
                }
                self.update_brief(F_LANGUAGE, "chosen", move |b| b.language = language);
            }
            _ => return,
        }
        // the edit goes with a turn, so the chat moves on if it answered the step
        self.send("", false, false);
    }

    // ---- build ----

    /// Start the build: write the questions (the brief's button and AR5's chip)
    pub fn build(self: &Rc<Self>) {
        let state = self;
        if state.building.get() || !state.missing.lock_ref().is_empty() {
            return;
        }
        state.building.set(true);
        let brief = state.brief.get_cloned();
        spawn_local(clone!(state => async move {
            let summary = super::building::JobSummary::from_brief(&brief, &state.age_ranges.get_cloned());
            if state.debug {
                summary.save(mock::JOB_ID);
                state.building.set(false);
                state.started.set(Some((JigId::from_u128(0), mock::JOB_ID)));
                return;
            }
            let (res, status) =
                ai_creator::Build::api_with_auth_status(BuildPath(), Some(BuildRequest {
                    brief,
                    jig_id: state.jig_id.get(),
                    review: true,
                })).await;
            state.building.set(false);
            match (res, status) {
                (Ok(res), _) => {
                    summary.save(res.job_id);
                    utils::init::user::refresh().await;
                    state.started.set(Some((res.jig_id, res.job_id)));
                }
                (Err(_), 402) => paywall::dialog_limit(
                    STR_JIG_LIMIT,
                ),
                (Err(_), 409) => state.push_ai(STR_IN_USE, None),
                (Err(_), 413) => state.source_problem(SourceProblem::TooLarge, None),
                (Err(_), 429) => state.push_ai(STR_RATE_LIMITED, None),
                (Err(_), 400) => {
                    // a source expired (kept 7 days) or isn't this teacher's: add it again
                    state.sources.lock_mut().clear();
                    state.sources_changed();
                    state.update_brief(F_SOURCES, "uploaded", |brief| brief.sources_done = false);
                    state.push_ai(
                        "One of your files has expired. Please add it again.",
                        Some(Widget::Upload),
                    );
                }
                (Err(_), 401 | 403) => utils::fetch::side_effect_status_code(status).await,
                (Err(_), _) => state.push_ai(STR_UNAVAILABLE, None),
            }
        }));
    }

    /// The theme label shown on AR5
    pub fn theme_label(&self) -> Option<(&'static str, &'static str)> {
        self.theme_preview
            .get()
            .map(|theme| (theme_info(theme).str_id(), theme_info(theme).label_en))
    }
}

use futures_signals::signal::Mutable;
