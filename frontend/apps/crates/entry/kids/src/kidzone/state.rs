use std::{cell::Cell, rc::Rc};

use futures_signals::signal::Mutable;
use shared::domain::student::{ClassDoor, StudentAtDoor};

use super::{home::Home, scan::Scanner, studio::Studio};
use crate::play_code::state::PlayCode;

pub struct KidZone {
    pub(super) screen: Mutable<Screen>,
    /// Digits typed on the number pad
    pub(super) typed: Mutable<String>,
    pub(super) error: Mutable<Option<String>>,
    /// A code or password is being checked, so the pad is off
    pub(super) busy: Mutable<bool>,
    pub(super) scanner: Mutable<Option<Rc<Scanner>>>,
    /// When the student last touched anything, for signing out an unattended screen
    pub(super) last_active: Cell<f64>,
    /// Only one timer looks at that
    pub(super) watching: Cell<bool>,
    /// The student just showed a JIG to their teacher, so their page says it worked
    pub(super) just_shown: Cell<bool>,
}

#[derive(Clone)]
pub enum Screen {
    Loading,
    Code,
    Name(Rc<Door>),
    Password(Rc<Door>, StudentAtDoor),
    Home(Rc<Home>),
    /// Making a JIG
    Studio(Rc<Studio>),
    /// A JIG, whether or not someone is signed in
    Play(Rc<PlayCode>),
}

/// A class whose code was typed
pub struct Door {
    pub code: i32,
    pub class: ClassDoor,
    pub search: Mutable<String>,
}

impl KidZone {
    /// `code` comes from the address, as in a class's QR code. `card` is the secret in a
    /// student's own QR code.
    pub fn new(code: Option<String>, card: Option<String>) -> Rc<Self> {
        let state = Rc::new(Self {
            screen: Mutable::new(Screen::Loading),
            typed: Default::default(),
            error: Default::default(),
            busy: Default::default(),
            scanner: Default::default(),
            last_active: Cell::new(js_sys::Date::now()),
            watching: Default::default(),
            just_shown: Default::default(),
        });
        state.start(code, card);
        state
    }
}
