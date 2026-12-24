use std::rc::Rc;

use components::kidzone::art;
use dominator::{clone, events, html, with_node, Dom, DomBuilder};
use futures_signals::signal::{Signal, SignalExt};
use shared::domain::student::StudentAtDoor;
use utils::component::Component;
use web_sys::{HtmlElement, HtmlInputElement, ShadowRoot};

use super::{
    actions::{CODE_DIGITS, PASSWORD_DIGITS},
    aloud::said,
    state::{Door, KidZone, Screen},
};

/// Rings around the characters. There are five characters, so students who share one get
/// different rings.
const RINGS: [&str; 6] = [
    "#ffffff", "#fd7076", "#fed657", "#387af4", "#7ac38f", "#5662a3",
];

/// Classes with more students than this get a search box
const SEARCH_FROM: usize = 8;

impl Component<KidZone> for Rc<KidZone> {
    fn styles() -> &'static str {
        include_str!("./styles.css")
    }

    fn dom(&self, dom: DomBuilder<ShadowRoot>) -> DomBuilder<ShadowRoot> {
        let state = self;
        dom.global_event(clone!(state => move |_: events::PointerDown| {
            state.last_active.set(js_sys::Date::now());
        }))
        .global_event(clone!(state => move |_: events::KeyDown| {
            state.last_active.set(js_sys::Date::now());
        }))
        .child_signal(state.screen.signal_cloned().map(clone!(state => move |screen| {
            Some(match screen {
                Screen::Loading => html!("main", {
                    .class("start")
                    .child(html!("progress"))
                }),
                Screen::Code => state.render_code(),
                Screen::Name(door) => state.render_names(&door),
                Screen::Password(door, student) => state.render_password(&door, &student),
                Screen::Home(home) => state.render_home(&home),
                Screen::Studio(studio) => studio.render(),
                Screen::Play(play) => play.render(clone!(state => move || state.resume())),
            })
        })))
        .child_signal(state.scanner.signal_cloned().map(clone!(state => move |scanner| {
            scanner.map(|scanner| scanner.render(clone!(state => move || state.scanner.set(None))))
        })))
    }
}

pub(super) fn icon(name: &str) -> Dom {
    html!("fa-icon", {
        .prop("icon", name)
        .attr("aria-hidden", "true")
    })
}

/// The Jigzi logo
pub(super) fn logo() -> Dom {
    html!("img", {
        .class("logo")
        .attr("alt", "Jigzi")
        .attr("src", &utils::path::ui("core/page-header/logo.svg"))
    })
}

/// The bar along the top of KidZone: whose it is, the class, and then `rest`.
pub(super) fn top_bar(class_name: Option<&str>, rest: Vec<Dom>) -> Dom {
    html!("header", {
        .class("bar")
        .child(html!("div", {
            .class("wide")
            .class("top")
            .child(logo())
            .child(html!("span", {
                .class("wordmark")
                .text("KidZone")
            }))
            .children(class_name.map(|name| html!("span", {
                .class("class-name")
                .attr("dir", "auto")
                .text(name)
            })))
            .children(rest)
        }))
    })
}

/// A heading that takes focus when its screen appears, so screen readers say where they are and
/// the keyboard starts from the top.
pub(super) fn heading(
    content: impl FnOnce(DomBuilder<HtmlElement>) -> DomBuilder<HtmlElement>,
) -> Dom {
    html!("h1" => HtmlElement, {
        .attr("tabindex", "-1")
        .after_inserted(|heading| {
            let _ = heading.focus();
        })
        .apply(content)
    })
}

impl KidZone {
    fn render_code(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("main", {
            .class("start")
            .child(logo())
            .child(said(heading(|dom| dom.text("Type in the code your teacher gave you")), clone!(state => move || {
                state.with_error("Type in the code your teacher gave you. Or scan your card.")
            })))
            .children(state.render_pad(CODE_DIGITS))
            .child(html!("button", {
                .class("button")
                .attr("type", "button")
                .prop_signal("disabled", state.busy.signal())
                .child(icon("fa-regular fa-qrcode"))
                .text("Scan my card")
                .event(clone!(state => move |_: events::Click| {
                    state.open_scanner();
                }))
            }))
            .child(html!("img", {
                .class("peek")
                .attr("alt", "")
                .attr("src", &art::image_url(include_bytes!("./art/peek.png"), "image/png"))
            }))
        })
    }

    fn render_names(self: &Rc<Self>, door: &Rc<Door>) -> Dom {
        let state = self;
        html!("main", {
            .class("zone")
            .child(top_bar(Some(&door.class.name), vec![html!("button", {
                .class("pill")
                .attr("type", "button")
                .child(icon("fa-solid fa-angle-left"))
                .text("Different code")
                .event(clone!(state => move |_: events::Click| {
                    state.show(Screen::Code);
                }))
            })]))
            .child(html!("div", {
                .class("wide")
                .child(html!("div", {
                    .class("welcome")
                    .child(heading(|dom| dom.text("Welcome!")))
                    .child(said(html!("p", {
                        .text("Find your name")
                    }), || "Find your name and tap it.".to_owned()))
                    .apply_if(door.class.students.len() > SEARCH_FROM, |dom| dom.child(html!("label", {
                        .class("search")
                        .child(html!("input" => HtmlInputElement, {
                            .with_node!(input => {
                                .attr("type", "search")
                                .attr("dir", "auto")
                                .attr("placeholder", "Search")
                                .attr("aria-label", "Find your name")
                                .event(clone!(door => move |_: events::Input| {
                                    door.search.set(input.value().trim().to_lowercase());
                                }))
                            })
                        }))
                        .child(icon("fa-regular fa-magnifying-glass"))
                    })))
                }))
                .child_signal(door.search.signal_cloned().map(clone!(state, door => move |search| {
                    Some(state.render_name_list(&door, &search))
                })))
            }))
        })
    }

    fn render_name_list(self: &Rc<Self>, door: &Rc<Door>, search: &str) -> Dom {
        let state = self;
        let found: Vec<Dom> = door
            .class
            .students
            .iter()
            .enumerate()
            .filter(|(_, student)| student.name.to_lowercase().contains(search))
            .map(|(index, student)| {
                html!("li", {
                    .child(html!("button", {
                        .class("student")
                        .attr("type", "button")
                        .child(portrait(index, student))
                        .child(html!("bdi", {
                            .text(&student.name)
                        }))
                        .event(clone!(state, door, student => move |_: events::Click| {
                            state.choose(&door, &student);
                        }))
                    }))
                })
            })
            .collect();
        if found.is_empty() {
            return html!("p", {
                .class("nobody")
                .attr("role", "status")
                .text(if door.class.students.is_empty() {
                    "There are no names here yet. Ask your teacher."
                } else {
                    "No name like that. Try again or ask your teacher."
                })
            });
        }
        html!("ul", {
            .class("names")
            .children(found)
        })
    }

    fn render_password(self: &Rc<Self>, door: &Rc<Door>, student: &StudentAtDoor) -> Dom {
        let state = self;
        let index = door
            .class
            .students
            .iter()
            .position(|other| other.id == student.id)
            .unwrap_or_default();
        html!("main", {
            .class("zone")
            .child(top_bar(Some(&door.class.name), vec![]))
            .child(html!("div", {
                .class("panel")
                .child(portrait(index, student))
                .child(said(heading(|dom| dom
                    .text("Hi ")
                    .child(html!("bdi", {
                        .text(&student.name)
                    }))
                    .text("! Type your password")
                ), clone!(state => move || state.with_error("Type your password."))))
                .children(state.render_pad(PASSWORD_DIGITS))
                .child(html!("button", {
                    .class("text-button")
                    .attr("type", "button")
                    .text("That’s not me")
                    .event(clone!(state, door => move |_: events::Click| {
                        state.show(Screen::Name(Rc::clone(&door)));
                    }))
                }))
            }))
        })
    }

    /// Boxes for the digits, the message under them, and the number pad. The keyboard's own
    /// number keys work too, and so does pasting.
    pub(super) fn render_pad(self: &Rc<Self>, digits: usize) -> [Dom; 4] {
        let state = self;
        [
            html!("div", {
                .class("boxes")
                .attr("role", "status")
                .attr_signal("aria-label", state.typed.signal_ref(move |typed| {
                    Some(format!("{} of {digits} numbers typed", typed.len()))
                }))
                .global_event(clone!(state => move |e: events::KeyDown| {
                    if e.ctrl_key() || e.alt_key() || state.scanner.lock_ref().is_some() {
                        return;
                    }
                    let key = e.key();
                    match key.chars().next() {
                        _ if key == "Backspace" => state.backspace(),
                        Some(digit) if key.len() == 1 => state.press(digit),
                        _ => {}
                    }
                }))
                .global_event(clone!(state => move |e: Paste| {
                    let text = e.text();
                    let digits: Vec<char> = text.chars().filter(char::is_ascii_digit).collect();
                    if !digits.is_empty() {
                        state.clear();
                        digits.into_iter().for_each(|digit| state.press(digit));
                    }
                }))
                .children((0..digits).map(|index| html!("span", {
                    .text_signal(state.typed.signal_ref(move |typed| {
                        typed.get(index..index + 1).unwrap_or_default().to_owned()
                    }))
                })))
            }),
            html!("p", {
                .class("error")
                .attr("role", "alert")
                .text_signal(state.error.signal_ref(|error| error.clone().unwrap_or_default()))
            }),
            html!("div", {
                .class("pad")
                .children("1234567890".chars().map(|digit| html!("button", {
                    .attr("type", "button")
                    .prop_signal("disabled", state.busy.signal())
                    .text(&digit.to_string())
                    .event(clone!(state => move |_: events::Click| {
                        state.press(digit);
                    }))
                })))
            }),
            html!("button", {
                .class("clear")
                .attr("type", "button")
                .prop_signal("disabled", state.nothing_to_clear())
                .child(icon("fa-regular fa-xmark"))
                .text("Clear")
                .event(clone!(state => move |_: events::Click| {
                    state.clear();
                }))
            }),
        ]
    }

    /// What went wrong, if anything did, and what to do.
    pub(super) fn with_error(&self, words: &str) -> String {
        match &*self.error.lock_ref() {
            Some(error) => format!("{error} {words}"),
            None => words.to_owned(),
        }
    }

    fn nothing_to_clear(&self) -> impl Signal<Item = bool> {
        self.typed.signal_ref(|typed| typed.is_empty())
    }
}

fn portrait(index: usize, student: &StudentAtDoor) -> Dom {
    html!("span", {
        .class("portrait")
        .style("--ring", RINGS[index / 5 % RINGS.len()])
        .child(html!("img", {
            .attr("alt", "")
            .attr("src", &art::character_url(student.character))
        }))
    })
}

dominator_helpers::temp_make_event!(Paste, "paste" => web_sys::ClipboardEvent);

impl Paste {
    fn text(&self) -> String {
        self.event
            .clipboard_data()
            .and_then(|data| data.get_data("text").ok())
            .unwrap_or_default()
    }
}
