//! The AI Creator in the JIG editor: a panel in the main area, next to the sidebar. It shows
//! the chat and the brief, then the build, then the review of the questions, then the build of
//! the modules, which appear in the sidebar.
//!
//! From Home and the Studio ([`render_start`]) there is no JIG until the teacher's first
//! answer, so that looking around doesn't use up a free JIG.

use std::rc::Rc;

use dominator::{clone, html, Dom};
use futures::future::ready;
use futures_signals::signal::{Mutable, SignalExt};
use shared::domain::{ai_creator::AiCreatorJobId, jig::JigId, module::LiteModule};
use utils::{asset::AssetPlayerOptions, prelude::*};
use wasm_bindgen_futures::spawn_local;

use super::{
    actions::jig_actions::load_jig,
    assess_review::{load_bank, refresh_editor, QuestionBankPage, Review},
    sidebar::{get_player_options, Sidebar, SidebarSpot},
    AssetEditState,
};
use crate::ai_creator::{
    building::{BuildEvent, Building},
    AiCreator,
};

/// What the panel shows
#[derive(Clone)]
enum Stage {
    /// Finding out where the JIG is
    Loading,
    /// The chat and the brief
    Chat(Rc<AiCreator>),
    /// The questions or the modules are being made
    Building(Rc<Building>),
    /// The teacher checks the questions
    Review(Rc<QuestionBankPage>),
    /// The modules are made
    Ready,
}

/// The panel
pub struct AiPanel {
    editor: Rc<AssetEditState>,
    /// `None` until the JIG is created
    jig_id: Option<JigId>,
    /// Mocked data, no API calls
    debug: bool,
    stage: Mutable<Stage>,
}

impl AiPanel {
    /// The panel of a JIG's editor
    pub fn new(editor: Rc<AssetEditState>, jig_id: JigId) -> Rc<Self> {
        Rc::new(Self {
            editor,
            jig_id: Some(jig_id),
            debug: false,
            stage: Mutable::new(Stage::Loading),
        })
    }

    /// Resume the JIG's build, or its chat; a JIG with modules has no use for the panel
    fn load(self: &Rc<Self>) {
        let state = self;
        let Some(jig_id) = state.jig_id else { return };
        // no need to wait to show the chat the teacher is in the middle of
        let kept = AiCreator::kept(jig_id);
        let is_kept = kept.is_some();
        if let Some(chat) = kept {
            state.stage.set(Stage::Chat(chat));
        }
        spawn_local(clone!(state => async move {
            if let Some(job_id) = load_bank(jig_id).await.and_then(|data| data.unfinished_job) {
                // not when the kept chat has just started it
                if !matches!(&*state.stage.lock_ref(), Stage::Building(_) | Stage::Review(_)) {
                    state.build(job_id);
                }
                return;
            }
            let has_modules = load_jig(jig_id)
                .await
                .map_or(false, |jig| !jig.jig_data.modules.is_empty());
            if has_modules {
                jig_route(jig_id, JigEditRoute::Landing).replace_with();
            } else if !is_kept {
                state.chat(AiCreator::for_jig(jig_id));
            }
        }));
    }

    /// Before `ai_unfinished` is cleared: a build that was resumed over another page of the
    /// editor would otherwise give way to that page
    fn stay_open(&self, jig_id: JigId) {
        let here = AssetEditRoute::Jig(jig_id, JigEditRoute::AiCreator);
        if *self.editor.route.lock_ref() != here {
            self.editor.go_jig(JigEditRoute::AiCreator);
        }
    }

    fn chat(&self, chat: Rc<AiCreator>) {
        if let (true, Some(jig_id)) = (self.editor.ai_unfinished.get(), self.jig_id) {
            self.stay_open(jig_id);
        }
        self.editor.ai_unfinished.set_neq(false);
        self.stage.set(Stage::Chat(chat));
    }

    fn build(&self, job_id: AiCreatorJobId) {
        AiCreator::forget();
        if !self.debug {
            self.editor.ai_unfinished.set_neq(true);
        }
        self.stage.set(Stage::Building(Building::new(job_id)));
    }

    fn review(self: &Rc<Self>, building: &Rc<Building>) {
        let state = self;
        let Some(jig_id) = state.jig_id else { return };
        let job_id = building.job_id;
        // the page is kept by the stage, so its callbacks mustn't keep the panel
        let panel = Rc::downgrade(state);
        let review = Review {
            job_id,
            on_approved: Box::new(clone!(panel => move || {
                if let Some(panel) = panel.upgrade() {
                    panel.build(job_id);
                }
            })),
            on_back: Box::new(clone!(panel, building => move || {
                if let Some(panel) = panel.upgrade() {
                    panel.start_again(&building);
                }
            })),
        };
        state.stage.set(Stage::Review(QuestionBankPage::new_review(
            Rc::clone(&state.editor),
            jig_id,
            review,
        )));
    }

    /// Give up the build and go back to the chat, with the same brief
    fn start_again(self: &Rc<Self>, building: &Rc<Building>) {
        let state = self;
        spawn_local(clone!(state, building => async move {
            let mut brief = building.brief();
            if let (None, Some(jig_id)) = (&brief, state.jig_id) {
                // started in another browser: the reviewed bank has it
                brief = load_bank(jig_id)
                    .await
                    .map(|data| data.bank.brief)
                    .filter(|brief| brief.jig_type.is_some());
            }
            if !building.cancel().await {
                if let Stage::Review(page) = &*state.stage.lock_ref() {
                    page.show_unavailable();
                }
                return;
            }
            let chat = match state.jig_id {
                Some(jig_id) => {
                    refresh_editor(&state.editor, jig_id, &[]).await;
                    AiCreator::for_jig(jig_id)
                }
                None => AiCreator::new(state.debug, None),
            };
            chat.restart_with(brief);
            state.chat(chat);
        }));
    }

    /// The modules are made: show them in the sidebar
    fn finish(self: &Rc<Self>) {
        let state = self;
        let Some(jig_id) = state.jig_id else { return };
        spawn_local(clone!(state => async move {
            if let Ok(jig) = load_jig(jig_id).await {
                let modules: Vec<LiteModule> = jig.jig_data.modules;
                refresh_editor(&state.editor, jig_id, &modules).await;
            }
            // the panel stays, on its own route, to say so
            state.stay_open(jig_id);
            state.stage.set(Stage::Ready);
            state.editor.ai_unfinished.set_neq(false);
        }));
    }

    /// Leave the chat: back to building the JIG by hand
    fn close(&self) {
        match self.jig_id {
            Some(_) => self.editor.go_jig(JigEditRoute::Landing),
            None => Route::Asset(AssetRoute::Studio).go_to(),
        }
    }

    /// The panel
    pub fn render(self: Rc<Self>) -> Dom {
        let state = self;
        state.load();
        html!("empty-fragment", {
            .prop("slot", "main")
            .style("display", "contents")
            .child_signal(state.stage.signal_cloned().map(clone!(state => move |stage| Some(match stage {
                Stage::Loading => html!("ai-creator-panel", {
                    .prop("single", true)
                    .child(html!("progress", {
                        .prop("slot", "single")
                        .attr("aria-label", "Loading")
                    }))
                }),
                Stage::Chat(chat) => html!("ai-creator-panel", {
                    .future(chat.started.signal().for_each(clone!(state => move |started| {
                        if let Some((jig_id, job_id)) = started {
                            state.on_started(jig_id, job_id);
                        }
                        ready(())
                    })))
                    .children(chat.render(clone!(state => move || state.close())))
                }),
                Stage::Building(building) => html!("ai-creator-panel", {
                    .prop("single", true)
                    .future(building.event.signal().for_each(clone!(state, building => move |event| {
                        match event {
                            Some(BuildEvent::Review) => state.review(&building),
                            Some(BuildEvent::Done) => state.finish(),
                            Some(BuildEvent::StartAgain) => state.start_again(&building),
                            None => {}
                        }
                        ready(())
                    })))
                    .child(Rc::clone(&building).render())
                }),
                // not in the panel's frame: the question bank page brings its own
                Stage::Review(page) => page.render(),
                Stage::Ready => html!("ai-creator-panel", {
                    .prop("single", true)
                    .child(state.render_ready())
                }),
            }))))
        })
    }

    fn on_started(&self, jig_id: JigId, job_id: AiCreatorJobId) {
        if self.debug || self.jig_id == Some(jig_id) {
            self.build(job_id);
        } else {
            // an API from before builds in an existing JIG made a new one
            AiCreator::forget();
            jig_route(jig_id, JigEditRoute::AiCreator).go_to();
        }
    }

    fn render_ready(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("ai-creator-ready", {
            .prop("slot", "single")
            .event(clone!(state => move |_: ready_events::Preview| {
                let options = get_player_options(&state.editor.asset.as_jig());
                state.editor.play_jig.set(Some(AssetPlayerOptions::Jig(options)));
            }))
            .event(clone!(state => move |_: ready_events::AddMore| {
                state.editor.go_jig(JigEditRoute::Landing);
            }))
        })
    }
}

fn jig_route(jig_id: JigId, route: JigEditRoute) -> Route {
    Route::Asset(AssetRoute::Edit(AssetEditRoute::Jig(jig_id, route)))
}

/// The AI Creator from Home and the Studio: the editor of a JIG that doesn't exist yet. Its
/// sidebar is only a picture. The first answer creates the JIG and moves the chat to its editor.
pub fn render_start(debug: bool) -> Dom {
    let no_jig = JigId::from_u128(0);
    let editor = AssetEditState::new(
        no_jig.into(),
        AssetEditRoute::Jig(no_jig, JigEditRoute::AiCreator),
    );
    editor.sidebar_spots.lock_mut().replace_cloned(vec![
        SidebarSpot::new_jig_module(None),
        SidebarSpot::new_empty(&editor.asset_id, None),
    ]);
    let panel = Rc::new(AiPanel {
        editor: Rc::clone(&editor),
        jig_id: None,
        debug,
        stage: Mutable::new(Stage::Chat(AiCreator::new(debug, None))),
    });
    html!("jig-edit-page", {
        .child(html!("div", {
            .prop("slot", "sidebar")
            .attr("inert", "")
            .child(Sidebar::new(editor).render())
        }))
        .child(panel.render())
    })
}

/// An old link to a build: open its JIG's editor, which resumes the build
pub fn render_old_job(job_id: AiCreatorJobId) -> Dom {
    html!("window-loader-block", {
        .prop("visible", true)
        .future(async move {
            match Building::jig_of(job_id).await {
                Some(jig_id) => jig_route(jig_id, JigEditRoute::AiCreator).replace_with(),
                None => Route::Asset(AssetRoute::JigGallery).replace_with(),
            }
        })
    })
}

mod ready_events {
    use wasm_bindgen::JsValue;
    dominator_helpers::make_custom_event!(Preview, "preview");
    dominator_helpers::make_custom_event!(AddMore, "add-more");
}
