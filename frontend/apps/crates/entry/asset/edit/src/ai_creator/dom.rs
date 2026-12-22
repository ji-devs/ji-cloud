//! The chat page: header, chat card with its messages and widgets, and the brief panel.

use std::rc::Rc;

use components::page_header::{PageHeader, PageHeaderConfig, PageLinks};
use dominator::{clone, events, html, Dom};
use futures_signals::{
    map_ref,
    signal::{Signal, SignalExt},
    signal_vec::SignalVecExt,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use shared::domain::{
    ai_creator::ChatStep,
    jig::assess_review::{bodies::build_per_play, AssessReviewBrief, Difficulty},
    module::ModuleKind,
};
use utils::unwrap::UnwrapJiExt;
use wasm_bindgen::JsValue;

use super::{
    actions::{F_ACTIVITIES, F_AGE, F_COUNT, F_DIFFICULTY, F_LANGUAGE, F_SOURCES, F_TOPIC, F_TYPE},
    activity_label, offered_activities, AiCreator, Entry, EntryKind, SourceProblem, SourceStatus,
    Widget,
};

#[derive(Deserialize, Debug)]
pub struct TextDetail {
    pub text: String,
}
#[derive(Deserialize, Debug)]
pub struct ChipDetail {
    pub index: usize,
    pub label: String,
}
#[derive(Deserialize, Debug)]
pub struct NumberDetail {
    pub value: u8,
}
#[derive(Deserialize, Debug)]
pub struct UrlDetail {
    pub url: String,
}
#[derive(Deserialize, Debug)]
pub struct KindDetail {
    pub kind: String,
}
#[derive(Deserialize, Debug)]
pub struct EditDetail {
    pub field: String,
    pub value: Value,
}

dominator_helpers::make_custom_event_serde!("chat-send", ChatSend, TextDetail);
dominator_helpers::make_custom_event_serde!("chip", ChipClick, ChipDetail);
dominator_helpers::make_custom_event_serde!("number", NumberPicked, NumberDetail);
dominator_helpers::make_custom_event_serde!("add-link", AddLink, UrlDetail);
dominator_helpers::make_custom_event_serde!("toggle", ToggleTile, KindDetail);
dominator_helpers::make_custom_event_serde!("brief-edit", BriefEdit, EditDetail);
dominator_helpers::make_custom_event!(ChatAttach, "chat-attach");
dominator_helpers::make_custom_event!(PickType, "pick-type");
dominator_helpers::make_custom_event!(PickSuggestion, "pick");
dominator_helpers::make_custom_event!(PickDocument, "pick-document");
dominator_helpers::make_custom_event!(SkipSources, "skip-sources");
dominator_helpers::make_custom_event!(UseSources, "use-sources");
dominator_helpers::make_custom_event!(UseActivities, "use-activities");
dominator_helpers::make_custom_event!(BuildClicked, "build");

fn js<T: Serialize>(value: &T) -> wasm_bindgen::JsValue {
    value
        .serialize(&serde_wasm_bindgen::Serializer::json_compatible())
        .unwrap_ji()
}

pub fn render(state: Rc<AiCreator>) -> Dom {
    state.init();
    html!("ai-creator-page", {
        .child(PageHeader::new(PageHeaderConfig {
            slot: Some("header"),
            active_page: Some(PageLinks::Create),
            ..Default::default()
        }).render())
        .child(render_chat(state.clone()))
        .child(render_brief(state))
    })
}

fn subtitle(step: ChatStep, missing: usize) -> String {
    match step {
        ChatStep::Type => "Start here: pick the kind of JIG".into(),
        ChatStep::Start => "Assess & Review · suggestions for this week".into(),
        ChatStep::Sources => "Assess & Review · optional: add your material".into(),
        ChatStep::Ready => "Assess & Review · ready to build".into(),
        _ if missing == 1 => "Assess & Review · 1 thing left".into(),
        _ => format!("Assess & Review · {missing} things left"),
    }
}

fn render_chat(state: Rc<AiCreator>) -> Dom {
    html!("ai-creator-chat", {
        .prop("slot", "chat")
        .prop_signal("subtitle", map_ref! {
            let step = state.step.signal(),
            let missing = state.missing.signal_ref(|m| m.len()) => subtitle(*step, *missing)
        })
        .prop_signal("pending", state.pending.signal())
        .prop_signal("language", state.brief.signal_ref(|b| b.language.clone()))
        .event(clone!(state => move |e: ChatSend| {
            let text = e.data().text;
            state.send(&text, true, true);
        }))
        .event(clone!(state => move |_: ChatAttach| {
            // the paperclip opens the upload card
            state.push_ai("", Some(Widget::Upload));
        }))
        .children_signal_vec(state.entries.signal_vec_cloned().map(clone!(state => move |entry| {
            render_entry(state.clone(), entry)
        })))
        .child_signal(state.pending.signal().map(|pending| {
            pending.then(|| html!("ai-creator-message", {
                .prop("slot", "messages")
                .prop("sender", "ai")
                .prop("typing", true)
            }))
        }))
    })
}

fn render_entry(state: Rc<AiCreator>, entry: Rc<Entry>) -> Dom {
    match &entry.kind {
        EntryKind::Divider(label) => html!("ai-creator-divider", {
            .prop("slot", "messages")
            .prop("label", label)
        }),
        EntryKind::User { text, file } => html!("ai-creator-message", {
            .prop("slot", "messages")
            .prop("sender", "user")
            .prop("text", text)
            .apply_if(file.is_some(), |dom| {
                let (name, error) = file.clone().unwrap_ji();
                dom.child(html!("ai-creator-file-chip", {
                    .prop("name", name)
                    .prop("error", error.unwrap_or_default())
                }))
            })
        }),
        EntryKind::Ai { text, widget } => {
            let id = entry.id;
            let widget = widget.clone();
            html!("ai-creator-message", {
                .prop("slot", "messages")
                .prop("sender", "ai")
                .prop("text", text)
                .child_signal(state.active.signal().map(clone!(state, widget => move |active| {
                    let widget = widget.clone()?;
                    // only the latest message's widgets are live; the plan stays shown
                    (active == id || widget == Widget::Plan).then(|| render_widget(state.clone(), widget))
                })))
            })
        }
    }
}

fn chips(chips: Vec<Value>) -> wasm_bindgen::JsValue {
    js(&chips)
}

fn render_chips(labels: Vec<Value>, on_chip: impl Fn(usize, String) + 'static) -> Dom {
    html!("ai-creator-chips", {
        .prop("chips", chips(labels))
        .event(move |e: ChipClick| {
            let data = e.data();
            on_chip(data.index, data.label);
        })
    })
}

fn render_widget(state: Rc<AiCreator>, widget: Widget) -> Dom {
    match widget {
        Widget::TypeCards => html!("ai-creator-type-cards", {
            .event(clone!(state => move |_: PickType| state.pick_type()))
        }),
        Widget::Suggestions => render_suggestions(state),
        Widget::AgeChips => html!("empty-fragment", {
            .child_signal(state.age_ranges.signal_cloned().map(clone!(state => move |ranges| {
                let labels: Vec<Value> = ranges.iter().map(|(_, name)| json!({ "label": name })).collect();
                Some(render_chips(labels, clone!(state => move |index, label| {
                    if let Some((id, _)) = state.age_ranges.lock_ref().get(index).cloned() {
                        state.pick_age(id, &label);
                    }
                })))
            })))
        }),
        Widget::Upload => html!("ai-creator-upload", {
            .prop_signal("sources", state.sources.signal_vec_cloned()
                .map_signal(|source| {
                    let name = source.name.clone();
                    (map_ref! {
                        let meta = source.meta.signal_cloned(),
                        let status = source.status.signal(),
                        let error = source.error.signal_cloned() => (meta.clone(), *status, error.clone())
                    })
                    .map(move |(meta, status, error)| json!({
                        "name": name,
                        "meta": meta,
                        "status": match status {
                            SourceStatus::Uploading => "uploading",
                            SourceStatus::Reading => "reading",
                            SourceStatus::Read => "read",
                            SourceStatus::Error => "error",
                        },
                        "error": error,
                    }))
                })
                .to_signal_cloned()
                .map(|rows| js(&rows)))
            .prop_signal("dragging", state.dragging.signal())
            .event(clone!(state => move |_: PickDocument| state.pick_document()))
            .event(clone!(state => move |e: AddLink| state.add_link(e.data().url)))
            .event(clone!(state => move |_: SkipSources| {
                state.sources_done("I don't have anything — write it all for me", false);
            }))
            .event(clone!(state => move |_: UseSources| {
                let n = state.sources.lock_ref().iter().filter(|s| s.status.get() == SourceStatus::Read).count();
                state.sources_done(&format!("Use these {n}"), true);
            }))
            .event_with_options(&dominator::EventOptions::preventable(), clone!(state => move |e: events::DragOver| {
                e.prevent_default();
                state.dragging.set_neq(true);
            }))
            .event(clone!(state => move |_: events::DragLeave| state.dragging.set_neq(false)))
            .event_with_options(&dominator::EventOptions::preventable(), clone!(state => move |e: events::Drop| {
                e.prevent_default();
                state.dragging.set_neq(false);
                if let Some(file) = e.data_transfer().and_then(|dt| dt.files()).and_then(|files| files.get(0)) {
                    state.add_file(file);
                }
            }))
        }),
        Widget::CountChips => {
            let selected = state.brief.lock_ref().question_count;
            let labels = vec![
                json!({ "label": "20", "selected": selected == Some(20) }),
                json!({ "label": "30", "selected": selected == Some(30) }),
                json!({ "label": "50", "selected": selected == Some(50) }),
                json!({ "label": "Other number", "number": true }),
            ];
            html!("ai-creator-chips", {
                .prop("chips", chips(labels))
                .event(clone!(state => move |e: ChipClick| {
                    if let Ok(count) = e.data().label.parse::<u8>() {
                        state.set_count(count);
                    }
                }))
                .event(clone!(state => move |e: NumberPicked| state.set_count(e.data().value)))
            })
        }
        Widget::Activities => html!("ai-creator-activities", {
            .prop_signal("tiles", state.tiles.signal_cloned().map(|ticked| {
                let tiles: Vec<Value> = offered_activities().into_iter().map(|kind| json!({
                    "kind": kind.as_str(),
                    "label": activity_label(kind),
                    "checked": ticked.contains(&kind),
                    "isNew": kind == ModuleKind::WordPuzzles,
                })).collect();
                js(&tiles)
            }))
            .prop_signal("summary", map_ref! {
                let tiles = state.tiles.signal_ref(|t| t.len()),
                let count = state.brief.signal_ref(|b| b.question_count.unwrap_or_default() as usize) => {
                    if *tiles == 0 {
                        "Pick at least one".to_owned()
                    } else {
                        format!("{tiles} activities · about {} questions each", count / tiles)
                    }
                }
            })
            .event(clone!(state => move |e: ToggleTile| {
                let kind = e.data().kind;
                if let Some(kind) = offered_activities().into_iter().find(|k| k.as_str() == kind) {
                    state.toggle_tile(kind);
                }
            }))
            .event(clone!(state => move |_: UseActivities| state.use_activities()))
        }),
        Widget::Plan => {
            let brief = state.brief.get_cloned();
            let count = brief.question_count.unwrap_or_default() as usize;
            let k = brief.activities.len();
            let activities: Vec<Value> = brief
                .activities
                .iter()
                .map(|kind| {
                    json!({
                        "kind": kind.as_str(),
                        "label": activity_label(*kind),
                        "perPlay": build_per_play(*kind, count, k, count),
                    })
                })
                .collect();
            let theme = state.theme_label();
            html!("ai-creator-plan", {
                .prop("count", count as u32)
                .prop("fromLesson", !brief.source_ids.is_empty())
                .prop("activities", js(&activities))
                .prop("themeId", theme.map_or("", |t| t.0))
                .prop("themeLabel", theme.map_or("", |t| t.1))
                .prop("topic", brief.topic_text())
            })
        }
        Widget::ReadyChips => {
            let count = state.brief.lock_ref().question_count.unwrap_or(20);
            let other = if count == 20 { 30 } else { 20 };
            let labels = vec![
                json!({ "label": "Build the JIG", "recommended": true }),
                json!({ "label": "Change the split" }),
                json!({ "label": format!("Make it {other} questions") }),
            ];
            render_chips(
                labels,
                clone!(state => move |index, _| match index {
                    0 => state.build(),
                    1 => state.change_split(),
                    _ => state.set_count(other),
                }),
            )
        }
        Widget::ShortLesson { n } => {
            let labels = vec![
                json!({ "label": format!("Make {n} (recommended)"), "recommended": true }),
                json!({ "label": "Let AI add more from general knowledge" }),
                json!({ "label": "Add another file" }),
            ];
            render_chips(
                labels,
                clone!(state => move |index, _| match index {
                    0 => state.set_count(n),
                    1 => state.allow_general_knowledge(),
                    _ => state.add_another_file(),
                }),
            )
        }
        Widget::SourceProblem(problem) => {
            let labels: Vec<&str> = match problem {
                SourceProblem::TooLarge => {
                    vec!["Upload another file", "Paste a link", "Write it all for me"]
                }
                SourceProblem::Unreadable => vec!["Upload another copy", "Write it all for me"],
                SourceProblem::UnreadableLink => vec!["Try another link", "Write it all for me"],
                SourceProblem::Unsupported => vec!["Upload another file", "Paste a link"],
            };
            let chips: Vec<Value> = labels
                .iter()
                .enumerate()
                .map(|(i, label)| json!({ "label": label, "recommended": i == 0 }))
                .collect();
            render_chips(
                chips,
                clone!(state => move |_, label| match label.as_str() {
                    "Upload another file" | "Upload another copy" => state.pick_document(),
                    "Write it all for me" => state.sources_done("Write it all for me", false),
                    _ => state.push_ai("", Some(Widget::Upload)),
                }),
            )
        }
        Widget::ModelChips(labels) => {
            let chips: Vec<Value> = labels
                .iter()
                .map(|label| json!({ "label": label }))
                .collect();
            render_chips(
                chips,
                clone!(state => move |_, label| state.send(&label, true, true)),
            )
        }
        Widget::Retry => render_chips(
            vec![json!({ "label": "Try again", "recommended": true })],
            clone!(state => move |_, _| state.retry()),
        ),
    }
}

fn render_suggestions(state: Rc<AiCreator>) -> Dom {
    html!("empty-fragment", {
        .child_signal(state.suggestions.signal_cloned().map(clone!(state => move |suggestions| {
            let suggestions = suggestions.unwrap_or_default();
            let mut children = Vec::new();
            if let Some(holiday) = suggestions.holiday.clone() {
                let kicker = if holiday.days_until == 7 {
                    "COMING UP · IN A WEEK".to_owned()
                } else {
                    format!("COMING UP · IN {} DAYS", holiday.days_until)
                };
                let label = format!("Make one on {}", holiday.name);
                children.push(html!("ai-creator-suggestion-card", {
                    .prop("icon", "calendar")
                    .prop("kicker", kicker)
                    .prop("name", &holiday.name)
                    .prop("sub", format!("Starts at sundown, {}", holiday.erev_date.format("%A %-d %B")))
                    .prop("button", &label)
                    .prop("primary", true)
                    .event(clone!(state => move |_: PickSuggestion| state.pick_topic(&holiday.name, &label)))
                }));
            }
            if let Some(parsha) = suggestions.parsha.clone() {
                let label = format!("Make one on {}", parsha.name);
                children.push(html!("ai-creator-suggestion-card", {
                    .prop("icon", "book")
                    .prop("kicker", "THIS WEEK'S PARSHA")
                    .prop("name", &parsha.name)
                    .prop("sub", format!("Read this Shabbat, {}", parsha.shabbat_date.format("%-d %B")))
                    .prop("button", &label)
                    .event(clone!(state => move |_: PickSuggestion| {
                        state.pick_topic(&format!("Parashat {}", parsha.name), &label)
                    }))
                }));
            }
            let mut labels = vec![json!({ "label": "Something else" })];
            if suggestions.next_parsha.is_some() {
                labels.push(json!({ "label": "Next week's parsha" }));
            }
            let next = suggestions.next_parsha.clone();
            children.push(render_chips(labels, clone!(state => move |index, label| {
                match (index, &next) {
                    (1, Some(next)) => state.pick_topic(&format!("Parashat {}", next.name), &label),
                    _ => state.something_else(),
                }
            })));
            Some(html!("div", {
                .style("display", "grid")
                .style("gap", "10px")
                .children(children)
            }))
        })))
    })
}

// ---- the brief panel ----

#[derive(Serialize)]
struct Row {
    field: &'static str,
    label: &'static str,
    required: bool,
    value: String,
    tag: Option<&'static str>,
    editor: &'static str,
    options: Vec<Value>,
    selected: Vec<String>,
}

fn rows(state: &AiCreator, brief: &AssessReviewBrief) -> Vec<Row> {
    let tags = state.tags.lock_ref();
    let tag = |field: &'static str| tags.get(field).copied();
    let type_row = Row {
        field: F_TYPE,
        label: "JIG type",
        required: true,
        value: brief
            .jig_type
            .as_ref()
            .map(|_| "Assess & Review".to_owned())
            .unwrap_or_default(),
        tag: tag(F_TYPE),
        editor: "none",
        options: vec![],
        selected: vec![],
    };
    if brief.jig_type.is_none() {
        return vec![type_row];
    }
    let ages = state.age_ranges.lock_ref();
    let age_names: Vec<String> = brief
        .age_ranges
        .iter()
        .filter_map(|id| ages.iter().find(|(a, _)| a == id).map(|(_, n)| n.clone()))
        .collect();
    let activity_value = |kind: ModuleKind| {
        serde_json::to_value(kind)
            .ok()
            .and_then(|v| v.as_str().map(str::to_owned))
            .unwrap_or_default()
    };
    let sources_value = if !brief.sources.is_empty() {
        brief
            .sources
            .iter()
            .map(|s| s.name.clone())
            .collect::<Vec<_>>()
            .join(", ")
    } else if brief.sources_done {
        "None — written by AI".to_owned()
    } else {
        String::new()
    };
    vec![
        type_row,
        Row {
            field: F_TOPIC,
            label: "Topic",
            required: true,
            value: brief.topic_text(),
            tag: tag(F_TOPIC),
            editor: "text",
            options: vec![],
            selected: vec![],
        },
        Row {
            field: F_AGE,
            label: "Age group",
            required: true,
            value: age_names.join(", "),
            tag: tag(F_AGE),
            editor: "ages",
            options: ages
                .iter()
                .map(|(id, name)| json!({ "value": id.0.to_string(), "label": name }))
                .collect(),
            selected: brief.age_ranges.iter().map(|id| id.0.to_string()).collect(),
        },
        Row {
            field: F_SOURCES,
            label: "Source material",
            required: false,
            value: sources_value,
            tag: tag(F_SOURCES),
            editor: "none",
            options: vec![],
            selected: vec![],
        },
        Row {
            field: F_COUNT,
            label: "Number of questions",
            required: true,
            value: brief
                .question_count
                .map(|c| c.to_string())
                .unwrap_or_default(),
            tag: tag(F_COUNT),
            editor: "number",
            options: vec![],
            selected: vec![],
        },
        Row {
            field: F_ACTIVITIES,
            label: "Activities",
            required: true,
            value: brief
                .activities
                .iter()
                .map(|k| activity_label(*k))
                .collect::<Vec<_>>()
                .join(", "),
            tag: tag(F_ACTIVITIES),
            editor: "activities",
            options: offered_activities()
                .into_iter()
                .map(|k| json!({ "value": activity_value(k), "label": activity_label(k) }))
                .collect(),
            selected: brief
                .activities
                .iter()
                .map(|k| activity_value(*k))
                .collect(),
        },
        Row {
            field: F_DIFFICULTY,
            label: "Difficulty",
            required: false,
            value: brief
                .difficulty
                .map(|d| d.label().to_owned())
                .unwrap_or_default(),
            tag: tag(F_DIFFICULTY),
            editor: "difficulty",
            options: [Difficulty::Easy, Difficulty::Medium, Difficulty::Hard]
                .iter()
                .map(|d| json!({ "value": d.label(), "label": d.label() }))
                .collect(),
            selected: brief
                .difficulty
                .map(|d| vec![d.label().to_owned()])
                .unwrap_or_default(),
        },
        Row {
            field: F_LANGUAGE,
            label: "Language",
            required: false,
            value: if brief.language == "he" {
                "Hebrew".into()
            } else {
                "English".into()
            },
            tag: Some(tag(F_LANGUAGE).unwrap_or("default")),
            editor: "language",
            options: vec![
                json!({ "value": "en", "label": "English" }),
                json!({ "value": "he", "label": "Hebrew" }),
            ],
            selected: vec![brief.language.clone()],
        },
    ]
}

fn brief_signal(state: &Rc<AiCreator>) -> impl Signal<Item = (AssessReviewBrief, usize)> {
    map_ref! {
        let brief = state.brief.signal_cloned(),
        let _tags = state.tags.signal_ref(|t| t.len()),
        let ages = state.age_ranges.signal_ref(|a| a.len()) => (brief.clone(), *ages)
    }
}

fn render_brief(state: Rc<AiCreator>) -> Dom {
    html!("ai-creator-brief", {
        .prop("slot", "brief")
        .prop_signal("heading", state.brief.signal_ref(|b| {
            if b.jig_type.is_some() { "Assess & Review brief" } else { "Your brief" }
        }))
        .prop_signal("note", state.brief.signal_ref(|b| {
            if b.jig_type.is_none() {
                "The rest of the brief depends on the kind of JIG. Pick one to see what's needed."
            } else {
                ""
            }
        }))
        .prop_signal("bannerKind", map_ref! {
            let brief = state.brief.signal_ref(|b| b.jig_type.is_some()),
            let missing = state.missing.signal_ref(|m| m.is_empty()) => {
                match (*brief, *missing) {
                    (false, _) => "",
                    (true, true) => "ok",
                    (true, false) => "missing",
                }
            }
        })
        .prop_signal("bannerText", state.missing.signal_ref(|missing| {
            if missing.is_empty() {
                "Everything needed is here".to_owned()
            } else {
                format!("Still missing: {}", missing.iter().map(|f| f.label()).collect::<Vec<_>>().join(", "))
            }
        }))
        .prop_signal("rows", brief_signal(&state).map(clone!(state => move |(brief, _)| js(&rows(&state, &brief)))))
        .prop_signal("ready", state.missing.signal_ref(|m| m.is_empty()))
        // no edits while a turn is out: its answer would overwrite them
        .prop_signal("busy", map_ref! {
            let building = state.building.signal(),
            let pending = state.pending.signal() => *building || *pending
        })
        .prop_signal("buttonLabel", map_ref! {
            let brief = state.brief.signal_cloned(),
            let missing = state.missing.signal_ref(|m| m.len()) => {
                if brief.jig_type.is_none() {
                    "Pick a JIG type to start".to_owned()
                } else if *missing > 0 {
                    format!("Build JIG · {missing} more to answer")
                } else {
                    format!(
                        "✦ Build JIG · {} questions, {} activities",
                        brief.question_count.unwrap_or_default(),
                        brief.activities.len()
                    )
                }
            }
        })
        .event(clone!(state => move |e: BriefEdit| {
            let data = e.data();
            state.edit_brief(&data.field, data.value);
        }))
        .event(clone!(state => move |_: BuildClicked| state.build()))
    })
}
