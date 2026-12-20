//! Step 3 (Settings) sidebar: play settings and instructions.

use super::state::Sidebar;
use crate::{base::state::Base, strings::*};
use components::{
    instructions::editor::{
        callbacks::Callbacks as InstructionsEditorCallbacks,
        dom::render as render_instructions,
        state::{InstructionsType, State as InstructionsEditorState},
    },
    tabs::{MenuTab, MenuTabKind},
};
use dominator::{clone, html, Dom};
use futures_signals::signal::{Mutable, SignalExt};
use shared::domain::module::body::tracing::{Attempts, OutOfOrder, PlaySettings, Strictness};
use std::rc::Rc;
use tracing_common::events::TracingAction;
use utils::events;

#[derive(Clone)]
enum Tab {
    Settings,
    Instructions(Rc<InstructionsEditorState>),
}

impl Tab {
    fn new(base: &Rc<Base>, kind: MenuTabKind) -> Self {
        match kind {
            MenuTabKind::Instructions => {
                let callbacks = InstructionsEditorCallbacks::new(
                    clone!(base => move |instructions, also_history| {
                        if also_history {
                            base.history.push_modify(|raw| {
                                if let Some(content) = raw.content.as_mut() {
                                    content.base.instructions = instructions;
                                }
                            });
                        } else {
                            base.history.save_current_modify(|raw| {
                                if let Some(content) = raw.content.as_mut() {
                                    content.base.instructions = instructions;
                                }
                            });
                        }
                    }),
                );
                Self::Instructions(Rc::new(InstructionsEditorState::new(
                    base.instructions.clone(),
                    callbacks,
                    InstructionsType::Instructions,
                )))
            }
            _ => Self::Settings,
        }
    }

    fn kind(&self) -> MenuTabKind {
        match self {
            Self::Settings => MenuTabKind::PlaySettings,
            Self::Instructions(_) => MenuTabKind::Instructions,
        }
    }
}

pub fn render(sidebar: Rc<Sidebar>) -> Dom {
    let base = sidebar.base.clone();
    let tab = Mutable::new(Tab::Settings);

    base.continue_next_fn
        .set(Some(Rc::new(clone!(base, tab => move || {
            if tab.lock_ref().kind() == MenuTabKind::PlaySettings {
                tab.set(Tab::new(&base, MenuTabKind::Instructions));
                true
            } else {
                false
            }
        }))));

    html!("menu-tabs", {
        .future(tab.signal_ref(|tab| tab.kind()).dedupe().for_each(clone!(sidebar => move |kind| {
            sidebar.tab_kind.set(Some(kind));
            async move {}
        })))
        .children(&mut [
            render_tab(&base, &tab, MenuTabKind::PlaySettings),
            render_tab(&base, &tab, MenuTabKind::Instructions),
            html!("module-sidebar-body", {
                .prop("slot", "body")
                .style("overflow", "inherit")
                .child_signal(tab.signal_cloned().map(clone!(base => move |tab| {
                    Some(match tab {
                        Tab::Settings => render_settings(base.clone()),
                        Tab::Instructions(state) => render_instructions(state),
                    })
                })))
            }),
        ])
    })
}

fn render_tab(base: &Rc<Base>, tab: &Mutable<Tab>, kind: MenuTabKind) -> Dom {
    MenuTab::render(
        MenuTab::new(
            kind,
            false,
            true,
            clone!(tab => move || tab.signal_ref(move |curr| curr.kind() == kind)),
            clone!(base, tab => move || tab.set(Tab::new(&base, kind))),
        ),
        Some("tabs"),
    )
}

fn update(base: &Rc<Base>, f: impl FnOnce(&mut PlaySettings)) {
    let mut settings = base.play_settings.get_cloned();
    f(&mut settings);
    base.play_settings.set(settings);
    base.save();
}

fn render_settings(base: Rc<Base>) -> Dom {
    html!("tracing-settings", {
        .prop_signal("passing", base.play_settings.signal_ref(|s| s.passing_score as f64))
        .prop_signal("strictness", base.play_settings.signal_ref(|s| match s.strictness {
            Strictness::Gentle => "gentle",
            Strictness::Medium => "medium",
            Strictness::Strict => "strict",
        }))
        .prop_signal("attempts", base.play_settings.signal_ref(|s| match s.attempts {
            Attempts::Unlimited => "unlimited".to_string(),
            Attempts::Limited(n) => n.to_string(),
        }))
        .prop_signal("outOfOrder", base.play_settings.signal_ref(|s| match s.out_of_order {
            OutOfOrder::StopAndShowStart => "stop",
            OutOfOrder::ContinueLosePoints => "continue",
        }))
        .prop_signal("showStart", base.play_settings.signal_ref(|s| s.show_start))
        .prop_signal("showScore", base.play_settings.signal_ref(|s| s.show_score))
        .prop_signal("studentPicksColor", base.play_settings.signal_ref(|s| s.student_picks_color))
        .prop_signal("unlockCursors", base.play_settings.signal_ref(|s| s.unlock_cursors))
        .event(clone!(base => move |evt: TracingAction| {
            let action = evt.data();
            let value = action.value.clone().unwrap_or_default();
            match action.kind.as_str() {
                "passing" => {
                    if let Some(n) = action.number {
                        let n = ((n / 5.0).round() * 5.0).clamp(0.0, 100.0) as u8;
                        update(&base, |s| s.passing_score = n);
                    }
                }
                "strictness" => update(&base, |s| s.strictness = match value.as_str() {
                    "gentle" => Strictness::Gentle,
                    "strict" => Strictness::Strict,
                    _ => Strictness::Medium,
                }),
                "attempts" => update(&base, |s| s.attempts = match value.parse::<u8>() {
                    Ok(n) => Attempts::Limited(n),
                    Err(_) => Attempts::Unlimited,
                }),
                "out-of-order" => update(&base, |s| s.out_of_order = if value == "continue" {
                    OutOfOrder::ContinueLosePoints
                } else {
                    OutOfOrder::StopAndShowStart
                }),
                "toggle" => {
                    let flag = action.flag.unwrap_or(false);
                    update(&base, |s| match value.as_str() {
                        "show_start" => s.show_start = flag,
                        "show_score" => s.show_score = flag,
                        "student_picks_color" => s.student_picks_color = flag,
                        "unlock_cursors" => s.unlock_cursors = flag,
                        _ => {}
                    });
                }
                _ => {}
            }
        }))
        .child(html!("button-rect", {
            .prop("kind", "outline")
            .prop("color", "blue")
            .text(STR_TRY_IT)
            .event(clone!(base => move |_: events::Click| base.go_to_preview()))
        }))
    })
}
