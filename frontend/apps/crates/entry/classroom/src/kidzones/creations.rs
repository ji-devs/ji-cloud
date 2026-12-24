//! What the students made and showed: the list on the class page, playing, feedback, and approving
//! a JIG so that its student gets a link for the family.

use std::rc::Rc;

use components::{
    confirm::Confirm,
    kidzone::{
        cards,
        student_jig::{feedback_contents, first_screen, render_player, sticker_picture},
    },
};
use dominator::{clone, events, html, with_node, Dom};
use futures_signals::{
    map_ref,
    signal::{Mutable, SignalExt},
};
use shared::domain::{
    class::{first_name, Class, ClassId, StudentId},
    jig::JigId,
    student::{
        validate_feedback, ClassCreation, FeedbackId, FeedbackRequest, FeedbackSticker,
        StudentJigState, MAX_FEEDBACK_CHARS,
    },
};
use utils::clipboard;
use wasm_bindgen_futures::spawn_local;
use web_sys::{HtmlElement, HtmlTextAreaElement};

use super::{
    api::{self, Refusal},
    dom::{icon, pressed},
    state::{Dialog, KidZones, Load},
};

/// Which creations the list shows
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Filter {
    All,
    ToApprove,
    NoFeedback,
}

impl Filter {
    const ALL: [Self; 3] = [Self::All, Self::ToApprove, Self::NoFeedback];

    fn label(self) -> &'static str {
        match self {
            Self::All => "All",
            Self::ToApprove => "To approve",
            Self::NoFeedback => "No feedback yet",
        }
    }

    fn fits(self, creation: &ClassCreation) -> bool {
        match self {
            Self::All => true,
            Self::ToApprove => creation.state != StudentJigState::Approved,
            Self::NoFeedback => creation.feedback.is_empty(),
        }
    }
}

/// A creation that's playing
#[derive(Clone)]
pub struct Watching {
    creation: Rc<ClassCreation>,
    play_url: String,
    /// Asks whether to approve it once the teacher is back
    then_approve: bool,
}

/// The feedback window
pub struct FeedbackForm {
    creation: JigId,
    title: String,
    student: String,
    sticker: Mutable<Option<FeedbackSticker>>,
    comment: Mutable<String>,
    error: Mutable<Option<&'static str>>,
}

impl KidZones {
    pub(super) async fn refresh_creations(self: &Rc<Self>, class: ClassId) {
        let creations = match api::creations(class).await {
            Ok(creations) => Load::Ready(Rc::new(creations)),
            Err(refusal) => Load::Refused(refusal),
        };
        let first = matches!(self.creations.replace(creations), Load::Loading);
        if !first {
            self.refocus(&self.creations_heading);
        }
    }

    /// Changes a creation and loads the list again, also after a refusal: that often means the
    /// student took it back to change it.
    fn change_creation<F>(self: &Rc<Self>, class: ClassId, request: F, done: String)
    where
        F: std::future::Future<Output = Result<(), Refusal>> + 'static,
    {
        let state = Rc::clone(self);
        self.run(async move {
            let result = request.await;
            state.refresh_creations(class).await;
            state.say(match result {
                Ok(()) => done,
                Err(refusal) => creation_refusal(refusal).to_owned(),
            });
            Ok(())
        });
    }

    fn watch(self: &Rc<Self>, class: ClassId, creation: &Rc<ClassCreation>, then_approve: bool) {
        let (state, creation) = (Rc::clone(self), Rc::clone(creation));
        self.run(async move {
            match api::play_creation(class, creation.id).await {
                Ok(play) => {
                    // Approving is for this version, not one the teacher hasn't seen
                    state.seen.lock_mut().insert(creation.id, play.version);
                    state.watching.set(Some(Watching {
                        creation,
                        play_url: play.url,
                        then_approve,
                    }));
                }
                Err(refusal) => {
                    state.refresh_creations(class).await;
                    state.say(creation_refusal(refusal));
                }
            }
            Ok(())
        });
    }

    pub(super) fn render_watching(self: &Rc<Self>, class: ClassId, watching: Watching) -> Dom {
        let state = Rc::clone(self);
        render_player(watching.creation.id, watching.play_url, move || {
            state.watching.set(None);
            if watching.then_approve {
                state.approve(class, &watching.creation);
            }
        })
    }

    /// Plays it first, if the teacher hasn't yet.
    fn approve(self: &Rc<Self>, class: ClassId, creation: &Rc<ClassCreation>) {
        let id = creation.id;
        let Some(version) = self.seen.lock_ref().get(&id).copied() else {
            return self.watch(class, creation, true);
        };
        let student = self.student_name(creation.student_id);
        let student = first_name(&student).to_owned();
        let confirm = Confirm {
            title: format!("Approve {}?", creation.title),
            message: format!(
                "{student} gets a link to share it with family. Anyone with the link can play \
                 the JIG and see {student}’s first name. It works for a year, and you can stop it \
                 at any time."
            ),
            confirm_text: "Approve".into(),
            cancel_text: "Not now".into(),
        };
        let state = Rc::clone(self);
        spawn_local(async move {
            if confirm.confirm().await {
                // Seen again before another try, in case it changed
                state.seen.lock_mut().remove(&id);
                state.change_creation(
                    class,
                    api::approve_creation(class, id, version),
                    format!("Approved. {student} has a link to share now."),
                );
            }
        });
    }

    fn stop_sharing(self: &Rc<Self>, class: ClassId, creation: &ClassCreation) {
        let confirm = Confirm {
            title: format!("Stop sharing {}?", creation.title),
            message: "The family link stops working straight away. If you approve the JIG again, \
                      it gets a new link."
                .into(),
            confirm_text: "Stop sharing".into(),
            cancel_text: "Cancel".into(),
        };
        let (state, id) = (Rc::clone(self), creation.id);
        spawn_local(async move {
            if confirm.confirm().await {
                state.change_creation(
                    class,
                    api::stop_sharing(class, id),
                    "The link is closed.".to_owned(),
                );
            }
        });
    }

    fn delete_creation(self: &Rc<Self>, class: ClassId, creation: &ClassCreation) {
        let confirm = Confirm {
            title: format!("Delete {}?", creation.title),
            message: "It goes from the student’s page too, with its feedback and family link. \
                      This can’t be undone."
                .into(),
            confirm_text: "Delete".into(),
            cancel_text: "Cancel".into(),
        };
        let (state, id) = (Rc::clone(self), creation.id);
        spawn_local(async move {
            if confirm.confirm().await {
                state.change_creation(
                    class,
                    api::delete_creation(class, id),
                    "JIG deleted.".to_owned(),
                );
            }
        });
    }

    fn send_feedback(self: &Rc<Self>, class: ClassId, form: &Rc<FeedbackForm>) {
        let sticker = form.sticker.get();
        let Some(comment) = validate_feedback(sticker, &form.comment.lock_ref()) else {
            return form
                .error
                .set(Some("Choose a sticker or write a comment first."));
        };
        form.error.set(None);
        let (state, form) = (Rc::clone(self), Rc::clone(form));
        self.run(async move {
            let req = FeedbackRequest { sticker, comment };
            match api::add_feedback(class, form.creation, req).await {
                Ok(()) => {
                    state.close();
                    state.refresh_creations(class).await;
                    state.say(format!(
                        "{} can see your feedback now.",
                        first_name(&form.student)
                    ));
                }
                // The window stays open with what the teacher typed
                Err(refusal) => form.error.set(Some(creation_refusal(refusal))),
            }
            Ok(())
        });
    }

    fn delete_feedback(self: &Rc<Self>, class: ClassId, creation: JigId, feedback: FeedbackId) {
        let confirm = Confirm {
            title: "Delete this feedback?".into(),
            message: "It goes from the student’s page too.".into(),
            confirm_text: "Delete".into(),
            cancel_text: "Cancel".into(),
        };
        let state = Rc::clone(self);
        spawn_local(async move {
            if confirm.confirm().await {
                state.change_creation(
                    class,
                    api::delete_feedback(class, creation, feedback),
                    "Feedback deleted.".to_owned(),
                );
            }
        });
    }

    fn student_name(&self, id: StudentId) -> String {
        match &*self.class.lock_ref() {
            Load::Ready(class) => class
                .students
                .iter()
                .find(|student| student.id == id)
                .map(|student| student.name.clone())
                .unwrap_or_default(),
            _ => String::new(),
        }
    }

    // On the class page

    pub(super) fn render_creations(self: &Rc<Self>, class: &Rc<Class>) -> Dom {
        let state = self;
        let class = Rc::clone(class);
        html!("section", {
            .class("wide")
            .attr("aria-labelledby", "creations-title")
            .child(html!("div", {
                .class("heading")
                .child(html!("h2" => HtmlElement, {
                    .attr("id", "creations-title")
                    .attr("tabindex", "-1")
                    .after_inserted(clone!(state => move |heading| {
                        *state.creations_heading.borrow_mut() = Some(heading);
                    }))
                    .text("JIGs they made ")
                    .child(html!("span", {
                        .text_signal(state.creations.signal_ref(|creations| match creations {
                            Load::Ready(creations) => format!("({})", creations.len()),
                            _ => String::new(),
                        }))
                    }))
                }))
            }))
            .child_signal(state.creations.signal_cloned().map(clone!(state => move |creations| {
                Some(match creations {
                    Load::Loading => html!("progress", {
                        .attr("aria-label", "Loading")
                    }),
                    Load::Refused(refusal) => html!("p", {
                        .class("note")
                        .text(refusal.message())
                    }),
                    Load::Ready(creations) if creations.is_empty() => html!("p", {
                        .class("note")
                        .text("When a student shows you a JIG, it appears here.")
                    }),
                    Load::Ready(creations) => state.render_creation_list(&class, creations),
                })
            })))
        })
    }

    fn render_creation_list(
        self: &Rc<Self>,
        class: &Rc<Class>,
        creations: Rc<Vec<ClassCreation>>,
    ) -> Dom {
        let state = self;
        let shown = map_ref! {
            let filter = state.filter.signal(),
            let student = state.only_student.signal() => (*filter, *student)
        };
        html!("div", {
            .child_signal(shown.map(clone!(state, class => move |(filter, student)| {
                // The numbers are for the chosen student too
                let theirs: Vec<_> = creations
                    .iter()
                    .filter(|creation| student.map_or(true, |id| creation.student_id == id))
                    .collect();
                let list: Vec<_> = theirs
                    .iter()
                    .filter(|creation| filter.fits(creation))
                    .map(|creation| Rc::new((*creation).clone()))
                    .collect();
                Some(html!("div", {
                    .child(html!("div", {
                        .class("tools")
                        .child(html!("div", {
                            .class("filter")
                            .attr("role", "group")
                            .attr("aria-label", "Which JIGs to show")
                            .children(Filter::ALL.map(|choice| {
                                let count = theirs.iter().filter(|c| choice.fits(c)).count();
                                html!("button", {
                                    .attr("type", "button")
                                    .attr("aria-pressed", if choice == filter { "true" } else { "false" })
                                    .text(&format!("{} ({count})", choice.label()))
                                    .event(clone!(state => move |_: events::Click| {
                                        state.filter.set_neq(choice);
                                        state.refocus(&state.creations_heading);
                                    }))
                                })
                            }))
                        }))
                        .apply_if(student.is_some(), |dom| dom.child(html!("button", {
                            .class("text-button")
                            .attr("type", "button")
                            .text("Show everyone’s")
                            .event(clone!(state => move |_: events::Click| {
                                state.only_student.set(None);
                                state.refocus(&state.creations_heading);
                            }))
                        })))
                    }))
                    .child(if list.is_empty() {
                        html!("p", {
                            .class("note")
                            .text(&match student {
                                Some(id) if theirs.is_empty() => format!(
                                    "{} hasn’t shown you a JIG yet.",
                                    first_name(&state.student_name(id))
                                ),
                                _ => "Nothing left here.".to_owned(),
                            })
                        })
                    } else {
                        html!("ul", {
                            .class("creations")
                            .children(list.into_iter().map(|creation| {
                                state.render_creation(&class, creation)
                            }))
                        })
                    })
                }))
            })))
        })
    }

    fn render_creation(self: &Rc<Self>, class: &Rc<Class>, creation: Rc<ClassCreation>) -> Dom {
        let state = self;
        let id = class.summary.id;
        let archived = class.summary.archived_at.is_some();
        let student = state.student_name(creation.student_id);
        let creation_id = creation.id;
        let approved = creation.state == StudentJigState::Approved;
        let button = clone!(state, creation, student => move |class: &str, label: &str, run: Box<dyn Fn()>| {
            html!("button", {
                .class(class)
                .attr("type", "button")
                .attr("aria-label", &format!("{label}: {} by {student}", creation.title))
                .prop_signal("disabled", state.busy.signal())
                .text(label)
                .event(move |_: events::Click| run())
            })
        });
        let approve = clone!(state, creation => move || state.approve(id, &creation));
        html!("li", {
            .child(html!("button", {
                .class("picture")
                .attr("type", "button")
                .attr("aria-label", &format!("Play {} by {student}", creation.title))
                .prop_signal("disabled", state.busy.signal())
                .apply(|dom| first_screen(dom, creation_id, creation.kind, async move {
                    api::play_creation(id, creation_id).await.ok().map(|play| play.url)
                }))
                .child(icon("fa-solid fa-play"))
                .event(clone!(state, creation => move |_: events::Click| {
                    state.watch(id, &creation, false);
                }))
            }))
            .child(html!("h3", {
                .attr("dir", "auto")
                .text(&creation.title)
            }))
            .child(html!("p", {
                .class("dim")
                .attr("dir", "auto")
                .text(&student)
            }))
            .child(button(
                "text-button",
                &match creation.feedback.len() {
                    0 => "Give feedback".to_owned(),
                    count => format!("Feedback ({count})"),
                },
                Box::new(clone!(state, creation, student => move || {
                    state.open(Dialog::Feedback(id, Rc::new(FeedbackForm {
                        creation: creation.id,
                        title: creation.title.clone(),
                        student: student.clone(),
                        sticker: Default::default(),
                        comment: Default::default(),
                        error: Default::default(),
                    })));
                })),
            ))
            .apply(|dom| match creation.family_token {
                Some(token) => dom
                    .child(html!("p", {
                        .class("approved")
                        .text("✓ Approved to share")
                    }))
                    .child(html!("div", {
                        .class("pair")
                        .child(button("text-button", "Copy link", Box::new(clone!(state => move || {
                            clipboard::write_text(&cards::family_url(token));
                            state.say("Link copied. Anyone who has it can play this JIG.");
                        }))))
                        .child(button("text-button", "Stop sharing", Box::new(clone!(state, creation => move || {
                            state.stop_sharing(id, &creation);
                        }))))
                    })),
                None if archived => dom,
                // The link lasts a year
                None if approved => dom
                    .child(html!("p", {
                        .class("dim")
                        .text("The family link has run out")
                    }))
                    .child(button("text-button", "Make a new link", Box::new(approve))),
                None => dom
                    .apply_if(creation.changed, |dom| dom.child(html!("p", {
                        .class("changed")
                        .text("Changed since you approved it, so the family link is closed")
                    })))
                    .child_signal(
                        state
                            .seen
                            .signal_ref(move |seen| seen.contains_key(&creation_id))
                            .dedupe()
                            .map(move |seen| {
                                // Approving starts with playing it, so the button says so
                                let label = if seen { "Approve to share" } else { "Play and approve" };
                                Some(button("button", label, Box::new(approve.clone())))
                            }),
                    ),
            })
            .child(html!("button", {
                .class("remove")
                .class("danger")
                .attr("type", "button")
                .attr("aria-label", &format!("Delete {} by {student}", creation.title))
                .prop_signal("disabled", state.busy.signal())
                .child(icon("fa-light fa-trash-can"))
                .event(clone!(state, creation => move |_: events::Click| {
                    state.delete_creation(id, &creation);
                }))
            }))
        })
    }

    // The window

    pub(super) fn render_feedback(self: &Rc<Self>, class: ClassId, form: Rc<FeedbackForm>) -> Dom {
        let state = self;
        html!("div", {
            .class("feedback")
            .child(html!("p", {
                .child(html!("bdi", {
                    .text(&form.title)
                }))
                .text(" by ")
                .child(html!("bdi", {
                    .text(&form.student)
                }))
            }))
            .child_signal(state.creations.signal_cloned().map(clone!(state, form => move |creations| {
                let Load::Ready(creations) = creations else {
                    return None;
                };
                let given = &creations.iter().find(|c| c.id == form.creation)?.feedback;
                (!given.is_empty()).then(|| html!("ul", {
                    .attr("aria-label", "Feedback so far")
                    .children(given.iter().map(|feedback| {
                        let (creation, feedback_id) = (form.creation, feedback.id);
                        html!("li", {
                            .children(feedback_contents(feedback))
                            .child(html!("button", {
                                .class("remove")
                                .class("danger")
                                .attr("type", "button")
                                .attr("aria-label", "Delete this feedback")
                                .prop_signal("disabled", state.busy.signal())
                                .child(icon("fa-light fa-trash-can"))
                                .event(clone!(state => move |_: events::Click| {
                                    state.delete_feedback(class, creation, feedback_id);
                                }))
                            }))
                        })
                    }))
                }))
            })))
            .child(html!("div", {
                .class("stickers")
                .attr("role", "group")
                .attr("aria-label", "Stickers")
                .children(FeedbackSticker::ALL.map(|sticker| html!("button", {
                    .attr("type", "button")
                    .attr_signal("aria-pressed", pressed(form.sticker.signal_ref(move |now| *now == Some(sticker))))
                    .child(sticker_picture(sticker, ""))
                    .child(html!("span", {
                        .text(sticker.label())
                    }))
                    .event(clone!(form => move |_: events::Click| {
                        let now = form.sticker.get();
                        form.sticker.set((now != Some(sticker)).then_some(sticker));
                        form.error.set(None);
                    }))
                })))
            }))
            .child(html!("label", {
                .class("field")
                .text("Comment")
                .child(html!("textarea" => HtmlTextAreaElement, {
                    .with_node!(area => {
                        .attr("rows", "3")
                        .attr("dir", "auto")
                        .attr("maxlength", &MAX_FEEDBACK_CHARS.to_string())
                        .event(clone!(form => move |_: events::Input| {
                            form.comment.set(area.value());
                            form.error.set(None);
                        }))
                    })
                }))
            }))
            .child(html!("p", {
                .class("error")
                .attr("role", "alert")
                .text_signal(form.error.signal().map(Option::unwrap_or_default))
            }))
            .child(html!("div", {
                .class("actions")
                .child(state.cancel_button("Cancel"))
                .child(html!("button", {
                    .class("button")
                    .attr("type", "button")
                    .prop_signal("disabled", state.busy.signal())
                    .text("Send feedback")
                    .event(clone!(state => move |_: events::Click| {
                        state.send_feedback(class, &form);
                    }))
                }))
            }))
        })
    }
}

fn creation_refusal(refusal: Refusal) -> &'static str {
    match refusal {
        Refusal::NotFound => {
            "That JIG isn’t here any more. The student may be changing it, or deleted it."
        }
        Refusal::Changed => "The student changed that JIG. Play it again before you approve it.",
        refusal => refusal.message(),
    }
}
