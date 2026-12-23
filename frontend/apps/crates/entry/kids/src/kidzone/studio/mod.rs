//! Where students make their JIGs, in three steps: choose an activity, make it, and tell people
//! what to do. A JIG has one activity, saved the same way as in the full studio.
//!
//! This is the frame around them. Each kind of activity has its own [`editor::Editor`].

mod cards;
mod dom;
mod drag;
mod editor;
mod pictures;
mod places;
mod poster;
mod puzzle;
mod scene;
mod tracing;
mod voice;

use std::{cell::RefCell, rc::Rc};

use editor::Editor;
use futures_signals::{
    map_ref,
    signal::{always, Mutable, Signal, SignalExt},
};
use pictures::Picker;
use shared::domain::{
    class::ClassAgeRange,
    jig::JigId,
    module::{ModuleBody, ModuleKind},
    student::{
        instructions_mut, StudentJig, StudentJigListResponse, StudentJigPlay,
        StudentJigSaveRequest, StudentJigState,
    },
};
use voice::{Recorder, Voice};
use wasm_bindgen_futures::spawn_local;

use super::{
    api::{self, Refusal},
    state::KidZone,
};

const FAILED: &str = "That didn’t work. Check the internet and try again.";
const SIGNED_OUT: &str = "You were signed out, so this can’t be saved. Tell your teacher.";
const ASK_TEACHER: &str = "You can’t make a new JIG right now. Ask your teacher.";
const LONGEST: &str = "That’s as long as it can be.";
const MODULE_OFF: &str = "Your class doesn’t make this kind of JIG now. Pick another one.";

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Step {
    Choose,
    Make,
    Say,
}

#[derive(Clone)]
enum Window {
    /// Leaving with changes that aren't saved
    Leave,
    /// Choosing a picture for one side of a row
    Picture(Rc<Picker>),
    Play(JigId, StudentJigPlay),
}

pub struct Studio {
    zone: Rc<KidZone>,
    age: ClassAgeRange,
    /// Up to 6: tapping letters and pictures instead of typing
    young: bool,
    modules: Vec<ModuleKind>,
    /// What the student's other JIGs are called
    titles: Vec<String>,
    step: Mutable<Step>,
    kind: Mutable<Option<ModuleKind>>,
    /// `None` until it's saved for the first time
    id: RefCell<Option<JigId>>,
    /// Who could see it when it was opened. Saving makes it a draft.
    opened_as: StudentJigState,
    /// As it was last saved, to keep what this studio doesn't show
    saved: RefCell<Option<ModuleBody>>,
    title: Mutable<String>,
    /// Making the activity. `None` until one is chosen.
    editor: Mutable<Option<Rc<dyn Editor>>>,
    instructions: Mutable<String>,
    /// The same, recorded
    said: Rc<Voice>,
    changed: Mutable<bool>,
    busy: Mutable<bool>,
    /// The microphone is on, or its recording is being saved
    recording: Mutable<bool>,
    recorder: Recorder,
    error: Mutable<Option<&'static str>>,
    window: Mutable<Option<Window>>,
}

impl Studio {
    /// To make a new JIG.
    pub(super) fn new(
        zone: &Rc<KidZone>,
        age: ClassAgeRange,
        made: &StudentJigListResponse,
    ) -> Rc<Self> {
        Rc::new(Self {
            zone: Rc::clone(zone),
            age,
            young: age == ClassAgeRange::UpToSix,
            modules: made.modules.clone(),
            titles: made.jigs.iter().map(|jig| jig.title.clone()).collect(),
            step: Mutable::new(Step::Choose),
            kind: Default::default(),
            id: Default::default(),
            opened_as: StudentJigState::Draft,
            saved: Default::default(),
            title: Default::default(),
            editor: Default::default(),
            instructions: Default::default(),
            said: Rc::new(Voice::optional(None)),
            changed: Default::default(),
            busy: Default::default(),
            recording: Default::default(),
            recorder: Default::default(),
            error: Default::default(),
            window: Default::default(),
        })
    }

    /// To go on with a JIG.
    pub(super) fn open(zone: &Rc<KidZone>, age: ClassAgeRange, jig: StudentJig) -> Rc<Self> {
        let StudentJig { summary, mut body } = jig;
        let editor = editor::open(&body, age);
        let instructions = instructions_mut(&mut body).cloned().unwrap_or_default();
        Rc::new(Self {
            zone: Rc::clone(zone),
            age,
            young: age == ClassAgeRange::UpToSix,
            modules: Vec::new(),
            titles: Vec::new(),
            step: Mutable::new(Step::Make),
            kind: Mutable::new(Some(summary.kind)),
            id: RefCell::new(Some(summary.id)),
            opened_as: summary.state,
            saved: RefCell::new(Some(body)),
            title: Mutable::new(summary.title),
            editor: Mutable::new(editor),
            instructions: Mutable::new(instructions.text.unwrap_or_default()),
            said: Rc::new(Voice::optional(instructions.audio)),
            changed: Default::default(),
            busy: Default::default(),
            recording: Default::default(),
            recorder: Default::default(),
            error: Default::default(),
            window: Default::default(),
        })
    }

    fn choose(&self, kind: ModuleKind) {
        // The four card activities share what was made so far
        let same = |old: ModuleKind| {
            old == kind || (cards::is_card_activity(old) && cards::is_card_activity(kind))
        };
        if !self.kind.get().is_some_and(same) {
            self.editor.set(editor::new(kind, self.age));
        }
        self.kind.set(Some(kind));
        self.error.set(None);
        self.step.set(Step::Make);
    }

    /// The name of a JIG that isn't given one. Numbered, so that no two look the same.
    fn usual_title(&self, kind: ModuleKind) -> String {
        let name = format!("My {}", kind.display_name());
        std::iter::once(name.clone())
            .chain((2..).map(|number| format!("{name} {number}")))
            .find(|title| !self.titles.contains(title))
            .unwrap_or(name)
    }

    fn change(&self) {
        self.changed.set_neq(true);
        self.error.set_neq(None);
    }

    fn back(self: &Rc<Self>) {
        let first = if self.id.borrow().is_some() {
            Step::Make
        } else {
            Step::Choose
        };
        match self.step.get() {
            step if step == first => self.leave(),
            Step::Say => self.step.set(Step::Make),
            _ => self.step.set(Step::Choose),
        }
        self.error.set(None);
    }

    fn leave(self: &Rc<Self>) {
        if self.changed.get() {
            self.window.set(Some(Window::Leave));
        } else {
            self.zone.resume();
        }
    }

    /// Everything the activity needs is there.
    fn is_ready(&self) -> impl Signal<Item = bool> {
        self.editor.signal_cloned().switch(|editor| match editor {
            Some(editor) => editor.ready(),
            None => always(false).boxed_local(),
        })
    }

    /// Saving, or recording, which would be lost.
    fn is_busy(&self) -> impl Signal<Item = bool> {
        map_ref! {
            let busy = self.busy.signal(),
            let recording = self.recording.signal() =>
            *busy || *recording
        }
    }

    /// Saves if anything changed. Returns the JIG, or shows what went wrong.
    async fn save(self: &Rc<Self>) -> Option<JigId> {
        let id = *self.id.borrow();
        if let (Some(id), false) = (id, self.changed.get()) {
            return Some(id);
        }
        let kind = self.kind.get()?;
        let title = match self.title.lock_ref().trim() {
            "" => self.usual_title(kind),
            title => title.to_owned(),
        };
        let mut body = self
            .editor
            .get_cloned()?
            .write(kind, self.saved.borrow().as_ref())?;
        if let Some(assist) = instructions_mut(&mut body) {
            let text = self.instructions.lock_ref().trim().to_owned();
            assist.text = (!text.is_empty()).then_some(text);
            assist.audio = self.said.audio.get_cloned();
        }
        let req = StudentJigSaveRequest {
            title,
            body: body.clone(),
        };
        // Changes made while it's being saved count as new ones
        self.changed.set(false);
        let result = match id {
            Some(id) => api::save_jig(id, req).await.map(|()| id),
            None => api::create_jig(req).await,
        };
        match result {
            Ok(id) => {
                *self.id.borrow_mut() = Some(id);
                *self.saved.borrow_mut() = Some(body);
                Some(id)
            }
            Err(refusal) => {
                self.changed.set(true);
                self.refuse(refusal);
                None
            }
        }
    }

    fn refuse(&self, refusal: Refusal) {
        self.window.set(None);
        self.error.set(Some(match refusal {
            Refusal::Wrong => SIGNED_OUT,
            Refusal::AskTeacher => ASK_TEACHER,
            Refusal::ModuleOff => MODULE_OFF,
            _ => FAILED,
        }));
    }

    /// Does one thing at a time, with the buttons off meanwhile.
    fn run(self: &Rc<Self>, job: impl std::future::Future<Output = ()> + 'static) {
        if self.busy.replace(true) {
            return;
        }
        let state = Rc::clone(self);
        spawn_local(async move {
            job.await;
            state.busy.set(false);
        });
    }

    fn try_it(self: &Rc<Self>) {
        let state = Rc::clone(self);
        self.run(async move {
            let Some(id) = state.save().await else {
                return;
            };
            match api::play_jig(id).await {
                Ok(play) => state.window.set(Some(Window::Play(id, play))),
                Err(refusal) => state.refuse(refusal),
            }
        });
    }

    fn save_and_leave(self: &Rc<Self>) {
        let state = Rc::clone(self);
        self.run(async move {
            if state.save().await.is_some() {
                state.zone.resume();
            }
        });
    }

    fn show_teacher(self: &Rc<Self>) {
        let state = Rc::clone(self);
        self.run(async move {
            let Some(id) = state.save().await else {
                return;
            };
            match api::submit_jig(id).await {
                Ok(()) => state.zone.resume_after_showing(),
                Err(refusal) => state.refuse(refusal),
            }
        });
    }
}
