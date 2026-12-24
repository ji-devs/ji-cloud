use std::rc::Rc;

use components::{
    hebrew_buttons::{HebrewButtons, Kind},
    kidzone::{art, cards},
};
use dominator::{clone, events, html, with_node, Dom, EventOptions};
use futures_signals::signal::{Mutable, Signal, SignalExt};
use shared::domain::{
    class::{
        Class, ClassAgeRange, ClassCode, ClassId, ClassSummary, Student, StudentId,
        MAX_CLASS_NAME_CHARS, MAX_STUDENT_NAME_CHARS, STUDENT_MODULES,
    },
    module::ModuleKind,
};
use utils::events as custom_events;
use wasm_bindgen::JsCast;
use web_sys::{
    HtmlDialogElement, HtmlElement, HtmlIFrameElement, HtmlInputElement, HtmlTextAreaElement, Node,
};

use super::{
    dom::{icon, pressed},
    names::{age_label, module_label, parse},
    state::{CreateForm, Dialog, KidZones, Manage},
};

const AGES: [ClassAgeRange; 3] = [
    ClassAgeRange::UpToSix,
    ClassAgeRange::SevenToNine,
    ClassAgeRange::TenAndOver,
];

const SLIDES: [(&str, &str); 3] = [
    (
        "Learning Through Creation",
        "Students learn best when they explore, make things and are fully engaged. KidZone is \
         their own place to do that, and it takes your passion for Jewish teaching to a whole \
         new dimension.",
    ),
    (
        "A card for every student",
        "Add your students’ names and each one gets a card with a class code, a password and a \
         QR code. Print the cards, cut them out and hand them round.",
    ),
    (
        "See, play and give feedback",
        "The JIGs your students create appear in your KidZone. Play them, then leave a sticker \
         and a comment.",
    ),
];

impl KidZones {
    pub(super) fn render_dialog(self: &Rc<Self>, dialog: Dialog) -> Dom {
        let state = self;
        let (title, wide, body) = match dialog {
            Dialog::Tour(slide) => ("Welcome to KidZone", false, state.render_tour(slide)),
            Dialog::Create(form) => ("Create a new KidZone", false, state.render_create(form)),
            Dialog::Live(class) => ("Your new KidZone is live", false, state.render_live(class)),
            Dialog::Cards(class) => ("Student cards", true, state.render_cards(class)),
            Dialog::Manage(manage) => ("Manage KidZone", false, state.render_manage(manage)),
            Dialog::Give(picker) => ("Give a JIG to the class", true, state.render_give(picker)),
            Dialog::Instructions(class, given) => (
                "Instructions for this JIG",
                false,
                state.render_instructions(class, given),
            ),
            Dialog::Feedback(class, form) => {
                ("Your feedback", false, state.render_feedback(class, form))
            }
        };
        html!("dialog" => HtmlDialogElement, {
            .class_signal("wide-dialog", futures_signals::signal::always(wide))
            .attr("aria-labelledby", "dialog-title")
            .after_inserted(|dialog| {
                let _ = dialog.show_modal();
            })
            // Escape
            .event_with_options(&EventOptions::preventable(), clone!(state => move |e: custom_events::Cancel| {
                e.prevent_default();
                state.close();
            }))
            .child(html!("header", {
                .child(html!("h2", {
                    .attr("id", "dialog-title")
                    .text(title)
                }))
                .child(html!("button", {
                    .class("close")
                    .attr("type", "button")
                    .attr("aria-label", "Close")
                    .child(icon("fa-regular fa-xmark"))
                    .event(clone!(state => move |_: events::Click| {
                        state.close();
                    }))
                }))
            }))
            .child(body)
            .child_signal(state.playing.signal().map(clone!(state => move |playing| {
                playing.map(|jig| state.render_player(jig))
            })))
            .child(state.render_toast())
        })
    }

    pub(super) fn cancel_button(self: &Rc<Self>, label: &str) -> Dom {
        let state = self;
        html!("button", {
            .class("text-button")
            .attr("type", "button")
            .text(label)
            .event(clone!(state => move |_: events::Click| {
                state.close();
            }))
        })
    }

    fn cards_button(self: &Rc<Self>, class: Rc<Class>) -> Dom {
        let state = self;
        html!("button", {
            .class("button")
            .attr("type", "button")
            .prop("disabled", class.students.is_empty())
            .child(icon("fa-light fa-print"))
            .text("Print student cards")
            .event(clone!(state => move |_: events::Click| {
                state.open(Dialog::Cards(class.clone()));
            }))
        })
    }

    // Introduction

    fn render_tour(self: &Rc<Self>, slide: Mutable<usize>) -> Dom {
        let state = self;
        let turn = |label: &str, name: &str, by: usize| {
            html!("button", {
                .class("turn")
                .attr("type", "button")
                .attr("aria-label", label)
                .child(icon(name))
                .event(clone!(slide => move |_: events::Click| {
                    slide.set((slide.get() + by) % SLIDES.len());
                }))
            })
        };
        html!("div", {
            .class("tour")
            .child(html!("div", {
                .class("slide")
                .child(turn("Previous", "fa-solid fa-angle-left", SLIDES.len() - 1))
                .child_signal(slide.signal().map(|n| Some(slide_picture(n))))
                .child(turn("Next", "fa-solid fa-angle-right", 1))
            }))
            .child(html!("div", {
                .class("words")
                .attr("aria-live", "polite")
                // All of them are there, so that the window is always as tall as the longest needs
                .children(SLIDES.iter().enumerate().map(|(n, (title, text))| html!("div", {
                    .style_signal("visibility", slide.signal().map(move |now| (now != n).then_some("hidden")))
                    .child(html!("h3", {
                        .text(title)
                    }))
                    .child(html!("p", {
                        .text(text)
                    }))
                })))
            }))
            .child(html!("small", {
                .text_signal(slide.signal().map(|n| format!("{} of {}", n + 1, SLIDES.len())))
            }))
            .child(html!("div", {
                .class("actions")
                .child(html!("button", {
                    .class("button")
                    .attr("type", "button")
                    .text("Create new KidZone")
                    .event(clone!(state => move |_: events::Click| {
                        state.start_create();
                    }))
                }))
            }))
        })
    }

    // Create

    fn render_create(self: &Rc<Self>, form: Rc<CreateForm>) -> Dom {
        let state = self;
        let modules = form.modules.clone();
        html!("form", {
            .event_with_options(&EventOptions::preventable(), clone!(state, form => move |e: events::Submit| {
                e.prevent_default();
                state.create(&form);
            }))
            .child(name_field(form.name.clone(), None))
            .child(age_buttons(form.age.signal(), clone!(form => move |age| {
                form.age.set(Some(age));
                form.modules.set(age.default_modules());
            })))
            .child_signal(form.age.signal().map(clone!(modules => move |age| age.map(|_| {
                module_switches(modules.signal_cloned(), clone!(modules => move |kinds| {
                    modules.set(kinds);
                }))
            }))))
            .child(names_field("Add student names", form.students.clone(), Vec::new()))
            .child(render_error(&form.error))
            .child(html!("div", {
                .class("actions")
                .child(state.cancel_button("Cancel"))
                .child(html!("button", {
                    .class("button")
                    .attr("type", "submit")
                    .prop_signal("disabled", state.busy.signal())
                    .text_signal(state.busy.signal().map(|busy| if busy { "Saving…" } else { "Save" }))
                }))
            }))
        })
    }

    fn render_live(self: &Rc<Self>, class: Rc<Class>) -> Dom {
        let state = self;
        let id = class.summary.id;
        let row = |term: &str, value: &str| {
            html!("div", {
                .child(html!("dt", { .text(term) }))
                .child(html!("dd", {
                    .attr("dir", "auto")
                    .text(value)
                }))
            })
        };
        html!("div", {
            .child(html!("dl", {
                .child(row("Name of KidZone", &class.summary.name))
                .child(row("Number of students", &class.students.len().to_string()))
                .child(row("Ages", age_label(class.summary.age_range)))
            }))
            .child(html!("div", {
                .class("codes")
                .child(html!("div", {
                    .child(html!("p", { .text("Class code") }))
                    .child(state.render_code(&class.summary))
                }))
                .child(html!("div", {
                    .child(html!("p", { .text("Class QR code") }))
                    .child(html!("div", {
                        .class("qr")
                        .attr("role", "img")
                        .attr("aria-label", "QR code that opens this class’s sign-in page")
                        .prop("innerHTML", cards::qr_svg(&cards::class_url(&class.summary.code.to_string())))
                    }))
                }))
            }))
            .child(html!("div", {
                .class("actions")
                .child(state.cards_button(class))
                .child(html!("button", {
                    .class("button")
                    .attr("type", "button")
                    .text("Done")
                    .event(clone!(state => move |_: events::Click| {
                        state.go_to_class(id);
                    }))
                }))
            }))
        })
    }

    // Cards

    fn render_cards(self: &Rc<Self>, class: Rc<Class>) -> Dom {
        let state = self;
        let count = class.students.len();
        let pages = cards::page_count(count);
        let ready = Mutable::new(false);
        let frame: Mutable<Option<HtmlIFrameElement>> = Mutable::new(None);
        html!("div", {
            .child(html!("p", {
                .text(&if count == 1 {
                    "1 card on an A4 page. Print it, then cut along the dashed line.".to_owned()
                } else {
                    format!(
                        "{count} cards on {pages} A4 {}, {} to a page. Print them, then cut along the dashed lines.",
                        if pages == 1 { "page" } else { "pages" },
                        cards::CARDS_PER_PAGE,
                    )
                })
            }))
            .child(html!("iframe" => HtmlIFrameElement, {
                .class("sheet")
                .attr("title", "Preview of the cards")
                .after_inserted(clone!(frame => move |iframe| frame.set(Some(iframe))))
                .event(clone!(state, frame, ready => move |_: custom_events::Load| {
                    let document = frame.lock_ref().as_ref().and_then(|frame| frame.content_document());
                    if let Some(document) = document {
                        state.copy_links(&document);
                    }
                    ready.set(true);
                }))
                .attr("srcdoc", &cards::document(&class, true))
            }))
            .child(html!("p", {
                .class("hint")
                .text("To get a direct link to the student’s KidZone, click the Copy link button. Be careful who you send it to - only the student and their family!")
            }))
            .child(html!("p", {
                .class("hint")
                .text("To keep a PDF, choose “Save as PDF” in the print window. If a card is cut off, set margins to “None” and scale to 100%.")
            }))
            .child(html!("div", {
                .class("actions")
                .child(state.cancel_button("Close"))
                .child(html!("button", {
                    .class("button")
                    .attr("type", "button")
                    .prop_signal("disabled", ready.signal().map(|ready| !ready))
                    .child(icon("fa-light fa-print"))
                    .text("Print")
                    .event(clone!(state => move |_: events::Click| {
                        let window = frame.lock_ref().as_ref().and_then(|frame| frame.content_window());
                        let printed = window.map(|window| {
                            let _ = window.focus();
                            window.print().is_ok()
                        });
                        if printed != Some(true) {
                            state.say("Printing didn’t start. Try again in another browser.");
                        }
                    }))
                }))
            }))
        })
    }

    // Manage

    fn render_manage(self: &Rc<Self>, manage: Rc<Manage>) -> Dom {
        let state = self;
        html!("div", {
            .child_signal(manage.class.signal_cloned().map(clone!(state, manage => move |class| {
                Some(state.render_manage_class(&manage, class))
            })))
            .child(html!("form", {
                .class("add")
                .event_with_options(&EventOptions::preventable(), clone!(state, manage => move |e: events::Submit| {
                    e.prevent_default();
                    state.add_students(&manage);
                }))
                .child(names_field(
                    "Add more students",
                    manage.add.clone(),
                    manage.class.lock_ref().students.iter().map(|s| s.name.clone()).collect(),
                ))
                .child(render_error(&manage.error))
                .child(html!("div", {
                    .class("actions")
                    .child(html!("button", {
                        .class("button")
                        .attr("type", "submit")
                        .prop_signal("disabled", state.busy.signal())
                        .text("Add students")
                    }))
                    .child_signal(manage.class.signal_cloned().map(clone!(state => move |class| {
                        Some(state.cards_button(class))
                    })))
                }))
            }))
        })
    }

    fn render_manage_class(self: &Rc<Self>, manage: &Rc<Manage>, class: Rc<Class>) -> Dom {
        let state = self;
        let summary = class.summary.clone();
        html!("div", {
            .child(name_field(
                Mutable::new(summary.name.clone()),
                Some(Box::new(clone!(state, manage => move |name| state.rename(&manage, &name)))),
            ))
            .child(age_buttons(
                futures_signals::signal::always(Some(summary.age_range)),
                clone!(state, manage => move |age| state.set_age(&manage, age)),
            ))
            .child(module_switches(
                futures_signals::signal::always(class.modules.clone()),
                clone!(state, manage => move |kinds| state.set_modules(&manage, kinds)),
            ))
            .child(html!("h3", {
                .text("Students and passwords")
            }))
            .child(html!("ul", {
                .class("roster")
                .children(class.students.iter().map(|student| state.render_student(manage, student)))
            }))
            .child(html!("div", {
                .class("actions")
                .child(html!("button", {
                    .class("text-button")
                    .attr("type", "button")
                    .text("Archive KidZone")
                    .event(clone!(state, summary => move |_: events::Click| {
                        state.archive(&summary);
                    }))
                }))
                .child(html!("button", {
                    .class("text-button")
                    .class("danger")
                    .attr("type", "button")
                    .text("Delete KidZone")
                    .event(clone!(state => move |_: events::Click| {
                        state.delete(&summary);
                    }))
                }))
            }))
        })
    }

    fn render_student(self: &Rc<Self>, manage: &Rc<Manage>, student: &Student) -> Dom {
        let state = self;
        html!("li", {
            .child(html!("img", {
                .attr("alt", "")
                .attr("src", &art::character_url(student.character))
            }))
            .child(html!("div", {
                .child(html!("input" => HtmlInputElement, {
                    .with_node!(input => {
                        .attr("dir", "auto")
                        .attr("maxlength", &MAX_STUDENT_NAME_CHARS.to_string())
                        .attr("aria-label", "Student name")
                        .prop("value", &student.name)
                        .event(clone!(state, manage, student => move |_: events::Change| {
                            state.rename_student(&manage, &student, &input.value());
                        }))
                    })
                }))
                .child(html!("span", {
                    .text("Password ")
                    .child(html!("b", {
                        .text(&student.password)
                    }))
                }))
            }))
            .child(html!("button", {
                .class("text-button")
                .attr("type", "button")
                .attr("aria-label", &format!("New password for {}", student.name))
                .text("New password")
                .event(clone!(state, manage, student => move |_: events::Click| {
                    state.new_password(&manage, &student);
                }))
            }))
            .child(html!("button", {
                .class("text-button")
                .attr("type", "button")
                .attr("title", "Print card")
                .attr("aria-label", &format!("Print the card for {}", student.name))
                .child(icon("fa-light fa-print"))
                .event(clone!(state, manage, student => move |_: events::Click| {
                    let mut class = Class::clone(&manage.class.lock_ref());
                    class.students.retain(|other| other.id == student.id);
                    state.open(Dialog::Cards(Rc::new(class)));
                }))
            }))
            .child(html!("button", {
                .class("text-button")
                .class("danger")
                .attr("type", "button")
                .attr("title", "Remove student")
                .attr("aria-label", &format!("Remove {}", student.name))
                .child(icon("fa-light fa-trash-can"))
                .event(clone!(state, manage, student => move |_: events::Click| {
                    state.remove_student(&manage, &student);
                }))
            }))
        })
    }
}

pub(super) fn render_error(error: &Mutable<Option<String>>) -> Dom {
    html!("p", {
        .class("error")
        .attr("role", "alert")
        .style_signal("display", error.signal_ref(|error| error.is_none().then_some("none")))
        .text_signal(error.signal_cloned().map(|error| error.unwrap_or_default()))
    })
}

/// The class name with its Hebrew buttons. With `on_change` it saves on Enter, or when the teacher
/// leaves the field and its keyboard: each key of that keyboard sends a change event.
fn name_field(name: Mutable<String>, on_change: Option<Box<dyn Fn(String)>>) -> Dom {
    let save = Rc::new(clone!(name => move || {
        if let Some(on_change) = &on_change {
            on_change(name.get_cloned());
        }
    }));
    html!("div" => HtmlElement, {
        .with_node!(elem => {
            .event(clone!(save => move |e: events::FocusOut| {
                let to = e.related_target().and_then(|to| to.dyn_into::<Node>().ok());
                if !elem.contains(to.as_ref()) {
                    save();
                }
            }))
        })
        .child(HebrewButtons::for_field(Kind::Reveal, "#class-name").render(None))
        .child(html!("label", {
            .class("field")
            .text("Name of KidZone")
            .child(html!("input" => HtmlInputElement, {
                .with_node!(input => {
                    .attr("id", "class-name")
                    .attr("dir", "auto")
                    .attr("autocomplete", "off")
                    .attr("maxlength", &MAX_CLASS_NAME_CHARS.to_string())
                    .attr("placeholder", "Type your KidZone name here")
                    .prop("value", name.get_cloned())
                    .event(clone!(input => move |_: events::Input| {
                        name.set_neq(input.value());
                    }))
                    .event(move |e: events::KeyDown| {
                        if e.key() == "Enter" {
                            save();
                        }
                    })
                })
            }))
        }))
    })
}

fn names_field(label: &str, names: Mutable<String>, existing: Vec<String>) -> Dom {
    html!("div", {
        .child(HebrewButtons::for_field(Kind::Reveal, "#student-names").render(None))
        .child(html!("label", {
            .class("field")
            .text(label)
            .child(html!("textarea" => HtmlTextAreaElement, {
                .with_node!(area => {
                    .attr("id", "student-names")
                    .attr("dir", "auto")
                    .attr("rows", "5")
                    .attr("placeholder", "One name on each line")
                    .prop_signal("value", names.signal_cloned())
                    .event(clone!(names => move |_: events::Input| {
                        names.set_neq(area.value());
                    }))
                })
            }))
        }))
        .child(html!("p", {
            .class("note")
            .attr("role", "status")
            .text_signal(names.signal_cloned().map(move |text| {
                parse(&text, &existing).note.unwrap_or_default()
            }))
        }))
    })
}

fn age_buttons(
    age: impl Signal<Item = Option<ClassAgeRange>> + 'static,
    choose: impl Fn(ClassAgeRange) + 'static,
) -> Dom {
    let age = age.broadcast();
    let choose = Rc::new(choose);
    html!("fieldset", {
        .class("ages")
        .child(html!("legend", {
            .text("How old are the students?")
        }))
        .child(html!("div", {
            .class("filter")
            .children(AGES.map(|option| html!("button", {
                .attr("type", "button")
                .attr_signal("aria-pressed", pressed(age.signal().map(move |age| age == Some(option))))
                .text(age_label(option))
                .event(clone!(choose => move |_: events::Click| {
                    choose(option);
                }))
            })))
        }))
        .child(html!("p", {
            .class("note")
            .text_signal(age.signal().map(|age| match age {
                Some(_) => "Changing this resets the activities below to the usual ones for the age.",
                None => "Not sure, or a mixed class? Choose the youngest age.",
            }))
        }))
    })
}

fn module_switches(
    modules: impl Signal<Item = Vec<ModuleKind>> + 'static,
    change: impl Fn(Vec<ModuleKind>) + 'static,
) -> Dom {
    let change = Rc::new(change);
    html!("fieldset", {
        .class("modules")
        .child(html!("legend", {
            .text("What can they create?")
        }))
        .child_signal(modules.map(move |modules| Some(html!("div", {
            .children(STUDENT_MODULES.map(|kind| html!("label", {
                .child(html!("input" => HtmlInputElement, {
                    .with_node!(input => {
                        .attr("type", "checkbox")
                        .prop("checked", modules.contains(&kind))
                        .event(clone!(change, modules => move |_: events::Change| {
                            let on = input.checked();
                            change(
                                STUDENT_MODULES
                                    .into_iter()
                                    .filter(|other| if *other == kind { on } else { modules.contains(other) })
                                    .collect(),
                            );
                        }))
                    })
                }))
                .child(html!("span", {
                    .text(module_label(kind))
                }))
            })))
        }))))
    })
}

fn slide_picture(slide: usize) -> Dom {
    if slide == 1 {
        return html!("iframe", {
            .class("sample-card")
            .attr("title", "A sample student card")
            .attr("tabindex", "-1")
            .attr("scrolling", "no")
            .attr("srcdoc", &cards::document(&sample_class(), false))
        });
    }
    let picture: &'static [u8] = match slide {
        0 => include_bytes!("./art/create.jpg"),
        _ => include_bytes!("./art/class.jpg"),
    };
    html!("img", {
        .attr("alt", "")
        .attr("src", &art::image_url(picture, "image/jpeg"))
    })
}

/// Made up, for the introduction only.
fn sample_class() -> Class {
    Class {
        summary: ClassSummary {
            id: ClassId::from_u128(0),
            name: "Second grade Hebrew".into(),
            code: ClassCode(998855),
            age_range: ClassAgeRange::SevenToNine,
            student_count: 1,
            archived_at: None,
            created_at: Default::default(),
        },
        modules: Vec::new(),
        students: vec![Student {
            id: StudentId::from_u128(0),
            name: "Noa Barzilay".into(),
            character: 2,
            password: "4821".into(),
            card_token: "sample".into(),
        }],
    }
}
