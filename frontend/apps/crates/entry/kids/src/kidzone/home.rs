//! The page of a signed-in student.

use std::rc::Rc;

use components::kidzone::art;
use dominator::{clone, events, html, Dom};
use shared::domain::student::StudentMe;

use super::{dom::wordmark, state::KidZone};

impl KidZone {
    pub(super) fn render_home(self: &Rc<Self>, me: &Rc<StudentMe>) -> Dom {
        let state = self;
        html!("main", {
            .class("zone")
            .global_event(clone!(state => move |_: events::PointerDown| {
                state.last_active.set(js_sys::Date::now());
            }))
            .global_event(clone!(state => move |_: events::KeyDown| {
                state.last_active.set(js_sys::Date::now());
            }))
            .child(html!("header", {
                .class("wide")
                .class("top")
                .child(wordmark())
                .child(html!("span", {
                    .class("class-name")
                    .attr("dir", "auto")
                    .text(&me.class_name)
                }))
                .child(html!("div", {
                    .class("hi")
                    .child(html!("img", {
                        .attr("alt", "")
                        .attr("src", &art::character_url(me.character))
                    }))
                    .child(html!("h1", {
                        .attr("tabindex", "-1")
                        .text("Hi ")
                        .child(html!("bdi", {
                            .text(&me.name)
                        }))
                    }))
                    .child(html!("button", {
                        .attr("type", "button")
                        .text("Sign out")
                        .event(clone!(state => move |_: events::Click| {
                            state.sign_out();
                        }))
                    }))
                }))
            }))
        })
    }
}
