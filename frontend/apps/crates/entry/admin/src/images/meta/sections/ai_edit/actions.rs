//! Calls to the AI-edit API. While a `message` request is pending, the run's `status_text` is
//! polled every 1.5s: the run's ID isn't known until the request returns, so the session is
//! polled until a `running` run appears, then that run.

use super::state::*;
use crate::images::meta::state::Section;
use dominator::clone;
use gloo::timers::future::TimeoutFuture;
use shared::{
    api::endpoints::image::ai_edit,
    domain::image::ai_edit::{
        ImageAiMessagePath, ImageAiMessageRequest, ImageAiRunCancelPath, ImageAiRunGetPath,
        ImageAiRunId, ImageAiRunStatus, ImageAiSavePath, ImageAiSaveRequest,
        ImageAiSessionDeletePath, ImageAiSessionGetPath, ImageAiSetCurrentPath,
        ImageAiSetCurrentRequest, ImageAiVariationDeletePath, ImageAiVariationId,
    },
};
use std::rc::Rc;
use utils::prelude::*;
use wasm_bindgen_futures::spawn_local;

const POLL_MS: u32 = 1_500;

/// What the page shows of a session, without its presigned URLs: equal keys draw the same page.
fn session_key(session: &shared::domain::image::ai_edit::ImageAiSession) -> String {
    let runs: Vec<_> = session
        .runs
        .iter()
        .map(|r| {
            (
                r.id,
                r.status,
                r.status_text.clone(),
                r.recraft_calls.len(),
                r.cost_micro_usd,
            )
        })
        .collect();
    let variations: Vec<_> = session
        .variations
        .iter()
        .map(|v| (v.id, v.saved_as_image_id))
        .collect();
    format!(
        "{runs:?}{variations:?}{:?}{}",
        session.current_variation_id, session.spend_micro_usd
    )
}
/// How many polls to wait for a turn this tab didn't send (about 5.5 minutes: the server marks a
/// run older than 5 minutes as interrupted)
const MAX_POLLS: u32 = 220;

impl AiEdit {
    async fn fetch_session(self: &Rc<Self>) -> bool {
        match ai_edit::GetSession::api_with_auth(
            ImageAiSessionGetPath(self.id, self.session_id),
            None,
        )
        .await
        {
            Ok(session) => {
                let running = session
                    .runs
                    .iter()
                    .any(|r| r.status == ImageAiRunStatus::Running);
                self.set_session(session);
                if running && self.pending.lock_ref().is_none() {
                    self.watch_running();
                }
                true
            }
            Err(err) => {
                log::error!("couldn't load the AI-edit session: {err:?}");
                false
            }
        }
    }

    /// A run this tab isn't waiting on (a reload mid-turn, another tab): poll the session until
    /// no run is running, so its spinner ends and Send works again.
    fn watch_running(self: &Rc<Self>) {
        if self.watching.replace(true) {
            return;
        }
        let state = self.clone();
        spawn_local(async move {
            for _ in 0..MAX_POLLS {
                TimeoutFuture::new(POLL_MS).await;
                if state.pending.lock_ref().is_some() {
                    break;
                }
                if let Ok(session) = ai_edit::GetSession::api_with_auth(
                    ImageAiSessionGetPath(state.id, state.session_id),
                    None,
                )
                .await
                {
                    let running = session
                        .runs
                        .iter()
                        .any(|r| r.status == ImageAiRunStatus::Running);
                    // redraw only when something changed (presigned URLs differ every fetch),
                    // so the chat doesn't jump while the run is watched
                    let changed = state
                        .session
                        .lock_ref()
                        .as_ref()
                        .map_or(true, |old| session_key(old) != session_key(&session));
                    if changed {
                        state.set_session(session);
                    }
                    if !running {
                        break;
                    }
                }
            }
            state.watching.set(false);
        });
    }

    pub fn load(self: &Rc<Self>) {
        let state = self.clone();
        self.loader.load(async move {
            if !state.fetch_session().await {
                // gone (discarded elsewhere) or unreachable: back to Summary
                state.meta.session_id.set(None);
                state.meta.section.set(Section::Summary);
            }
        });
    }

    /// A variation's image failed to load (its URL expired): refetch the session and take the
    /// new URLs for that variation.
    pub fn refresh_urls(self: &Rc<Self>, id: ImageAiVariationId) {
        let state = self.clone();
        spawn_local(async move {
            if let Ok(session) = ai_edit::GetSession::api_with_auth(
                ImageAiSessionGetPath(state.id, state.session_id),
                None,
            )
            .await
            {
                if let Some(v) = session.variations.iter().find(|v| v.id == id) {
                    state
                        .urls
                        .borrow_mut()
                        .insert(id, (v.url.clone(), v.download_url.clone()));
                }
                state.set_session(session);
            }
        });
    }

    pub fn send_current(self: &Rc<Self>) {
        let text = self.text.get_cloned();
        let mask = self.mask.get_cloned();
        let base = self.current().map(|v| v.id);
        self.send(Sent { text, mask, base });
    }

    pub fn try_again(self: &Rc<Self>, fallback_text: String) {
        let sent = self.last_sent.borrow().clone().unwrap_or(Sent {
            text: fallback_text,
            mask: None,
            base: None,
        });
        self.send(sent);
    }

    pub fn send(self: &Rc<Self>, sent: Sent) {
        let text = sent.text.trim().to_owned();
        if text.is_empty() || self.pending.lock_ref().is_some() {
            return;
        }
        self.notice.set(None);
        let pending = Rc::new(Pending {
            text: text.clone(),
            had_mask: sent.mask.is_some(),
            status_text: Mutable::new(Some("Asking the assistant…".to_owned())),
            run_id: Mutable::new(None),
            cancel_asked: std::cell::Cell::new(false),
            done: std::cell::Cell::new(false),
        });
        self.pending.set(Some(pending.clone()));
        self.scroll_key.replace_with(|k| *k + 1);
        *self.last_sent.borrow_mut() = Some(sent.clone());
        // the painted area goes with this message, then it's cleared
        self.text.set(String::new());
        self.clear_mask();
        self.painting.set_neq(false);

        let req = ImageAiMessageRequest {
            text,
            mask_png_base64: sent.mask.clone(),
            base_variation_id: sent.base,
        };
        let state = self.clone();
        spawn_local(clone!(pending => async move {
            let (result, status) = ai_edit::SendMessage::api_with_auth_status(
                ImageAiMessagePath(state.id, state.session_id),
                Some(req),
            )
            .await;
            match result {
                Ok(resp) => {
                    pending.done.set(true);
                    state.set_session(resp.session);
                    state.pending.set(None);
                }
                Err(err) if status == 0 => {
                    // the connection dropped, but the turn may still be running: keep polling
                    // the session until it has no running run
                    log::warn!("the AI-edit message request dropped: {err:?}");
                    let mut finished = false;
                    for _ in 0..MAX_POLLS {
                        TimeoutFuture::new(POLL_MS).await;
                        if let Ok(session) = ai_edit::GetSession::api_with_auth(
                            ImageAiSessionGetPath(state.id, state.session_id),
                            None,
                        )
                        .await
                        {
                            let running = session
                                .runs
                                .iter()
                                .any(|r| r.status == ImageAiRunStatus::Running);
                            if !running {
                                pending.done.set(true);
                                state.set_session(session);
                                state.pending.set(None);
                                finished = true;
                                break;
                            }
                        }
                    }
                    if !finished {
                        pending.done.set(true);
                        state.pending.set(None);
                        state.notice.set(Some(
                            "Lost touch with the assistant. Reload the page to see how the turn ended.".to_owned(),
                        ));
                    }
                }
                Err(err) => {
                    pending.done.set(true);
                    log::error!("the AI-edit message failed ({status}): {err:?}");
                    state.notice.set(Some(match status {
                        409 => "The assistant is still working on another message in this copy. Wait for it, then send again.".to_owned(),
                        400 => "That message couldn't be sent: check the text and the painted area, then try again.".to_owned(),
                        _ => format!("The message couldn't be sent (error {status}). Try again."),
                    }));
                    state.text.set(sent.text.clone());
                    state.pending.set(None);
                    state.fetch_session().await;
                }
            }
        }));

        let state = self.clone();
        spawn_local(async move {
            state.poll(pending).await;
        });
    }

    async fn poll(self: &Rc<Self>, pending: Rc<Pending>) {
        loop {
            TimeoutFuture::new(POLL_MS).await;
            if pending.done.get() {
                return;
            }
            match pending.run_id.get() {
                None => {
                    if let Ok(session) = ai_edit::GetSession::api_with_auth(
                        ImageAiSessionGetPath(self.id, self.session_id),
                        None,
                    )
                    .await
                    {
                        if pending.done.get() {
                            return;
                        }
                        let running = session
                            .runs
                            .iter()
                            .rev()
                            .find(|r| r.status == ImageAiRunStatus::Running);
                        if let Some(run) = running {
                            pending.run_id.set(Some(run.id));
                            pending.status_text.set(run.status_text.clone());
                            if pending.cancel_asked.get() {
                                self.cancel_run(run.id);
                            }
                        }
                    }
                }
                Some(run) => {
                    if let Ok(status) = ai_edit::GetRun::api_with_auth(
                        ImageAiRunGetPath(self.id, self.session_id, run),
                        None,
                    )
                    .await
                    {
                        if status.status == ImageAiRunStatus::Running {
                            pending.status_text.set(status.status_text);
                        }
                    }
                }
            }
        }
    }

    pub fn cancel_pending(self: &Rc<Self>) {
        let pending = self.pending.get_cloned();
        if let Some(pending) = pending {
            pending.status_text.set(Some("Cancelling…".to_owned()));
            match pending.run_id.get() {
                Some(run) => self.cancel_run(run),
                None => pending.cancel_asked.set(true),
            }
        }
    }

    pub fn cancel_run(self: &Rc<Self>, run: ImageAiRunId) {
        let state = self.clone();
        spawn_local(async move {
            let _ = ai_edit::CancelRun::api_with_auth(
                ImageAiRunCancelPath(state.id, state.session_id, run),
                None,
            )
            .await;
            // a run left running by a closed tab is finished by the next read
            if state.pending.lock_ref().is_none() {
                TimeoutFuture::new(POLL_MS).await;
                state.fetch_session().await;
            }
        });
    }

    pub fn set_current(self: &Rc<Self>, variation: ImageAiVariationId) {
        if self.current().map(|v| v.id) == Some(variation) {
            return;
        }
        let state = self.clone();
        spawn_local(async move {
            let _ = ai_edit::SetCurrent::api_with_auth(
                ImageAiSetCurrentPath(state.id, state.session_id),
                Some(ImageAiSetCurrentRequest {
                    variation_id: variation,
                }),
            )
            .await;
            state.fetch_session().await;
        });
    }

    pub fn remove_variation(self: &Rc<Self>, variation: ImageAiVariationId) {
        let state = self.clone();
        self.loader.load(async move {
            let _ = ai_edit::DeleteVariation::api_with_auth(
                ImageAiVariationDeletePath(state.id, state.session_id, variation),
                None,
            )
            .await;
            if state.compare_with.get() == Some(variation) {
                state.compare_with.set(None);
            }
            state.fetch_session().await;
        });
    }

    pub fn discard(self: &Rc<Self>) {
        let state = self.clone();
        self.loader.load(async move {
            match ai_edit::DeleteSession::api_with_auth(
                ImageAiSessionDeletePath(state.id, state.session_id),
                None,
            )
            .await
            {
                Ok(()) => {
                    state.meta.session_id.set(None);
                    state.meta.section.set(Section::Summary);
                }
                Err(err) => {
                    log::error!("couldn't discard the copy: {err:?}");
                    state.notice.set(Some(
                        "The copy couldn't be discarded. Try again.".to_owned(),
                    ));
                }
            }
        });
    }

    pub fn save(self: &Rc<Self>, req: ImageAiSaveRequest, saving: Mutable<bool>) {
        let state = self.clone();
        saving.set(true);
        spawn_local(async move {
            match ai_edit::Save::api_with_auth(
                ImageAiSavePath(state.id, state.session_id),
                Some(req),
            )
            .await
            {
                Ok(resp) => {
                    let route: String = Route::Admin(AdminRoute::ImageMeta(resp.id, true)).into();
                    dominator::routing::go_to_url(&route);
                }
                Err(err) => {
                    log::error!("couldn't save the copy: {err:?}");
                    saving.set(false);
                    state.save_open.set(false);
                    state.notice.set(Some(
                        "The new image couldn't be saved. Try again.".to_owned(),
                    ));
                }
            }
        });
    }
}

use futures_signals::signal::Mutable;
