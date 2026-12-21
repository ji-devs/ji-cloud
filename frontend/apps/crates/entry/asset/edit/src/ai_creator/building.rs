//! AR6: the build. Calls `advance` one at a time until the JIG is done, then asks for
//! thumbnails and opens the question bank (AR7). A reload reads the status first and goes on.
//! On a failure it shows ARX5: "Finish the rest" retries, "Start again" deletes the half-built
//! JIG and goes back to the chat.

use std::{cell::Cell, rc::Rc};

use components::page_header::{PageHeader, PageHeaderConfig, PageLinks};
use dominator::{clone, html, Dom};
use futures_signals::signal::{Mutable, SignalExt};
use gloo::timers::future::TimeoutFuture;
use serde::{Deserialize, Serialize};
use shared::{
    api::endpoints::{ai_creator, jig},
    domain::{
        ai_creator::{AdvancePath, AiCreatorJobId, BuildStatus, BuildStatusPath},
        asset::{AssetId, DraftOrLive},
        jig::{assess_review::AssessReviewBrief, JigDeletePath, JigGetDraftPath},
        meta::AgeRangeId,
    },
};
use utils::{
    prelude::ApiEndpointExt,
    routes::{AiCreatorRoute, AssetEditRoute, AssetRoute, JigEditRoute, Route},
    storage,
    unwrap::UnwrapJiExt,
};
use wasm_bindgen::JsValue;
use wasm_bindgen_futures::spawn_local;

use super::mock;

/// What AR6 shows about the brief, kept in session storage so a reload still has it
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct JobSummary {
    /// The topic
    pub topic: String,
    /// The age group's name
    pub age: String,
    /// Questions asked for
    pub count: u32,
    /// Written from the teacher's material
    pub from_lesson: bool,
    /// Activities chosen
    pub activities: u32,
    /// The brief, for "Start again"
    pub brief: Option<AssessReviewBrief>,
}

fn storage_key(job_id: AiCreatorJobId) -> String {
    format!("ai-creator-job-{job_id}")
}

impl JobSummary {
    /// From the brief
    pub fn from_brief(brief: &AssessReviewBrief, ages: &[(AgeRangeId, String)]) -> Self {
        Self {
            topic: brief.topic_text(),
            age: brief
                .age_ranges
                .iter()
                .filter_map(|id| ages.iter().find(|(a, _)| a == id).map(|(_, n)| n.clone()))
                .collect::<Vec<_>>()
                .join(", "),
            count: brief.question_count.unwrap_or_default() as u32,
            from_lesson: !brief.source_ids.is_empty(),
            activities: brief.activities.len() as u32,
            brief: Some(brief.clone()),
        }
    }

    /// Keep it for the job
    pub fn save(&self, job_id: AiCreatorJobId) {
        if let (Ok(storage), Ok(json)) =
            (storage::get_session_storage(), serde_json::to_string(self))
        {
            let _ = storage.set_item(&storage_key(job_id), &json);
        }
    }

    /// The saved summary, if any
    pub fn load(job_id: AiCreatorJobId) -> Option<Self> {
        let json = storage::get_session_storage()
            .ok()?
            .get_item(&storage_key(job_id))
            .ok()??;
        serde_json::from_str(&json).ok()
    }
}

/// The building page
pub struct Building {
    job_id: AiCreatorJobId,
    debug: bool,
    summary: JobSummary,
    status: Mutable<Option<BuildStatus>>,
    busy: Mutable<bool>,
    calls: Cell<u32>,
    failed_once: Cell<bool>,
    /// The job doesn't exist (or isn't this user's)
    not_found: Mutable<bool>,
}

impl Building {
    /// The page for a job
    pub fn new(job_id: AiCreatorJobId) -> Rc<Self> {
        let debug = job_id == mock::JOB_ID;
        Rc::new(Self {
            job_id,
            debug,
            summary: JobSummary::load(job_id).unwrap_or_default(),
            status: Mutable::new(None),
            busy: Mutable::new(false),
            calls: Cell::new(0),
            failed_once: Cell::new(false),
            not_found: Mutable::new(false),
        })
    }

    async fn fetch(&self, advance: bool) -> Option<BuildStatus> {
        if self.debug {
            TimeoutFuture::new(600).await;
            let calls = if advance {
                self.calls.get() + 1
            } else {
                self.calls.get()
            };
            self.calls.set(calls);
            let total = self.summary.count.max(5);
            let fail = !self.failed_once.get();
            let status = mock::status(calls, total, fail);
            if status.error.is_some() {
                self.failed_once.set(true);
            }
            return Some(status);
        }
        let (res, status) = if advance {
            ai_creator::Advance::api_with_auth_status(AdvancePath(self.job_id), None).await
        } else {
            ai_creator::GetBuildStatus::api_with_auth_status(BuildStatusPath(self.job_id), None)
                .await
        };
        if matches!(status, 401 | 403) {
            utils::fetch::side_effect_status_code(status).await;
        }
        if status == 404 {
            self.not_found.set(true);
        }
        res.ok()
    }

    /// Call `advance` until done or stopped
    fn run(self: &Rc<Self>) {
        let state = self;
        if state.busy.replace(true) {
            return;
        }
        spawn_local(clone!(state => async move {
            let mut previous: Option<BuildStatus> = None;
            loop {
                let Some(status) = state.fetch(true).await else {
                    // the request itself failed: show it as stopped
                    let mut stopped = state.status.get_cloned().unwrap_or_else(|| mock::status(0, state.summary.count, false));
                    stopped.error = Some(shared::domain::ai_creator::BuildError {
                        code: "network".into(),
                        saved_count: stopped.questions_written,
                    });
                    state.status.set(Some(stopped));
                    break;
                };
                state.status.set(Some(status.clone()));
                if status.done {
                    state.finish(&status).await;
                    break;
                }
                if status.error.is_some() {
                    break;
                }
                // another tab holds the job: wait and ask again
                if previous.as_ref() == Some(&status) {
                    TimeoutFuture::new(2_000).await;
                }
                previous = Some(status);
            }
            state.busy.set(false);
        }));
    }

    async fn finish(&self, status: &BuildStatus) {
        if !self.debug {
            // thumbnails for the sidebar and My JIGs
            if let Ok(jig) =
                jig::GetDraft::api_with_auth(JigGetDraftPath(status.jig_id), None).await
            {
                for module in jig.jig_data.modules {
                    let asset_id: AssetId = status.jig_id.into();
                    spawn_local(async move {
                        utils::screenshot::call_screenshot_service(
                            asset_id,
                            module.id,
                            module.kind,
                            DraftOrLive::Draft,
                        )
                        .await;
                    });
                }
            }
            utils::init::user::refresh().await;
            if let Ok(storage) = storage::get_session_storage() {
                let _ = storage.remove_item(&storage_key(self.job_id));
            }
        }
        let url = Route::Asset(AssetRoute::Edit(AssetEditRoute::Jig(
            status.jig_id,
            JigEditRoute::QuestionBank,
        )))
        .to_string();
        // in-app navigation: nothing is unloaded, so the screenshot requests finish
        dominator::routing::go_to_url(&format!("{url}?new=1"));
    }

    fn start_again(self: &Rc<Self>) {
        let state = self;
        state.busy.set(true);
        spawn_local(clone!(state => async move {
            if !state.debug {
                if let Some(status) = state.status.get_cloned() {
                    // frees the free-plan slot; may fail without Algolia locally: go on anyway
                    let _ = jig::Delete::api_with_auth_status(JigDeletePath(status.jig_id), None).await;
                    utils::init::user::refresh().await;
                }
            }
            if let (Some(brief), Ok(storage)) = (state.summary.brief.clone(), storage::get_session_storage()) {
                if let Ok(json) = serde_json::to_string(&brief) {
                    let _ = storage.set_item("ai-creator-restart", &json);
                }
            }
            let route = if state.debug { AiCreatorRoute::Debug } else { AiCreatorRoute::Landing };
            Route::Asset(AssetRoute::AiCreator(route)).go_to();
        }));
    }

    /// The page
    pub fn render(self: Rc<Self>) -> Dom {
        let state = self;
        state.run_on_load();
        html!("ai-creator-page", {
            .prop("single", true)
            .child(PageHeader::new(PageHeaderConfig {
                slot: Some("header"),
                active_page: Some(PageLinks::Create),
                ..Default::default()
            }).render())
            .child_signal(state.not_found.signal().map(|missing| missing.then(|| {
                html!("ai-creator-building", {
                    .prop("slot", "single")
                    .prop("kicker", "ASSESS & REVIEW")
                    .prop("heading", "This build can't be found")
                    .prop("text", "It may have finished already. Your JIGs are in My JIGs.")
                    .prop("progress", 0)
                    .child(html!("a", {
                        .prop("href", Route::Asset(AssetRoute::JigGallery).to_string())
                        .text("Go to My JIGs")
                    }))
                })
            })))
            .child(html!("ai-creator-building", {
                .visible_signal(state.not_found.signal().map(|missing| !missing))
                .prop("slot", "single")
                .prop("kicker", {
                    let mut parts = vec!["ASSESS & REVIEW".to_owned()];
                    if !state.summary.topic.is_empty() {
                        parts.push(state.summary.topic.to_uppercase());
                    }
                    if !state.summary.age.is_empty() {
                        parts.push(state.summary.age.to_uppercase());
                    }
                    parts.join(" · ")
                })
                .prop_signal("busy", state.busy.signal())
                // a build that gave up can only start again
                .prop_signal("canRetry", state.status.signal_ref(|s| {
                    s.as_ref().and_then(|s| s.error.as_ref()).map_or(true, |e| e.code != "gave_up")
                }))
                .prop_signal("error", state.status.signal_ref(|s| s.as_ref().map_or(false, |s| s.error.is_some())))
                .prop_signal("heading", state.status.signal_ref(|s| {
                    if s.as_ref().map_or(false, |s| s.error.is_some()) {
                        "Building stopped"
                    } else {
                        "Building your JIG…"
                    }
                }))
                .prop_signal("text", state.status.signal_ref(clone!(state => move |s| text(&state.summary, s.as_ref()))))
                .prop_signal("note", state.status.signal_ref(|s| {
                    s.as_ref().and_then(|s| s.error.as_ref()).map_or(String::new(), |e| {
                        format!("The {} questions are saved in My JIGs as a draft, so nothing is lost if you leave.", e.saved_count)
                    })
                }))
                .prop_signal("progress", state.status.signal_ref(|s| progress(s.as_ref())))
                .prop_signal("steps", state.status.signal_ref(clone!(state => move |s| {
                    js(&steps(&state.summary, s.as_ref()))
                })))
                .prop_signal("latest", state.status.signal_ref(|s| {
                    let latest: Vec<serde_json::Value> = s.as_ref().map(|s| {
                        s.latest.iter().map(|l| serde_json::json!({ "n": l.n, "question": l.question, "answer": l.answer })).collect()
                    }).unwrap_or_default();
                    js(&latest)
                }))
                .event(clone!(state => move |_: AiCreatorFinishRest| state.run()))
                .event(clone!(state => move |_: AiCreatorStartAgain| state.start_again()))
            }))
        })
    }

    fn run_on_load(self: &Rc<Self>) {
        let state = self;
        spawn_local(clone!(state => async move {
            // a reload reads where it is first
            if let Some(status) = state.fetch(false).await {
                let stopped = status.error.is_some();
                state.status.set(Some(status));
                if stopped {
                    return;
                }
            }
            state.run();
        }));
    }
}

dominator_helpers::make_custom_event!(AiCreatorFinishRest, "finish-rest");
dominator_helpers::make_custom_event!(AiCreatorStartAgain, "start-again");

fn text(summary: &JobSummary, status: Option<&BuildStatus>) -> String {
    match status.and_then(|s| s.error.as_ref().map(|e| (s, e))) {
        Some((s, e)) => format!(
            "Something went wrong while building, so I've saved what's done: **{} of {} questions**.",
            e.saved_count, s.total
        ),
        None => {
            let count = status.map_or(summary.count, |s| s.total);
            if summary.from_lesson {
                format!("About a minute for {count} questions, written from your lesson. You can leave — it will be in My JIGs.")
            } else {
                format!("About a minute for {count} questions. You can leave — it will be in My JIGs.")
            }
        }
    }
}

fn progress(status: Option<&BuildStatus>) -> f64 {
    let Some(s) = status else { return 0.02 };
    if s.done {
        return 1.0;
    }
    let total = s.total.max(1) as f64;
    match s.step {
        1 => 0.05,
        2 => 0.05 + 0.6 * (s.questions_written as f64 / total),
        3 => 0.7,
        4 => 0.85,
        _ => 0.93,
    }
}

#[derive(Serialize)]
struct StepRow {
    label: String,
    state: &'static str,
    meta: String,
}

fn steps(summary: &JobSummary, status: Option<&BuildStatus>) -> Vec<StepRow> {
    let current = status.map_or(1, |s| if s.done { 6 } else { s.step });
    let failed = status.map_or(false, |s| s.error.is_some());
    let total = status.map_or(summary.count, |s| s.total);
    let written = status.map_or(0, |s| s.questions_written);
    let checked = status.map_or(0, |s| s.questions_checked);
    let pages = status.and_then(|s| s.pages);
    let activities = status
        .map(|s| s.activities)
        .filter(|a| *a > 0)
        .unwrap_or(summary.activities);
    let rows = [
        (
            if summary.from_lesson {
                "Read your lesson".to_owned()
            } else {
                "Plan the questions".to_owned()
            },
            pages.map(|p| format!("{p} pages")).unwrap_or_default(),
        ),
        (
            "Write the question bank".to_owned(),
            format!("{written} of {total}"),
        ),
        (
            "Check every answer is correct and clear".to_owned(),
            format!("{checked} of {total}"),
        ),
        ("Make what each activity needs".to_owned(), String::new()),
        (
            format!("Build the JIG with a cover and {activities} activities"),
            String::new(),
        ),
    ];
    rows.into_iter()
        .enumerate()
        .map(|(i, (label, meta))| {
            let n = i as u8 + 1;
            let state = if n < current {
                "done"
            } else if n == current && failed {
                "error"
            } else if n == current {
                "current"
            } else {
                "waiting"
            };
            let meta = if state == "error" {
                format!("stopped at {written} of {total}")
            } else {
                meta
            };
            StepRow { label, state, meta }
        })
        .collect()
}

fn js<T: Serialize>(value: &T) -> JsValue {
    value
        .serialize(&serde_wasm_bindgen::Serializer::json_compatible())
        .unwrap_ji()
}
