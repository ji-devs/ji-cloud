use super::{
    actions::{self, DateTimeStrings},
    state::*,
};
use crate::images::meta::{
    sections::common::categories::MutableCategory,
    state::{MutableImage, State as MetaState},
};
use crate::images::meta::{sections::common::categories::*, state::Section};
use dominator::{clone, html, Dom};
use futures_signals::{
    signal::{Mutable, SignalExt},
    signal_vec::SignalVecExt,
};
use shared::domain::meta::MetadataResponse;
use std::rc::Rc;
use utils::events;

pub struct SummaryDom {}

//Latest updated doesn't reflect changes made while viewing at the same time, e.g. changing name while viewing summary page

impl SummaryDom {
    pub fn render(
        meta_state: Rc<MetaState>,
        image: Rc<MutableImage>,
        metadata: Rc<MetadataResponse>,
        categories: Rc<Vec<Rc<MutableCategory>>>,
    ) -> Dom {
        let state = Rc::new(State::new(meta_state, image, metadata, categories));

        let id = state.image.orig.id;

        let date_time_strings: Mutable<Option<DateTimeStrings>> = Mutable::new(None);

        html!("image-meta-section-summary", {
            .future(clone!(date_time_strings => async move {
                date_time_strings.set(Some(actions::load_date_time_strings(id).await));
            }))
            .future(clone!(state => async move {
                crate::images::meta::actions::load_ai_copies(state.meta.clone()).await;
            }))
            .child_signal(state.meta.ai_copies.signal_cloned().map(clone!(state => move |copies| {
                render_ai_copies(state.meta.clone(), copies?)
            })))
            .children(&mut [
                html!("div", {
                    .prop("slot", "category-report")
                    .children(state.categories.iter().map(|cat| {
                        render_report(state.image.categories.clone(), None, cat.clone())
                    }))
                }),
                html!("button-rect", {
                      .prop("kind", "text")
                      .prop("color", "blue")
                      .prop("weight", "medium")
                      .prop("slot", "edit-general")
                      .text(crate::strings::STR_EDIT)
                      .event(clone!(state => move |_evt:events::Click| {
                          state.meta.section.set(Section::General);
                      }))
                }),
                html!("button-rect", {
                      .prop("kind", "text")
                      .prop("color", "blue")
                      .prop("weight", "medium")
                      .prop("slot", "edit-categories")
                      .text(crate::strings::STR_EDIT)
                      .event(clone!(state => move |_evt:events::Click| {
                          state.meta.section.set(Section::Categories);
                      }))
                }),
                html!("title-ji", {
                    .prop("color", "black")
                    .prop("slot", "imagename")
                    .text_signal(state.image.name.signal_cloned())
                }),
                html!("title-ji", {
                    .prop("color", "black")
                    .prop("slot", "description")
                    .text_signal(state.image.description.signal_cloned())
                }),
                html!("div", {
                    .prop("slot", "style")
                    .children_signal_vec(
                        state.styles()
                            .map(|text| {
                                html!("title-ji", {
                                    .prop("color", "black")
                                    .text(&text)
                                })
                            })
                    )
                }),
                html!("div", {
                    .prop("slot", "age")
                    .children_signal_vec(
                        state.age_ranges()
                            .map(|text| {
                                html!("title-ji", {
                                    .prop("color", "black")
                                    .text(&text)
                                })
                            })
                    )
                }),
                html!("div", {
                    .prop("slot", "stream")
                    .children_signal_vec(
                        state.affiliations()
                            .map(|text| {
                                html!("title-ji", {
                                    .prop("color", "black")
                                    .text(&text)
                                })
                            })
                    )
                }),
                html!("div", {
                    .prop("slot", "tags")
                    .children_signal_vec(
                        state.tags()
                            .map(|text| {
                                html!("title-ji", {
                                    .prop("color", "black")
                                    .text(&text)
                                })
                            })
                    )
                }),

                html!("div", {
                    .prop("slot", "date-time")
                    .children_signal_vec(
                        date_time_strings.signal_cloned()
                            .map(|x| {
                                match x {
                                    Some(x) => {
                                        vec![
                                            html!("title-ji", {
                                                .prop("color", "black")
                                                .text(&format!("Created: {}", x.created))
                                            }),
                                            html!("title-ji", {
                                                .prop("color", "black")
                                                .text(&format!("Publish: {}", x.publish))
                                            }),
                                            html!("title-ji", {
                                                .prop("color", "black")
                                                .text(&format!("Updated: {}", x.updated))
                                            }),
                                        ]
                                    },
                                    None => Vec::new()
                                }
                            })
                            .to_signal_vec()
                    )
                }),
            ])
        })
    }
}

const STR_AI_SESSIONS: &str = "Copies being edited";
const STR_AI_SAVED: &str = "Saved as new images";
const STR_AI_CONTINUE: &str = "Continue editing";
const STR_AI_OPEN: &str = "Open";

fn format_date(date: chrono::DateTime<chrono::Utc>) -> String {
    date.with_timezone(&chrono::Local)
        .format("%b %-d, %Y %H:%M")
        .to_string()
}

/// "AI copies of this image": active sessions (Continue editing) and saved images (Open).
/// `None` (hidden) when both lists are empty.
fn render_ai_copies(
    meta: Rc<MetaState>,
    copies: shared::domain::image::ai_edit::ImageAiSessionListResponse,
) -> Option<Dom> {
    use utils::routes::{AdminRoute, Route};
    if copies.sessions.is_empty() && copies.derived_images.is_empty() {
        return None;
    }
    let mut sessions: Vec<Dom> = Vec::new();
    if !copies.sessions.is_empty() {
        sessions.push(html!("div", {
            .prop("slot", "sessions")
            .style("font-weight", "500")
            .text(STR_AI_SESSIONS)
        }));
    }
    for session in copies.sessions {
        // edited variations, like the workspace's footer (the API's count includes Source)
        let count = session.variation_count.saturating_sub(1);
        sessions.push(html!("div", {
            .prop("slot", "sessions")
            .children(&mut [
                html!("span", {
                    .text(&format!(
                        "{} · {} variation{}",
                        format_date(session.updated_at),
                        count,
                        if count == 1 { "" } else { "s" }
                    ))
                }),
                html!("button-rect", {
                    .prop("kind", "text")
                    .prop("color", "blue")
                    .text(STR_AI_CONTINUE)
                    .event(clone!(meta => move |_evt: events::Click| {
                        meta.session_id.set(Some(session.id));
                        meta.section.set(Section::AiEdit);
                    }))
                }),
            ])
        }));
    }
    let mut saved: Vec<Dom> = Vec::new();
    if !copies.derived_images.is_empty() {
        saved.push(html!("div", {
            .prop("slot", "saved")
            .style("font-weight", "500")
            .text(STR_AI_SAVED)
        }));
    }
    for image in copies.derived_images {
        saved.push(html!("div", {
            .prop("slot", "saved")
            .children(&mut [
                html!("span", {
                    .text(&format!(
                        "{} · {}{}",
                        if image.name.is_empty() { "(no name)" } else { &image.name },
                        format_date(image.created_at),
                        if image.publish_at.is_none() { " · unpublished" } else { "" }
                    ))
                }),
                html!("button-rect", {
                    .prop("kind", "text")
                    .prop("color", "blue")
                    .text(STR_AI_OPEN)
                    .event(move |_evt: events::Click| {
                        let route: String = Route::Admin(AdminRoute::ImageMeta(image.id, false)).into();
                        dominator::routing::go_to_url(&route);
                    })
                }),
            ])
        }));
    }
    Some(html!("image-ai-edit-copies", {
        .prop("slot", "ai-copies")
        .children(sessions)
        .children(saved)
    }))
}
