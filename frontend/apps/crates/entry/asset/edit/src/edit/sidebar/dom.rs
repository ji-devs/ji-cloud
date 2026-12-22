use components::overlay::handle::OverlayHandle;
use dominator::{clone, html, with_node, Dom};
use dominator_helpers::events::Message;
use futures::future::ready;
use web_sys::{ScrollBehavior, ScrollIntoViewOptions};

use super::{
    actions, header::dom::HeaderDom, jig::actions as jig_actions, spot::state::SpotState, state::*,
};
use futures_signals::{
    map_ref,
    signal::{Signal, SignalExt},
    signal_vec::SignalVecExt,
};
use shared::domain::asset::AssetType;
use std::rc::Rc;

use utils::{
    iframe::{IframeAction, ModuleToJigEditorMessage},
    prelude::*,
};

impl Sidebar {
    pub fn render(self: &Rc<Self>) -> Dom {
        let state = self;
        let reorder = utils::reorder::Reorder::new(clone!(state => move |from, to| {
            let spots = state.asset_edit_state.sidebar_spots.lock_ref();
            let Some(spot) = spots.get(from).cloned() else {
                return;
            };
            let len = spots.len();
            drop(spots);
            super::spot::actions::move_to(SpotState::new(state.clone(), from, len, spot), to);
        }));
        html!("empty-fragment", {
            .prop("slot", "sidebar")
            .global_event(clone!(state => move |evt: Message| {
                match evt.try_serde_data::<IframeAction<ModuleToJigEditorMessage>>() {
                    Err(_e) => {

                    },
                    Ok(m) => {
                        jig_actions::on_iframe_message(Rc::clone(&state), m.data)
                    },
                };
            }))
            .child(html!("jig-edit-sidebar", {
                .apply(reorder.list())
                .future((map_ref! {
                    let loading = state.loader.is_loading(),
                    let collapsed = state.collapsed.signal() => *loading || *collapsed
                }).for_each(clone!(reorder => move |disabled| {
                    reorder.set_disabled(disabled);
                    ready(())
                })))
                .prop("assetType",  AssetType::from(&state.asset_edit_state.asset_id).as_str())
                .future(clone!(state => async move {
                    state.asset_edit_state.route.signal_cloned().for_each(clone!(state => move |route| {
                        let should_collapse = !matches!(
                            route,
                            AssetEditRoute::Jig(_, JigEditRoute::Landing) | AssetEditRoute::Playlist(_, PlaylistEditRoute::Landing) | AssetEditRoute::Course(_, CourseEditRoute::Landing) | AssetEditRoute::Course(_, CourseEditRoute::Unit(_))
                        );
                        state.collapsed.set(should_collapse);
                        ready(())
                    })).await
                }))
                .future(state.asset_edit_state.sidebar_requests.signal().for_each({
                    let seen = std::cell::Cell::new(state.asset_edit_state.sidebar_requests.get());
                    clone!(state => move |requests| {
                        if seen.replace(requests) != requests {
                            state.collapsed.set_neq(false);
                        }
                        ready(())
                    })
                }))
                .prop_signal("collapsed", state.collapsed.signal())
                .prop_signal("isModulePage", state.asset_edit_state.route.signal_cloned().map(|route| {
                    // TODO: change?
                    matches!(
                        route,
                        AssetEditRoute::Jig(_, JigEditRoute::Landing) | AssetEditRoute::Playlist(_, PlaylistEditRoute::Landing) | AssetEditRoute::Course(_, CourseEditRoute::Landing) | AssetEditRoute::Course(_, CourseEditRoute::Unit(_))
                    )
                }))
                .prop_signal("loading", state.loader.is_loading())
                .child(html!("button-empty", {
                    .prop("slot", "side-head")
                    .child(html!("img-ui", {
                        .style("height", "60px")
                        .prop("path", "entry/jig/jiggling/yellow/face-small.png")
                    }))
                    .event(clone!(state => move |_ :events::Click| {
                        state.collapsed.set(false);
                    }))
                }))
                .child(HeaderDom::render(state.clone()))
                // Assess & Review JIGs: the question bank and the settings
                .child_signal(assess_review_links(state.clone()))
                .child(html!("jig-edit-sidebar-publish", {
                    .prop("slot", "publish")
                    .prop("assetType", AssetType::from(&state.asset_edit_state.asset_id).as_str())
                    .prop("publish", state.asset_edit_state.asset.published_at().lock_ref().is_some())
                    .prop_signal("collapsed", state.collapsed.signal())
                    .prop_signal("selected", state.asset_edit_state.route.signal_cloned().map(|route| {
                        matches!(
                            route,
                            AssetEditRoute::Jig(_, JigEditRoute::Publish) | AssetEditRoute::Playlist(_, PlaylistEditRoute::Publish) | AssetEditRoute::Course(_, CourseEditRoute::Publish)
                        )
                    }))
                    .event(clone!(state => move |_ :events::Click| {
                        if state.can_publish() {
                            actions::navigate_to_publish(state.clone());
                        } else {
                            match state.asset_edit_state.asset_id {
                                shared::domain::asset::AssetId::JigId(_) => actions::set_highlight_modules(&state, true),
                                shared::domain::asset::AssetId::PlaylistId(_) => actions::set_highlight_modules(&state, true),
                                shared::domain::asset::AssetId::ResourceId(_) => actions::set_highlight_modules(&state, true),
                                shared::domain::asset::AssetId::CourseId(_) => actions::set_highlight_units(&state, true),
                            }
                        }
                    }))
                    .child(html!("menu-kebab", {
                        .prop("slot", "menu")
                        .child(html!("menu-line", {
                            .prop("icon", "edit")
                        }))
                    }))
                    .with_node!(elem => {
                        .child_signal(state.highlight_modules.signal_cloned().map(clone!(state, elem => move |highlight| {
                            match highlight {
                                Some(ModuleHighlight::Publish) => {
                                    // Make sure that the publish window is visible to the teacher.
                                    let scroll_into_view_options = ScrollIntoViewOptions::new();
                                    scroll_into_view_options.set_behavior(ScrollBehavior::Smooth);
                                    elem.scroll_into_view_with_scroll_into_view_options(&scroll_into_view_options);
                                    Some(html!("empty-fragment", {
                                        .apply(OverlayHandle::lifecycle(clone!(state, elem => move || {
                                            html!("overlay-tooltip-error", {
                                                .text("Your JIG has no content.")
                                                .prop("target", elem.clone())
                                                .prop("targetAnchor", "tr")
                                                .prop("contentAnchor", "oppositeH")
                                                .prop("closeable", true)
                                                .prop("strategy", "track")
                                                .style("width", "350px")
                                                .event(clone!(state => move |_:events::Close| {
                                                    state.highlight_modules.set_neq(None);
                                                }))
                                            })
                                        })))
                                    }))
                                },
                                _ => None,
                            }
                        })))
                    })
                }))
                .children_signal_vec(state.asset_edit_state.sidebar_spots
                    .signal_vec_cloned()
                    .enumerate()
                    .map_signal(clone!(state => move |(index, module)| {
                        map_ref! {
                            let len = state.asset_edit_state.sidebar_spots.signal_vec_cloned().len(),
                            let index = index.signal()
                                => move {
                                (
                                    index.unwrap_or_default(),
                                    *len,
                                    module.clone()
                                )
                            }
                        }
                    }))
                    .map(clone!(state, reorder => move |(index, len, module)| {
                        SpotState::new(
                            state.clone(),
                            index,
                            len,
                            module
                        ).render(&reorder)
                    }))
                )
            }))
        })
    }
}

/*
*
       <jig-edit-sidebar ${slot && `slot="${slot}"`}>
       <jig-edit-sidebar-header slot="header"> </jig-edit-sidebar-header>
       ${mapToString(arrayIndex(nModules), index => {
           return Module({
               module: index === 0 ? "cover" : "memory",
               rawIndex: index,
               menuOpen: false,
               slot: index === 0 ? "cover-module" : "modules",
               selected: index === 1,
               makeDemoRoomAtTop: false,
               lastBottomDecoration: index === nModules-1
           });
       })}
       </jig-edit-sidebar>
       */

/// The "Question bank" and "Assess & Review settings" entries, for Assess & Review JIGs only
fn assess_review_links(state: Rc<Sidebar>) -> impl Signal<Item = Option<Dom>> {
    let jig = match &*state.asset_edit_state.asset {
        utils::editable_asset::EditableAsset::Jig(jig) => Some(jig.clone()),
        _ => None,
    };
    let is_assess_review = jig.map_or_else(
        || {
            futures_signals::signal::Mutable::new(false)
                .signal()
                .boxed_local()
        },
        |jig| {
            jig.assess_review
                .signal_ref(Option::is_some)
                .dedupe()
                .boxed_local()
        },
    );
    is_assess_review.map(move |is_assess_review| {
        if !is_assess_review {
            return None;
        }
        let jig_id = *state.asset_edit_state.asset_id.unwrap_jig();
        // a build that never finished goes back to its page
        crate::edit::assess_review::check_unfinished(jig_id);
        Some(html!("ai-review-sidebar-links", {
            .prop("slot", "publish")
            .prop_signal("collapsed", state.collapsed.signal())
            .prop_signal("selected", state.asset_edit_state.route.signal_cloned().map(|route| match route {
                AssetEditRoute::Jig(_, JigEditRoute::QuestionBank) => "bank",
                AssetEditRoute::Jig(_, JigEditRoute::AssessReview) => "settings",
                _ => "",
            }))
            .event(clone!(state => move |_: OpenBank| {
                open(&state, jig_id, JigEditRoute::QuestionBank);
            }))
            .event(clone!(state => move |_: OpenSettings| {
                open(&state, jig_id, JigEditRoute::AssessReview);
            }))
        }))
    })
}

fn open(state: &Rc<Sidebar>, jig_id: shared::domain::jig::JigId, route: JigEditRoute) {
    state.asset_edit_state.set_route_jig(route.clone());
    Route::push_state(Route::Asset(AssetRoute::Edit(AssetEditRoute::Jig(
        jig_id, route,
    ))));
}

mod review_events {
    use wasm_bindgen::JsValue;
    dominator_helpers::make_custom_event!(OpenBank, "open-bank");
    dominator_helpers::make_custom_event!(OpenSettings, "open-settings");
}
use review_events::{OpenBank, OpenSettings};
