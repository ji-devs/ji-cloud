use std::rc::Rc;

use super::{
    super::edit::publish::Publish, ai_panel::AiPanel, course::unit_editor::UnitEditor,
    jig::module_selection::ModuleSelection, module_iframe::ModuleIframe,
    playlist::playlist_selection::state::PlaylistSelection, sidebar::Sidebar,
    state::AssetEditState,
};
use components::{
    overlay::handle::OverlayHandle,
    player_popup::{PlayerPopup, PreviewPopupCallbacks},
};
use dominator::{clone, html, Dom};
use dominator_helpers::events::Message;
use futures_signals::{map_ref, signal::SignalExt};
use utils::{asset::AssetPlayerOptions, component::Component, prelude::*};

const STR_YT_VIDEO_ID: &str = "x4FYtTpQAt0";

impl AssetEditState {
    pub fn render(self: Rc<Self>) -> Dom {
        let state = self;

        state.load_data();

        html!("empty-fragment", {
            .child(html!("jig-edit-page", {
                /*
                 * this changes the url but does not preserve history
                 * commented out since it's misleading
                 * see the edit action for more comments
                 * we can navigate properly but then have full refresh
                 * might be worth popping/listening to location history
                 * but meh
                .future(module_id.signal().for_each(clone!(jig_id => move |module_id| {
                    let url:String = Route::Jig(JigRoute::Edit(jig_id, module_id)).into();

                    web_sys::window()
                        .unwrap_ji()
                        .history()
                        .unwrap_ji()
                        .push_state_with_url(&JsValue::NULL, "", Some(&url))
                        .unwrap_ji();
                    async {}
                })))
                */
                .apply_if(!state.asset_id.is_resource_id(), |dom| {
                    let state = Sidebar::new(Rc::clone(&state));
                    dom.child(state.render())
                })
                .child_signal(map_ref! {
                    let route = state.route.signal_cloned(),
                    let unfinished = state.ai_unfinished.signal() => match route {
                        // an unfinished build replaces the JIG's modules when it's done, so
                        // nothing else can be edited until then
                        AssetEditRoute::Jig(jig_id, _) if *unfinished => {
                            AssetEditRoute::Jig(*jig_id, JigEditRoute::AiCreator)
                        }
                        route => route.clone(),
                    }
                }.dedupe_cloned().map(clone!(state => move |route| {
                    match route {
                        AssetEditRoute::Jig(_jig_id, jig_edit_route) => {
                            match jig_edit_route {
                                JigEditRoute::Landing => {
                                    Some(ModuleSelection::new(&state).render())
                                },
                                JigEditRoute::Module(module_id) => {
                                    Some(ModuleIframe::new(state.asset_id, module_id).render())
                                },
                                JigEditRoute::Publish => {
                                    Some(Publish::new(Rc::clone(&state)).render())
                                }
                                JigEditRoute::AiCreator => {
                                    Some(AiPanel::new(Rc::clone(&state), _jig_id).render())
                                }
                                JigEditRoute::QuestionBank => {
                                    Some(super::assess_review::QuestionBankPage::new(Rc::clone(&state), _jig_id).render())
                                }
                                JigEditRoute::AssessReview => {
                                    Some(super::assess_review::SettingsPage::new(Rc::clone(&state), _jig_id, state.open_theme_picker.replace(false)).render())
                                }
                            }
                        },
                        AssetEditRoute::Resource(_resource_id, resource_edit_route) => {
                            match resource_edit_route {
                                ResourceEditRoute::Landing => {
                                    Some(Publish::new(Rc::clone(&state)).render())
                                },
                                ResourceEditRoute::Cover(cover_id) => {
                                    Some(ModuleIframe::new(state.asset_id, cover_id).render())
                                },
                            }
                        },
                        AssetEditRoute::Playlist(_, playlist_edit_route) => {
                            match playlist_edit_route {
                                PlaylistEditRoute::Landing => {
                                    Some(PlaylistSelection::new().render())
                                },
                                PlaylistEditRoute::Cover(cover_id) => {
                                    Some(ModuleIframe::new(state.asset_id, cover_id).render())
                                },
                                PlaylistEditRoute::Publish => {
                                    Some(Publish::new(Rc::clone(&state)).render())
                                },
                            }
                        },
                        AssetEditRoute::Course(_course_id, course_edit_route) => {
                            match course_edit_route {
                                CourseEditRoute::Landing => {
                                    Some(UnitEditor::new(None, &state).render())
                                },
                                CourseEditRoute::Unit(unit_id) => {
                                    Some(UnitEditor::new(unit_id, &state).render())
                                },
                                CourseEditRoute::Cover(cover_id) => {
                                    Some(ModuleIframe::new(state.asset_id, cover_id).render())
                                }
                                CourseEditRoute::Publish => {
                                    Some(Publish::new(Rc::clone(&state)).render())
                                },
                            }
                        }
                    }
                })))
                .child_signal(map_ref! {
                    let show = state.show_onboarding.signal_cloned(),
                    // not over the AI Creator and the Assess & Review views
                    let review = state.route.signal_ref(|route| matches!(
                        route,
                        AssetEditRoute::Jig(
                            _,
                            JigEditRoute::AiCreator | JigEditRoute::QuestionBank | JigEditRoute::AssessReview
                        )
                    )) => *show && !*review
                }.map(clone!(state => move |show| {
                    if show {
                        Some(html!("empty-fragment", {
                            .apply(OverlayHandle::lifecycle(clone!(state => move || {
                                html!("empty-fragment", {
                                    .child(html!("modal-video", {
                                        .prop("videoId", STR_YT_VIDEO_ID)
                                        .event(clone!(state => move |_evt: events::Close| {
                                            state.set_permanently_closed();
                                        }))
                                    }))
                                })
                            })))
                        }))
                    } else {
                        None
                    }
                })))
                .global_event(clone!(state => move |evt: Message| {
                    if let Ok(m) = evt.try_serde_data::<IframeAction<ModuleToAssetEditorMessage>>() {
                        state.on_iframe_message(m.data);
                    };
                }))
            }))
            .child_signal(state.play_jig.signal_cloned().map(clone!(state => move|play_jig| {
                play_jig.map(|settings| {
                    match settings {
                        AssetPlayerOptions::Jig(settings) => {
                            let close = clone!(state => move || {
                                state.play_jig.set(None);
                            });
                            let popup = PlayerPopup::new(
                                state.asset_id,
                                None,
                                None,
                                settings.into(),
                                PreviewPopupCallbacks::new(close)
                            ).render(None);
                            if state.asset.as_jig().assess_review.lock_ref().is_some() {
                                // AR9: drawn over the preview of an Assess & Review JIG
                                html!("empty-fragment", {
                                    // the bar sits under the player, not over its controls. `set_attribute`
                                    // replaces any inline style: if `PlayerPopup` ever styles its root,
                                    // switch this to `style().set_property("bottom", ..)`
                                    .after_inserted(|fragment| {
                                        if let Ok(Some(popup)) = fragment.query_selector("player-popup") {
                                            let _ = popup.set_attribute("style", "bottom: 64px");
                                        }
                                    })
                                    .child(popup)
                                    .child(html!("ai-preview-bar", {
                                        .event(clone!(state => move |_: preview_events::ChangeLook| {
                                            state.play_jig.set(None);
                                            state.open_theme_picker.set(true);
                                            state.go_jig(JigEditRoute::AssessReview);
                                        }))
                                        .event(clone!(state => move |_: preview_events::Publish| {
                                            state.play_jig.set(None);
                                            state.navigate_to_publish();
                                        }))
                                    }))
                                })
                            } else {
                                popup
                            }
                        },
                        AssetPlayerOptions::Playlist(settings) => {
                            let close = clone!(state => move || {
                                state.play_jig.set(None);
                            });
                            PlayerPopup::new(
                                state.asset_id,
                                None,
                                None,
                                settings.into(),
                                PreviewPopupCallbacks::new(close)
                            ).render(None)
                        },
                        AssetPlayerOptions::Course(settings) => {
                            let close = clone!(state => move || {
                                state.play_jig.set(None);
                            });
                            PlayerPopup::new(
                                state.asset_id,
                                None,
                                None,
                                settings.into(),
                                PreviewPopupCallbacks::new(close)
                            ).render(None)
                        },
                    }
                })
            })))
        })
    }
}

mod preview_events {
    use wasm_bindgen::JsValue;
    dominator_helpers::make_custom_event!(ChangeLook, "change-look");
    dominator_helpers::make_custom_event!(Publish, "publish");
}
