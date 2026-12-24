use std::{cell::RefCell, rc::Rc};

use components::{confirm::Confirm, kidzone::cards};
use dominator::clone;
use futures_signals::signal::Mutable;
use gloo_timers::future::TimeoutFuture;
use shared::domain::{
    class::{
        validate_class_name, validate_student_name, Class, ClassAgeRange, ClassCreateRequest,
        ClassId, ClassSummary, ClassUpdateRequest, Student,
    },
    module::ModuleKind,
};
use utils::{
    clipboard, paywall,
    routes::{ClassroomRoute, Route},
};
use wasm_bindgen::{prelude::Closure, JsCast};
use wasm_bindgen_futures::spawn_local;
use web_sys::{Document, Element, Event, HtmlElement};

use super::{
    api::{self, Refusal},
    names,
    state::{CreateForm, Dialog, KidZones, Load, Manage, Page},
};

pub(super) fn focused() -> Option<HtmlElement> {
    let mut element = web_sys::window()?.document()?.active_element()?;
    while let Some(inner) = element.shadow_root().and_then(|root| root.active_element()) {
        element = inner;
    }
    element.dyn_into().ok()
}

impl KidZones {
    /// Loads what this page shows. `first` also opens the introduction for a teacher with nothing
    /// yet.
    pub(super) fn refresh(self: &Rc<Self>, first: bool) {
        let state = Rc::clone(self);
        spawn_local(async move {
            match state.page {
                Page::Home => {}
                Page::List => match api::list().await {
                    Ok(classes) => {
                        if first && classes.is_empty() {
                            state.open(Dialog::Tour(Mutable::new(0)));
                        }
                        state.classes.set(Load::Ready(Rc::new(classes)));
                    }
                    Err(refusal) => state.classes.set(Load::Refused(refusal)),
                },
                Page::Class(id) => match api::get(id).await {
                    Ok(class) => {
                        state.class.set(Load::Ready(Rc::new(class)));
                        futures::join!(state.refresh_given(id), state.refresh_creations(id));
                    }
                    Err(refusal) => state.class.set(Load::Refused(refusal)),
                },
            }
        });
    }

    pub(super) fn open(self: &Rc<Self>, dialog: Dialog) {
        self.menu.set(None);
        if self.dialog.lock_ref().is_none() {
            // From a menu, the item is gone by now, and the menu's button is already remembered
            if let Some(element) = focused().filter(|element| element.tag_name() != "BODY") {
                self.opener.set(Some(element));
            }
        }
        self.dialog.set(Some(dialog));
    }

    pub(super) fn close(self: &Rc<Self>) {
        self.dialog.set(None);
        if let Some(opener) = self.opener.take() {
            spawn_local(async move {
                // Nothing behind the dialog can take focus until it's gone
                TimeoutFuture::new(50).await;
                if opener.is_connected() {
                    let _ = opener.focus();
                }
            });
        }
    }

    /// After a list is drawn again: a button in it that had focus is gone, so its heading gets it.
    pub(super) fn refocus(self: &Rc<Self>, heading: &RefCell<Option<HtmlElement>>) {
        let heading = heading.borrow().clone();
        spawn_local(async move {
            TimeoutFuture::new(100).await;
            if focused().map_or(true, |element| element.tag_name() == "BODY") {
                if let Some(heading) = heading {
                    let _ = heading.focus();
                }
            }
        });
    }

    pub(super) fn say(self: &Rc<Self>, message: impl Into<String>) {
        let id = self.toast_count.get() + 1;
        self.toast_count.set(id);
        self.toast.set(Some(message.into()));
        let state = Rc::clone(self);
        spawn_local(async move {
            TimeoutFuture::new(5_000).await;
            if state.toast_count.get() == id {
                state.toast.set(None);
            }
        });
    }

    /// Runs one request at a time, and says why if it was refused.
    pub(super) fn run<F>(self: &Rc<Self>, request: F)
    where
        F: std::future::Future<Output = Result<(), Refusal>> + 'static,
    {
        if self.busy.replace(true) {
            return;
        }
        let state = Rc::clone(self);
        spawn_local(async move {
            let result = request.await;
            state.busy.set(false);
            if let Err(refusal) = result {
                state.say(refusal.message());
            }
        });
    }

    pub(super) fn copy_code(self: &Rc<Self>, code: &str) {
        clipboard::write_text(code);
        self.say(format!("Class code {code} copied."));
    }

    /// Makes the "Copy link" buttons in the preview of the cards work.
    pub(super) fn copy_links(self: &Rc<Self>, preview: &Document) {
        let state = Rc::clone(self);
        let on_click = Closure::<dyn FnMut(Event)>::new(move |e: Event| {
            // Not `dyn_into`: the preview's elements belong to another window, so it would fail
            let button = e
                .target()
                .map(|target| target.unchecked_into::<Element>())
                .filter(|target| target.has_attribute(cards::COPY_LINK));
            let Some(button) = button else {
                return;
            };
            clipboard::write_text(&button.get_attribute(cards::COPY_LINK).unwrap_or_default());
            state.say(format!(
                "Link for {} copied.",
                button.get_attribute(cards::COPY_NAME).unwrap_or_default()
            ));
        });
        let _ = preview
            .add_event_listener_with_callback("click", on_click.into_js_value().unchecked_ref());
    }

    pub(super) fn start_create(self: &Rc<Self>) {
        if !paywall::can_create_classes() {
            self.close();
            paywall::dialog_limit(
                "KidZones are part of our Pro and school plans.
                Upgrade now to give your students their own place to play and create.",
            );
            return;
        }
        self.open(Dialog::Create(Default::default()));
    }

    pub(super) fn create(self: &Rc<Self>, form: &Rc<CreateForm>) {
        let students = names::parse(&form.students.lock_ref(), &[]);
        let name = match validate_class_name(&form.name.lock_ref()) {
            Ok(name) => name,
            Err(_) => return form.error.set(Some("Give your KidZone a name.".into())),
        };
        let Some(age_range) = form.age.get() else {
            return form
                .error
                .set(Some("Choose how old the students are.".into()));
        };
        if let Some(problem) = students.problem {
            return form.error.set(Some(problem));
        }
        if students.names.is_empty() {
            return form
                .error
                .set(Some("Add at least one student name.".into()));
        }
        form.error.set(None);

        let req = ClassCreateRequest {
            name,
            age_range,
            modules: Some(form.modules.get_cloned()),
            students: students.names,
        };
        let (state, form) = (Rc::clone(self), Rc::clone(form));
        self.run(async move {
            match api::create(req).await {
                Ok(class) => {
                    state.refresh(false);
                    state.open(Dialog::Live(Rc::new(class)));
                }
                // The form stays open with everything the teacher typed
                Err(refusal) => form.error.set(Some(refusal.message().into())),
            }
            Ok(())
        });
    }

    /// Leaves the "your KidZone is live" message for the new class's page.
    pub(super) fn go_to_class(self: &Rc<Self>, id: ClassId) {
        self.close();
        if self.page != Page::Class(id) {
            dominator::routing::go_to_url(&Route::Classroom(ClassroomRoute::Class(id)).to_string());
        }
    }

    /// Opens a dialog that needs the whole class, from the list.
    pub(super) fn open_with_class(
        self: &Rc<Self>,
        id: ClassId,
        dialog: impl FnOnce(Rc<Class>) -> Dialog + 'static,
    ) {
        let state = Rc::clone(self);
        self.run(async move {
            let class = api::get(id).await?;
            state.open(dialog(Rc::new(class)));
            Ok(())
        });
    }

    pub(super) fn archive(self: &Rc<Self>, class: &ClassSummary) {
        self.menu.set(None);
        let (state, id) = (Rc::clone(self), class.id);
        let confirm = Confirm {
            title: format!("Archive {}?", class.name),
            message: "Students can’t sign in any more. You can still see the KidZone and \
                      everything in it. This can’t be undone."
                .into(),
            confirm_text: "Archive".into(),
            cancel_text: "Cancel".into(),
        };
        spawn_local(async move {
            if confirm.confirm().await {
                state.run(clone!(state => async move {
                    api::archive(id).await?;
                    state.close();
                    state.refresh(false);
                    state.say("KidZone archived.");
                    Ok(())
                }));
            }
        });
    }

    pub(super) fn delete(self: &Rc<Self>, class: &ClassSummary) {
        self.menu.set(None);
        let (state, id) = (Rc::clone(self), class.id);
        let confirm = Confirm {
            title: format!("Delete {}?", class.name),
            message: "The KidZone, its students and everything they made will be gone for good. \
                      This can’t be undone."
                .into(),
            confirm_text: "Delete".into(),
            cancel_text: "Cancel".into(),
        };
        spawn_local(async move {
            if confirm.confirm().await {
                state.run(clone!(state => async move {
                    api::delete(id).await?;
                    state.close();
                    state.say("KidZone deleted.");
                    if let Page::Class(_) = state.page {
                        dominator::routing::go_to_url(
                            &Route::Classroom(ClassroomRoute::Classes).to_string(),
                        );
                    } else {
                        state.refresh(false);
                    }
                    Ok(())
                }));
            }
        });
    }

    // Manage

    pub(super) fn manage(self: &Rc<Self>, class: Rc<Class>) {
        self.open(manage_dialog(class));
    }

    /// Fetches the class again for the Manage window, and updates the page behind it.
    async fn reload(self: &Rc<Self>, manage: &Manage) -> Result<(), Refusal> {
        let id = manage.class.lock_ref().summary.id;
        manage.class.set(Rc::new(api::get(id).await?));
        self.refresh(false);
        Ok(())
    }

    fn update(self: &Rc<Self>, manage: &Rc<Manage>, req: ClassUpdateRequest) {
        let (state, manage) = (Rc::clone(self), Rc::clone(manage));
        let id = manage.class.lock_ref().summary.id;
        self.run(async move {
            let result = api::update(id, req).await;
            // Also after a refusal, so the window shows what is really saved
            state.reload(&manage).await?;
            result?;
            state.say("Saved.");
            Ok(())
        });
    }

    pub(super) fn rename(self: &Rc<Self>, manage: &Rc<Manage>, name: &str) {
        let Ok(name) = validate_class_name(name) else {
            // Puts the old name back
            manage.class.set(manage.class.get_cloned());
            return self.say("A KidZone needs a name.");
        };
        if name != manage.class.lock_ref().summary.name {
            self.update(
                manage,
                ClassUpdateRequest {
                    name: Some(name),
                    ..Default::default()
                },
            );
        }
    }

    pub(super) fn set_age(self: &Rc<Self>, manage: &Rc<Manage>, age: ClassAgeRange) {
        if age != manage.class.lock_ref().summary.age_range {
            self.update(
                manage,
                ClassUpdateRequest {
                    age_range: Some(age),
                    ..Default::default()
                },
            );
        }
    }

    pub(super) fn set_modules(self: &Rc<Self>, manage: &Rc<Manage>, modules: Vec<ModuleKind>) {
        if modules.is_empty() {
            manage.class.set(manage.class.get_cloned());
            return self.say("Leave at least one activity on.");
        }
        self.update(
            manage,
            ClassUpdateRequest {
                modules: Some(modules),
                ..Default::default()
            },
        );
    }

    pub(super) fn add_students(self: &Rc<Self>, manage: &Rc<Manage>) {
        let class = manage.class.get_cloned();
        let existing: Vec<String> = class.students.iter().map(|s| s.name.clone()).collect();
        let parsed = names::parse(&manage.add.lock_ref(), &existing);
        if let Some(problem) = parsed.problem {
            return manage.error.set(Some(problem));
        }
        if parsed.names.is_empty() {
            return manage.error.set(Some("Type at least one name.".into()));
        }
        manage.error.set(None);

        let (state, manage) = (Rc::clone(self), Rc::clone(manage));
        self.run(async move {
            let count = parsed.names.len();
            match api::add_students(class.summary.id, parsed.names).await {
                Ok(class) => {
                    manage.class.set(Rc::new(class));
                    manage.add.set(String::new());
                    state.refresh(false);
                    let students = if count == 1 { "student" } else { "students" };
                    state.say(format!(
                        "{count} {students} added. Remember to print their cards."
                    ));
                }
                Err(refusal) => manage.error.set(Some(refusal.message().into())),
            }
            Ok(())
        });
    }

    pub(super) fn rename_student(
        self: &Rc<Self>,
        manage: &Rc<Manage>,
        student: &Student,
        name: &str,
    ) {
        let Ok(name) = validate_student_name(name) else {
            manage.class.set(manage.class.get_cloned());
            return self.say("A student needs a name.");
        };
        if name == student.name {
            return;
        }
        let (state, manage, student) = (Rc::clone(self), Rc::clone(manage), student.id);
        let class = manage.class.lock_ref().summary.id;
        self.run(async move {
            let result = api::rename_student(class, student, name).await;
            state.reload(&manage).await?;
            result?;
            state.say("Saved.");
            Ok(())
        });
    }

    pub(super) fn remove_student(self: &Rc<Self>, manage: &Rc<Manage>, student: &Student) {
        let confirm = Confirm {
            title: format!("Remove {}?", student.name),
            message: "The student and everything they made will be gone for good.".into(),
            confirm_text: "Remove".into(),
            cancel_text: "Cancel".into(),
        };
        let (state, manage, student) = (Rc::clone(self), Rc::clone(manage), student.clone());
        spawn_local(async move {
            if confirm.confirm().await {
                state.run(clone!(state => async move {
                    let class = manage.class.lock_ref().summary.id;
                    api::delete_student(class, student.id).await?;
                    state.reload(&manage).await?;
                    state.say(format!("{} removed.", student.name));
                    Ok(())
                }));
            }
        });
    }

    pub(super) fn new_password(self: &Rc<Self>, manage: &Rc<Manage>, student: &Student) {
        let confirm = Confirm {
            title: format!("New password for {}?", student.name),
            message: "Their old password and card stop working, so print a new card.".into(),
            confirm_text: "New password".into(),
            cancel_text: "Cancel".into(),
        };
        let (state, manage, student) = (Rc::clone(self), Rc::clone(manage), student.clone());
        spawn_local(async move {
            if confirm.confirm().await {
                state.run(clone!(state => async move {
                    let class = manage.class.lock_ref().summary.id;
                    api::new_password(class, student.id).await?;
                    state.reload(&manage).await?;
                    state.say(format!("New password for {}. Print a new card.", student.name));
                    Ok(())
                }));
            }
        });
    }
}

pub(super) fn manage_dialog(class: Rc<Class>) -> Dialog {
    Dialog::Manage(Rc::new(Manage {
        class: Mutable::new(class),
        add: Default::default(),
        error: Default::default(),
    }))
}
