use std::rc::Rc;

use dominator::{clone, html, with_node, Dom, DomBuilder};
use futures_signals::signal::{Signal, SignalExt};
use shared::domain::admin::{
    jig_language_to_google, SearchSettingsResponse, CONTENT_TRANSLATION_USD_PER_MILLION_CHARS,
};
use utils::{
    component::Component,
    events,
    languages::{Language, JIG_LANGUAGES},
};
use web_sys::{HtmlInputElement, ShadowRoot};

use super::{
    actions::{chars_cost_usd, format_count, format_usd, parse_char_budget},
    SearchSettings,
};

const STR_TITLE: &str = "Search settings";
const STR_TRANSLATION_HEADING: &str = "Activity-text translation";
const STR_TRANSLATION_WARNING: &str = "When this is on, the text inside published activities is sent to Google Translate so that JIGs can be found by searching in other languages. Google charges for every character sent, so this spends money, up to the character budget below. Nothing is sent while it is off.";
const STR_LANGUAGES_HEADING: &str = "Target languages";
const STR_LANGUAGES_HINT: &str =
    "Activity text is translated into each language that is checked here.";
const STR_BUDGET_HEADING: &str = "Character budget";
const STR_BUDGET_LABEL: &str = "Maximum characters to send to Google Translate";
const STR_RESET: &str = "Reset characters used";
const STR_ESTIMATE_HEADING: &str = "Estimate";
const STR_ESTIMATE_HINT: &str =
    "What translating the activity text that isn't translated yet would cost, for the saved languages.";
const STR_SAVE: &str = "Save";
const STR_SAVING: &str = "Saving…";
const STR_LOADING: &str = "Loading…";

const STR_CONFIRM_ENABLE_TITLE: &str = "Switch on activity-text translation?";
const STR_CONFIRM_ENABLE_CONTENT: &str = "Activity text of published JIGs will be sent to Google Translate, which costs money, up to the character budget. It starts once you save.";
const STR_CONFIRM_ENABLE: &str = "Switch on";
const STR_CONFIRM_RESET_TITLE: &str = "Reset characters used?";
const STR_CONFIRM_RESET_CONTENT: &str = "The count of characters sent to Google Translate goes back to zero, so the full character budget can be spent again.";
const STR_CONFIRM_RESET: &str = "Reset";
const STR_CANCEL: &str = "Cancel";

impl Component<SearchSettings> for Rc<SearchSettings> {
    fn styles() -> &'static str {
        include_str!("./styles.css")
    }

    fn dom(&self, dom: DomBuilder<ShadowRoot>) -> DomBuilder<ShadowRoot> {
        let state = self;
        state.load();

        dom.child(html!("div", {
            .class("main")
            .child(html!("h1", {
                .text(STR_TITLE)
            }))
            .child_signal(state.load_error.signal_cloned().map(|err| {
                err.map(|err| html!("p", {
                    .class("error")
                    .text(&err)
                }))
            }))
            .child_signal(state.loaded.signal_ref(|loaded| loaded.is_some()).map(clone!(state => move |loaded| {
                Some(match loaded {
                    true => state.render_form(),
                    false => html!("p", {
                        .visible_signal(state.load_error.signal_ref(|err| err.is_none()))
                        .text(STR_LOADING)
                    }),
                })
            })))
        }))
        .child_signal(state.confirm_enable.signal().map(clone!(state => move |show| {
            show.then(|| html!("modal-confirm", {
                .prop("dangerous", true)
                .prop("title", STR_CONFIRM_ENABLE_TITLE)
                .prop("content", STR_CONFIRM_ENABLE_CONTENT)
                .prop("cancel_text", STR_CANCEL)
                .prop("confirm_text", STR_CONFIRM_ENABLE)
                .event(clone!(state => move |_: events::CustomCancel| {
                    state.confirm_enable.set(false);
                    state.enabled.set(false);
                }))
                .event(clone!(state => move |_: events::CustomConfirm| {
                    state.confirm_enable.set(false);
                    state.enabled.set(true);
                }))
            }))
        })))
        .child_signal(state.confirm_reset.signal().map(clone!(state => move |show| {
            show.then(|| html!("modal-confirm", {
                .prop("dangerous", true)
                .prop("title", STR_CONFIRM_RESET_TITLE)
                .prop("content", STR_CONFIRM_RESET_CONTENT)
                .prop("cancel_text", STR_CANCEL)
                .prop("confirm_text", STR_CONFIRM_RESET)
                .event(clone!(state => move |_: events::CustomCancel| {
                    state.confirm_reset.set(false);
                }))
                .event(clone!(state => move |_: events::CustomConfirm| {
                    state.confirm_reset.set(false);
                    state.reset_chars_used();
                }))
            }))
        })))
    }
}

impl SearchSettings {
    fn render_form(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("div", {
            .style("display", "contents")
            .child(state.render_translation())
            .child(state.render_languages())
            .child(state.render_budget())
            .child(state.render_estimate())
            .child_signal(state.save_error.signal_cloned().map(|err| {
                err.map(|err| html!("p", {
                    .class("error")
                    .text(&err)
                }))
            }))
            .child(html!("div", {
                .class("actions")
                .child(html!("button-rect", {
                    .prop("kind", "filled")
                    .prop("color", "blue")
                    .prop_signal("disabled", state.saving.signal())
                    .text_signal(state.saving.signal().map(|saving| {
                        if saving { STR_SAVING } else { STR_SAVE }
                    }))
                    .event(clone!(state => move |_: events::Click| {
                        state.save();
                    }))
                }))
            }))
        })
    }

    fn render_translation(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("section", {
            .child(html!("h2", {
                .text(STR_TRANSLATION_HEADING)
            }))
            .child(html!("p", {
                .class("warning")
                .text(STR_TRANSLATION_WARNING)
            }))
            .child(html!("div", {
                .class("switch-row")
                // The switch is rebuilt on every change of `enabled` (even to
                // the same value): its inner checkbox doesn't follow the
                // `enabled` property back once clicked, and a cancelled
                // "switch on" must show it off again.
                .child_signal(state.enabled.signal().map(clone!(state => move |enabled| {
                    Some(html!("input-switch", {
                        .prop("enabled", enabled)
                        .event(clone!(state => move |evt: events::CustomToggle| {
                            if evt.value() {
                                // Switching on spends money: ask first, and
                                // keep it off until confirmed.
                                state.enabled.set(false);
                                state.confirm_enable.set(true);
                            } else {
                                state.enabled.set(false);
                            }
                        }))
                    }))
                })))
                .child(html!("span", {
                    .text_signal(state.enabled.signal().map(|enabled| {
                        if enabled { "On" } else { "Off" }
                    }))
                }))
            }))
            .child(html!("p", {
                .class("hint")
                .text_signal(state.saved_signal(|saved| {
                    match saved.content_translation_enabled {
                        true => "Saved setting: on".to_string(),
                        false => "Saved setting: off".to_string(),
                    }
                }))
            }))
        })
    }

    fn render_languages(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("section", {
            .child(html!("h2", {
                .text(STR_LANGUAGES_HEADING)
            }))
            .child(html!("p", {
                .class("hint")
                .text(STR_LANGUAGES_HINT)
            }))
            .child(html!("div", {
                .class("languages")
                .children(JIG_LANGUAGES.iter().map(|language| {
                    let jig_code = language.0;
                    let google_code = jig_language_to_google(jig_code);
                    html!("input-checkbox", {
                        .prop("label", Language::code_to_display_name(jig_code))
                        .prop_signal("checked", state.languages.signal_ref(move |languages| {
                            languages.contains(google_code)
                        }))
                        .event(clone!(state => move |evt: events::CustomToggle| {
                            let mut languages = state.languages.lock_mut();
                            if evt.value() {
                                languages.insert(google_code.to_string());
                            } else {
                                languages.remove(google_code);
                            }
                        }))
                    })
                }))
            }))
        })
    }

    fn render_budget(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("section", {
            .child(html!("h2", {
                .text(STR_BUDGET_HEADING)
            }))
            .child(html!("input-wrapper", {
                .prop("label", STR_BUDGET_LABEL)
                .child(html!("input" => HtmlInputElement, {
                    .prop("type", "text")
                    .attr("inputmode", "numeric")
                    .prop_signal("value", state.char_budget.signal_cloned())
                    .with_node!(input => {
                        .event(clone!(state => move |_: events::Input| {
                            state.char_budget.set_neq(input.value());
                        }))
                    })
                }))
            }))
            .child(html!("p", {
                .class("hint")
                .text_signal(state.char_budget.signal_ref(|budget| {
                    match parse_char_budget(budget) {
                        Ok(budget) => format!(
                            "{} characters, about {} at ${} per million characters",
                            format_count(budget),
                            format_usd(chars_cost_usd(budget)),
                            CONTENT_TRANSLATION_USD_PER_MILLION_CHARS,
                        ),
                        Err(err) => err,
                    }
                }))
            }))
            .child(html!("p", {
                .text_signal(state.saved_signal(|saved| {
                    let used = saved.content_translation_chars_used;
                    let budget = saved.content_translation_char_budget;
                    let percent = if budget > 0 {
                        format!(" ({:.1}%)", used as f64 / budget as f64 * 100.0)
                    } else {
                        String::new()
                    };
                    format!(
                        "Characters used so far: {} of {}{} — {} spent",
                        format_count(used),
                        format_count(budget),
                        percent,
                        format_usd(chars_cost_usd(used)),
                    )
                }))
            }))
            .child(html!("button-rect", {
                .prop("kind", "outline")
                .prop("color", "blue")
                .prop("size", "small")
                .prop_signal("disabled", state.saving.signal())
                .text(STR_RESET)
                .event(clone!(state => move |_: events::Click| {
                    state.confirm_reset.set(true);
                }))
            }))
        })
    }

    fn render_estimate(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("section", {
            .child(html!("h2", {
                .text(STR_ESTIMATE_HEADING)
            }))
            .child(html!("p", {
                .class("hint")
                .text(STR_ESTIMATE_HINT)
            }))
            .child(html!("dl", {
                .class("stats")
                .child(html!("dt", { .text("JIGs left to translate") }))
                .child(html!("dd", {
                    .text_signal(state.saved_signal(|saved| format_count(saved.estimate.jig_count)))
                }))
                .child(html!("dt", { .text("Characters") }))
                .child(html!("dd", {
                    .text_signal(state.saved_signal(|saved| format_count(saved.estimate.chars)))
                }))
                .child(html!("dt", { .text("Estimated cost") }))
                .child(html!("dd", {
                    .text_signal(state.saved_signal(|saved| format_usd(saved.estimate.cost_usd)))
                }))
            }))
        })
    }

    /// A text from the settings last returned by the server.
    fn saved_signal(
        &self,
        f: impl Fn(&SearchSettingsResponse) -> String + 'static,
    ) -> impl Signal<Item = String> {
        self.loaded
            .signal_ref(move |loaded| loaded.as_ref().map(&f).unwrap_or_default())
    }
}
