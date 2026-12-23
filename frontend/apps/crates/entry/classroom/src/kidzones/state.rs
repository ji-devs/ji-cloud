use std::{
    cell::{Cell, RefCell},
    collections::HashMap,
    rc::Rc,
};

use futures_signals::signal::Mutable;
use shared::domain::{
    class::{Class, ClassAgeRange, ClassId, ClassSummary, GivenJig, StudentId},
    jig::JigId,
    module::ModuleKind,
    student::ClassCreation,
};
use web_sys::HtmlElement;

use super::{
    api::Refusal,
    creations::{FeedbackForm, Filter, Watching},
    give::Picker,
};

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Page {
    Home,
    List,
    Class(ClassId),
}

#[derive(Clone)]
pub enum Load<T> {
    Loading,
    Ready(T),
    Refused(Refusal),
}

pub struct KidZones {
    pub(super) page: Page,
    /// The list page
    pub(super) classes: Mutable<Load<Rc<Vec<ClassSummary>>>>,
    pub(super) search: Mutable<String>,
    pub(super) show_archived: Mutable<bool>,
    /// The class whose menu is open
    pub(super) menu: Mutable<Option<ClassId>>,
    /// The class page
    pub(super) class: Mutable<Load<Rc<Class>>>,
    pub(super) all_students: Mutable<bool>,
    /// The JIGs given to it
    pub(super) given: Mutable<Load<Rc<Vec<GivenJig>>>>,
    pub(super) given_heading: RefCell<Option<HtmlElement>>,
    /// What the students made and showed
    pub(super) creations: Mutable<Load<Rc<Vec<ClassCreation>>>>,
    pub(super) creations_heading: RefCell<Option<HtmlElement>>,
    pub(super) filter: Mutable<Filter>,
    pub(super) only_student: Mutable<Option<StudentId>>,
    /// The version of each creation that the teacher played last
    pub(super) seen: Mutable<HashMap<JigId, i32>>,
    pub(super) watching: Mutable<Option<Watching>>,
    /// The JIG the teacher is looking at
    pub(super) playing: Mutable<Option<JigId>>,

    pub(super) dialog: Mutable<Option<Dialog>>,
    /// What had focus before the dialog opened, to give it back
    pub(super) opener: Cell<Option<HtmlElement>>,
    /// A request is running, so buttons that would send another are off
    pub(super) busy: Mutable<bool>,
    pub(super) toast: Mutable<Option<String>>,
    pub(super) toast_count: Cell<u32>,
}

#[derive(Clone)]
pub enum Dialog {
    /// Introduction slides, with the current one
    Tour(Mutable<usize>),
    Create(Rc<CreateForm>),
    /// A class was just made
    Live(Rc<Class>),
    Cards(Rc<Class>),
    Manage(Rc<Manage>),
    Give(Rc<Picker>),
    Instructions(ClassId, Rc<GivenJig>),
    Feedback(ClassId, Rc<FeedbackForm>),
}

#[derive(Default)]
pub struct CreateForm {
    pub name: Mutable<String>,
    pub age: Mutable<Option<ClassAgeRange>>,
    pub modules: Mutable<Vec<ModuleKind>>,
    pub students: Mutable<String>,
    pub error: Mutable<Option<String>>,
}

pub struct Manage {
    pub class: Mutable<Rc<Class>>,
    pub add: Mutable<String>,
    pub error: Mutable<Option<String>>,
}

impl KidZones {
    pub fn new(page: Page) -> Rc<Self> {
        let state = Rc::new(Self {
            page,
            classes: Mutable::new(Load::Loading),
            search: Default::default(),
            show_archived: Default::default(),
            menu: Default::default(),
            class: Mutable::new(Load::Loading),
            all_students: Default::default(),
            given: Mutable::new(Load::Loading),
            creations: Mutable::new(Load::Loading),
            creations_heading: Default::default(),
            filter: Mutable::new(Filter::All),
            only_student: Default::default(),
            seen: Default::default(),
            watching: Default::default(),
            playing: Default::default(),
            dialog: Mutable::new(None),
            given_heading: Default::default(),
            opener: Default::default(),
            busy: Default::default(),
            toast: Default::default(),
            toast_count: Default::default(),
        });
        state.refresh(true);
        state
    }
}
