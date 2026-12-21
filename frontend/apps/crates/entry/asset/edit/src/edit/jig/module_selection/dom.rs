use std::rc::Rc;

use super::item::ModuleSelectionItem;
use super::ModuleSelection;
use components::jigzi_help::JigziHelp;
use dominator::{clone, html, Dom};
use futures_signals::signal::SignalExt;
use shared::domain::{jig::assess_review::is_activity_kind, module::ModuleKind};
use utils::{events, init::settings::SETTINGS, unwrap::UnwrapJiExt};

static MODULE_KINDS: &[ModuleKind] = &[
    ModuleKind::Cover,
    ModuleKind::Flashcards,
    ModuleKind::Matching,
    ModuleKind::Memory,
    ModuleKind::CardQuiz,
    ModuleKind::Poster,
    ModuleKind::TappingBoard,
    ModuleKind::DragDrop,
    ModuleKind::Tracing,
    ModuleKind::Video,
    ModuleKind::Embed,
    ModuleKind::FindAnswer,
    ModuleKind::WordPuzzles,
];

const STR_TOOLTIP_TITLE: &str = "Let's build your JIG!";
const STR_TOOLTIP_BODY: &str =
    "Select an activity and drag it to the body of your JIG. You can change the order at any time.";
const STR_SHOW_ONBOARDING: &str = "Take the tour";

impl ModuleSelection {
    pub fn render(self: Rc<Self>) -> Dom {
        let state = self;
        // Assess & Review JIGs are built from their question bank: only its activities are
        // offered (the JIG may still be loading when this renders, so follow it)
        let is_assess_review = state
            .asset_edit_state
            .asset
            .as_jig()
            .assess_review
            .signal_ref(Option::is_some)
            .dedupe();
        html!("asset-edit-jig-selection", {
            .prop("slot", "main")
            .children_signal_vec(is_assess_review.map(clone!(state => move |is_assess_review| {
                MODULE_KINDS
                    .iter()
                    .filter(|module_kind| !is_assess_review || is_activity_kind(**module_kind))
                    // Tracing is offered on Local and Sandbox only (see RemoteTarget::tracing_enabled)
                    .filter(|module_kind| {
                        **module_kind != ModuleKind::Tracing
                            || SETTINGS.get().unwrap_ji().remote_target.tracing_enabled()
                    })
                    // Word Puzzles is offered on Local and Sandbox only
                    // WORD PUZZLES: enable on release (see RemoteTarget::word_puzzles_enabled)
                    .filter(|module_kind| {
                        **module_kind != ModuleKind::WordPuzzles
                            || SETTINGS.get().unwrap_ji().remote_target.word_puzzles_enabled()
                    })
                    .map(|module_kind| {
                        ModuleSelectionItem::new(*module_kind, &state).render()
                    })
                    .collect::<Vec<Dom>>()
            })).to_signal_vec())
            .child(
                JigziHelp::new(
                    STR_TOOLTIP_TITLE.to_string(),
                    STR_TOOLTIP_BODY.to_string(),
                    "module-select"
                )
                .render(
                    Some("help"),
                    Rc::new(Some(clone!(state => move || {
                        html!("button-rect", {
                            .prop("kind", "text")
                            .prop("color", "green")
                            .text(STR_SHOW_ONBOARDING)
                            .event(clone!(state => move |_evt: events::Click| {
                                state.asset_edit_state.show_onboarding.set_neq(true);
                            }))
                        })
                    })))
                )
            )
            .child_signal(state.drag.signal_ref(clone!(state => move|drag| {
                drag.as_ref().map(clone!(state => move |drag| {
                    html!("img-ui", {
                        .prop("slot", "dragged")
                        .prop("path", &format!("entry/jig/modules/large/{}-hover.svg", drag.data.as_str()))
                        .prop("fallbackPath", super::item::dom::icon_fallback(drag.data, "large", "-hover"))
                        .style_signal("transform", drag.transform_signal())
                        .global_event(clone!(state, drag => move |evt: events::PointerMove| {
                            if evt.is_primary() {
                                state.on_pointer_move(&drag, evt.x(), evt.y());
                            }
                        }))
                        .global_event(clone!(state, drag => move |evt: events::PointerUp| {
                            if evt.is_primary() {
                                state.on_pointer_up(&drag, evt.x(), evt.y());
                            }
                        }))
                        .global_event(clone!(state => move |evt:events::PointerCancel| {
                            if evt.is_primary() {
                                state.stop_drag();
                            }
                        }))
                    })
                }))
            })))
        })
    }
}
