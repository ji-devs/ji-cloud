use std::rc::Rc;

use components::kidzone::art;
use dominator::{clone, events, html, with_node, Dom, DomBuilder};
use futures_signals::{
    map_ref,
    signal::{Signal, SignalExt},
};
use shared::domain::class::{Class, ClassSummary};
use utils::{
    component::Component,
    link,
    routes::{ClassroomCodesRoute, ClassroomRoute, Route, UserRoute},
};
use web_sys::{HtmlInputElement, ShadowRoot};

use super::{
    actions::manage_dialog,
    api::Refusal,
    names::age_label,
    state::{Dialog, KidZones, Load, Page},
};

impl Component<KidZones> for Rc<KidZones> {
    fn styles() -> &'static str {
        include_str!("./styles.css")
    }

    fn dom(&self, dom: DomBuilder<ShadowRoot>) -> DomBuilder<ShadowRoot> {
        let state = self;
        dom.child(match state.page {
            Page::Home => state.render_home(),
            Page::List => state.render_list(),
            Page::Class(_) => state.render_class_page(),
        })
        .child_signal(
            state
                .dialog
                .signal_cloned()
                .map(clone!(state => move |dialog| {
                    dialog.map(|dialog| state.render_dialog(dialog))
                })),
        )
        // Inside the window when one is open: nothing outside it can be used
        .child_signal(
            map_ref! {
                let playing = state.playing.signal(),
                let dialog = state.dialog.signal_ref(Option::is_some) =>
                playing.filter(|_| !dialog)
            }
            .map(clone!(state => move |playing| playing.map(|jig| state.render_player(jig)))),
        )
        .child_signal(state.watching.signal_cloned().map(clone!(state => move |watching| {
            match (watching, state.page) {
                (Some(watching), Page::Class(class)) => Some(state.render_watching(class, watching)),
                _ => None,
            }
        })))
        .child(state.render_toast())
    }
}

pub(super) fn icon(name: &str) -> Dom {
    html!("fa-icon", {
        .prop("icon", name)
        .attr("aria-hidden", "true")
    })
}

fn back(route: ClassroomRoute, label: &str) -> Dom {
    link!(Route::Classroom(route), {
        .class("back")
        .child(icon("fa-solid fa-angle-left"))
        .text(label)
    })
}

impl KidZones {
    pub(super) fn render_toast(self: &Rc<Self>) -> Dom {
        html!("div", {
            .class("toast")
            .attr("role", "status")
            .style_signal("display", self.toast.signal_ref(|toast| toast.is_none().then_some("none")))
            .text_signal(self.toast.signal_cloned().map(|toast| toast.unwrap_or_default()))
        })
    }

    fn render_home(self: &Rc<Self>) -> Dom {
        let tile = |route: Route, picture: Dom, title: &str, text: &str| {
            html!("div", {
                // A plain link, because My likes is in another app
                .child(html!("a", {
                    .prop("href", route.to_string())
                    .class("tile")
                    .child(picture)
                    .child(html!("span", {
                        .class("button")
                        .text(title)
                    }))
                }))
                .child(html!("p", {
                    .text(text)
                }))
            })
        };
        html!("div", {
            .class("home")
            .child(html!("h1", {
                .text("ClassMate")
            }))
            .child(html!("p", {
                .class("welcome")
                .text("Welcome to your one stop class management tool!")
            }))
            .child(html!("div", {
                .class("tiles")
                .children([
                    tile(
                        Route::Classroom(ClassroomRoute::Classes),
                        html!("span", {
                            .class("picture")
                            .class("characters")
                            .children([0, 2, 4, 1].map(|n| html!("img", {
                                .attr("alt", "")
                                .attr("src", &art::character_url(n))
                            })))
                        }),
                        "KidZones",
                        "Your KidZones are virtual creativity labs for your students to create their own JIGs.",
                    ),
                    tile(
                        Route::Classroom(ClassroomRoute::Codes(ClassroomCodesRoute::Jigs)),
                        html!("span", {
                            .class("picture")
                            .child(icon("fa-solid fa-chart-simple"))
                        }),
                        "Scores",
                        "When you share a JIG with a code, you can find and manage scores here.",
                    ),
                    tile(
                        Route::User(UserRoute::Likes),
                        html!("span", {
                            .class("picture")
                            .child(icon("fa-solid fa-heart"))
                        }),
                        "My likes",
                        "Your favorite JIGs and assets are here, so you can find them when you need them.",
                    ),
                ])
            }))
        })
    }

    // The list

    fn render_list(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("div", {
            // A click anywhere else closes an open menu
            .event(clone!(state => move |_: events::Click| {
                state.menu.set_neq(None);
            }))
            .child(html!("div", {
                .class("band")
                .child(html!("div", {
                    .class("wide")
                    .child(back(ClassroomRoute::Home, "Back to ClassMate"))
                    .child(html!("div", {
                        .class("title")
                        .child(html!("img", {
                            .class("mascot")
                            .attr("alt", "")
                            .attr("src", &art::mascot_url())
                        }))
                        .child(html!("h1", {
                            .text("KidZones")
                        }))
                        .child(html!("button", {
                            .class("new")
                            .attr("type", "button")
                            .style_signal("display", self.classes.signal_ref(|classes| {
                                matches!(classes, Load::Refused(_)).then_some("none")
                            }))
                            .child(icon("fa-solid fa-plus"))
                            .text("New KidZone")
                            .event(clone!(state => move |_: events::Click| {
                                state.start_create();
                            }))
                        }))
                    }))
                }))
            }))
            .child(html!("div", {
                .class("wide")
                .child_signal(state.classes.signal_cloned().map(clone!(state => move |classes| {
                    Some(match classes {
                        Load::Loading => html!("progress", {
                            .attr("aria-label", "Loading")
                        }),
                        Load::Refused(refusal) => state.render_refusal(refusal),
                        Load::Ready(classes) => state.render_classes(classes),
                    })
                })))
            }))
        })
    }

    fn render_refusal(self: &Rc<Self>, refusal: Refusal) -> Dom {
        let state = self;
        html!("div", {
            .class("empty")
            .child(html!("p", {
                .text(refusal.message())
            }))
            .apply_if(refusal == Refusal::Failed, clone!(state => move |dom| {
                dom.child(html!("button", {
                    .class("button")
                    .attr("type", "button")
                    .text("Try again")
                    .event(clone!(state => move |_: events::Click| {
                        state.refresh(false);
                    }))
                }))
            }))
        })
    }

    fn render_classes(self: &Rc<Self>, classes: Rc<Vec<ClassSummary>>) -> Dom {
        let state = self;
        let archived = classes.iter().filter(|c| c.archived_at.is_some()).count();
        let shown = clone!(state, classes => map_ref! {
            let search = state.search.signal_cloned(),
            let show_archived = state.show_archived.signal() => move {
                let search = search.trim().to_lowercase();
                classes
                    .iter()
                    .filter(|c| c.archived_at.is_some() == *show_archived)
                    .filter(|c| c.name.to_lowercase().contains(&search))
                    .cloned()
                    .collect::<Vec<_>>()
            }
        });
        html!("div", {
            .child(html!("div", {
                .class("tools")
                .apply_if(archived > 0, clone!(state => move |dom| {
                    dom.child(html!("div", {
                        .class("filter")
                        .attr("role", "group")
                        .attr("aria-label", "Which KidZones to show")
                        .children([(false, "Current".to_string()), (true, format!("Archived ({archived})"))].map(clone!(state => move |(value, label)| {
                            html!("button", {
                                .attr("type", "button")
                                .attr_signal("aria-pressed", pressed(state.show_archived.signal_ref(move |shown| *shown == value)))
                                .text(&label)
                                .event(clone!(state => move |_: events::Click| {
                                    state.show_archived.set_neq(value);
                                }))
                            })
                        })))
                    }))
                }))
                .child(html!("label", {
                    .class("search")
                    .child(html!("input" => HtmlInputElement, {
                        .with_node!(input => {
                            .attr("type", "search")
                            .attr("placeholder", "Search")
                            .attr("aria-label", "Search KidZones")
                            .event(clone!(state => move |_: events::Input| {
                                state.search.set_neq(input.value());
                            }))
                        })
                    }))
                    .child(icon("fa-regular fa-magnifying-glass"))
                }))
            }))
            .child_signal(shown.map(clone!(state => move |shown| {
                Some(if shown.is_empty() {
                    html!("div", {
                        .class("empty")
                        .child(html!("p", {
                            .text(if classes.is_empty() {
                                "No KidZones yet. Press New KidZone to create your first class."
                            } else if state.search.lock_ref().trim().is_empty() {
                                "No KidZones here."
                            } else {
                                "No KidZone matches your search."
                            })
                        }))
                    })
                } else {
                    html!("div", {
                        .class("zones")
                        .children(shown.into_iter().map(|class| state.render_class_card(class)))
                    })
                })
            })))
        })
    }

    fn render_class_card(self: &Rc<Self>, class: ClassSummary) -> Dom {
        let state = self;
        let class = Rc::new(class);
        let id = class.id;
        let colour = id.0.as_bytes().iter().map(|b| *b as u32).sum::<u32>() % 6;
        let archived = class.archived_at.is_some();
        html!("article", {
            .class("zone")
            .class(["c0", "c1", "c2", "c3", "c4", "c5"][colour as usize])
            .child(html!("div", {
                .class("count")
                .child(html!("span", {
                    .text("Students ")
                    .child(html!("b", {
                        .text(&class.student_count.to_string())
                    }))
                }))
                .child(html!("small", {
                    .text(&format!("Ages: {}", age_label(class.age_range).to_lowercase()))
                }))
            }))
            .child(html!("button", {
                .class("dots")
                .attr("type", "button")
                .attr("aria-label", &format!("More for {}", class.name))
                .attr_signal("aria-expanded", pressed(state.menu.signal_ref(move |menu| *menu == Some(id))))
                .child(icon("fa-solid fa-ellipsis-vertical"))
                .event(clone!(state => move |e: events::Click| {
                    e.stop_propagation();
                    let open = state.menu.get() == Some(id);
                    state.opener.set(super::actions::focused());
                    state.menu.set((!open).then_some(id));
                }))
            }))
            .child_signal(state.menu.signal().map(clone!(state, class => move |menu| {
                (menu == Some(id)).then(|| state.render_menu(&class))
            })))
            .child(link!(Route::Classroom(ClassroomRoute::Class(id)), {
                .class("open")
                .attr("dir", "auto")
                .text(&class.name)
            }))
            .child(if archived {
                html!("span", {
                    .class("code")
                    .text("Archived")
                })
            } else {
                state.render_code(&class)
            })
        })
    }

    fn render_menu(self: &Rc<Self>, class: &Rc<ClassSummary>) -> Dom {
        let state = self;
        let id = class.id;
        let item = |label: &str, name: &str| {
            html!("span", {
                .class("item")
                .child(icon(name))
                .text(label)
            })
        };
        html!("div", {
            .class("menu")
            .event(clone!(state => move |e: events::KeyDown| {
                if e.key() == "Escape" {
                    state.menu.set(None);
                    state.close();
                }
            }))
            .apply_if(class.archived_at.is_none(), clone!(state, class => move |dom| dom
                .child(html!("button", {
                    .attr("type", "button")
                    .child(item("Manage", "fa-light fa-gear"))
                    .event(clone!(state => move |_: events::Click| {
                        state.open_with_class(id, manage_dialog);
                    }))
                }))
                .child(html!("button", {
                    .attr("type", "button")
                    .child(item("Print cards", "fa-light fa-print"))
                    .event(clone!(state => move |_: events::Click| {
                        state.open_with_class(id, Dialog::Cards);
                    }))
                }))
                .child(html!("button", {
                    .attr("type", "button")
                    .child(item("Archive", "fa-light fa-box-archive"))
                    .event(clone!(state, class => move |_: events::Click| {
                        state.archive(&class);
                    }))
                }))
            ))
            .child(html!("button", {
                .class("danger")
                .attr("type", "button")
                .child(item("Delete", "fa-light fa-trash-can"))
                .event(clone!(state, class => move |_: events::Click| {
                    state.delete(&class);
                }))
            }))
        })
    }

    pub(super) fn render_code(self: &Rc<Self>, class: &ClassSummary) -> Dom {
        let state = self;
        let code = class.code.to_string();
        html!("button", {
            .class("code")
            .attr("type", "button")
            .attr("aria-label", &format!("Copy class code {code}"))
            .text(&code)
            .child(icon("fa-light fa-copy"))
            .event(clone!(state => move |_: events::Click| {
                state.copy_code(&code);
            }))
        })
    }

    // One class

    fn render_class_page(self: &Rc<Self>) -> Dom {
        let state = self;
        html!("div", {
            .child_signal(state.class.signal_cloned().map(clone!(state => move |class| {
                Some(match class {
                    Load::Loading => html!("progress", {
                        .attr("aria-label", "Loading")
                    }),
                    Load::Refused(refusal) => html!("div", {
                        .class("wide")
                        .child(state.render_refusal(refusal))
                        .child(html!("p", {
                            .class("centre")
                            .child(link!(Route::Classroom(ClassroomRoute::Classes), {
                                .text("Back to KidZones")
                            }))
                        }))
                    }),
                    Load::Ready(class) => state.render_class(class),
                })
            })))
        })
    }

    fn render_class(self: &Rc<Self>, class: Rc<Class>) -> Dom {
        let state = self;
        let archived = class.summary.archived_at.is_some();
        let count = class.students.len();
        html!("div", {
            .child(html!("div", {
                .class("band")
                .child(html!("div", {
                    .class("wide")
                    .child(back(ClassroomRoute::Classes, "Back to KidZones"))
                    .child(html!("div", {
                        .class("title")
                        .child(html!("h1", {
                            .attr("dir", "auto")
                            .text(&class.summary.name)
                        }))
                        .apply(|dom| if archived {
                            dom.child(html!("span", {
                                .text("Archived. Students can’t sign in.")
                            }))
                        } else {
                            dom
                                .child(html!("span", {
                                    .class("class-code")
                                    .text("Class code: ")
                                    .child(state.render_code(&class.summary))
                                }))
                                .child(html!("button", {
                                    .class("button")
                                    .class("light")
                                    .attr("type", "button")
                                    .child(icon("fa-light fa-gear"))
                                    .text("Manage KidZone")
                                    .event(clone!(state, class => move |_: events::Click| {
                                        state.manage(class.clone());
                                    }))
                                }))
                        })
                    }))
                }))
            }))
            .child(html!("div", {
                .class("wide")
                .class("heading")
                .child(html!("h2", {
                    .text("Students ")
                    .child(html!("span", {
                        .text(&format!("({count})"))
                    }))
                }))
                .child(html!("p", {
                    .text("Only you see full names. Students see first names when they sign in with the class code.")
                }))
                .apply_if(count > 5, clone!(state => move |dom| {
                    dom.child(html!("button", {
                        .class("text-button")
                        .attr("type", "button")
                        .text_signal(state.all_students.signal_ref(|all| {
                            if *all { "Show in one row" } else { "See all students" }
                        }))
                        .event(clone!(state => move |_: events::Click| {
                            state.all_students.set(!state.all_students.get());
                        }))
                    }))
                }))
            }))
            .child(html!("div", {
                .class("students")
                .child(html!("ul", {
                    .class("wide")
                    .class_signal("all", state.all_students.signal())
                    .children(class.students.iter().map(|student| {
                        let id = student.id;
                        html!("li", {
                            // Shows only this student's JIGs
                            .child(html!("button", {
                                .attr("type", "button")
                                .attr_signal("aria-pressed", pressed(state.only_student.signal_ref(move |only| *only == Some(id))))
                                .child(html!("img", {
                                    .attr("alt", "")
                                    .attr("src", &art::character_url(student.character))
                                }))
                                .child(html!("span", {
                                    .attr("dir", "auto")
                                    .text(&student.name)
                                }))
                                .event(clone!(state => move |_: events::Click| {
                                    let only = state.only_student.get();
                                    state.only_student.set((only != Some(id)).then_some(id));
                                }))
                            }))
                        })
                    }))
                    .apply_if(count == 0, |dom| dom.child(html!("li", {
                        .class("none")
                        .text("No students yet. Add them in Manage KidZone.")
                    })))
                }))
            }))
            .child(state.render_creations(&class))
            .child(state.render_given(class.summary.id, archived))
            .apply_if(!archived, clone!(state => move |dom| dom.child(html!("div", {
                .class("empty")
                .child(html!("p", {
                    .text("Invite your students to KidZone. Everyone gets a card with the class code and their own password.")
                }))
                .child(html!("button", {
                    .class("button")
                    .class("red")
                    .attr("type", "button")
                    .prop("disabled", count == 0)
                    .child(icon("fa-light fa-print"))
                    .text("Print the student cards")
                    .event(move |_: events::Click| {
                        state.open(Dialog::Cards(class.clone()));
                    })
                }))
            }))))
        })
    }
}

/// `aria-pressed` and `aria-expanded` need the words, not a bare attribute.
pub(super) fn pressed(
    signal: impl Signal<Item = bool>,
) -> impl Signal<Item = Option<&'static str>> {
    signal.map(|on| Some(if on { "true" } else { "false" }))
}
