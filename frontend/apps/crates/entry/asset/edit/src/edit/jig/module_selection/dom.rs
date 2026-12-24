use std::rc::Rc;

use super::item::ModuleSelectionItem;
use super::ModuleSelection;
use components::jigzi_help::JigziHelp;
use dominator::{clone, html, Dom};
use futures_signals::{
    map_ref,
    signal::{Signal, SignalExt},
    signal_vec::SignalVecExt,
};
use shared::domain::module::ModuleKind;
use utils::{events, init::settings::SETTINGS, routes::JigEditRoute, unwrap::UnwrapJiExt};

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
    /// The AI Creator fills a whole JIG, so it's offered only while this one is empty
    fn show_ai_creator_signal(&self) -> impl Signal<Item = bool> {
        map_ref! {
            let available = utils::ai_creator::show_entry_points_signal(),
            let empty = self.asset_edit_state.sidebar_spots.signal_vec_cloned().to_signal_map(|spots| {
                // no spots at all: the JIG is still loading
                !spots.is_empty() && spots.iter().all(|spot| spot.item.is_none())
            }) => *available && *empty
        }
        .dedupe()
    }

    pub fn render(self: Rc<Self>) -> Dom {
        let state = self;
        html!("asset-edit-jig-selection", {
            .prop("slot", "main")
            .children(
                MODULE_KINDS
                    .iter()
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
            )
            .child_signal(state.show_ai_creator_signal().map(clone!(state => move |show| {
                show.then(|| html!("ai-creator-button", {
                    .prop("slot", "ai-creator")
                    .event(clone!(state => move |_: events::Click| {
                        state.asset_edit_state.go_jig(JigEditRoute::AiCreator);
                    }))
                }))
            })))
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
