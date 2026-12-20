use super::state::*;
use dominator::{clone, html, Dom};
use shared::domain::module::body::{BodyExt, ModeExt, StepExt};
use std::rc::Rc;
use utils::prelude::*;

pub fn render<RawData, Mode, Step>(state: Rc<Choose<RawData, Mode, Step>>) -> Vec<Dom>
where
    RawData: BodyExt<Mode, Step> + 'static,
    Mode: ModeExt + 'static,
    Step: StepExt + 'static,
{
    vec![html!("choose-mode", {
        .prop("slot", "main")
        .prop("module", RawData::kind().as_str())
        .apply(|dom| match RawData::choose_mode_header() {
            Some(header) => dom.prop("header", header),
            None => dom,
        })
        .apply(|dom| match RawData::choose_mode_subtitle() {
            Some(subtitle) => dom.prop("subtitle", subtitle),
            None => dom,
        })
        .children(
            RawData::choose_mode_list()
                .into_iter()
                .map(|mode| {
                    html!("choose-mode-option", {
                        .prop("mode", mode.as_str_id())
                        .prop("label", mode.label())
                        .prop("module", RawData::kind().as_str())
                        .apply(|dom| match RawData::choose_mode_fallback_element() {
                            // shown by the option only while its image is missing
                            Some(tag) => dom.child(dominator::DomBuilder::<web_sys::HtmlElement>::new_html(tag)
                                .prop("mode", mode.as_str_id())
                                .into_dom()),
                            None => dom,
                        })
                        .event(clone!(state => move |_evt:events::Click| {
                            (state.on_mode_change) (mode);
                        }))
                    })
                })
                .collect::<Vec<Dom>>()
        )
    })]
}
