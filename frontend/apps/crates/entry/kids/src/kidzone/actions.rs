use std::rc::Rc;

use gloo_timers::future::TimeoutFuture;
use shared::domain::student::{EntryCodeResponse, StudentAtDoor, StudentMe};
use utils::unwrap::UnwrapJiExt;
use wasm_bindgen::JsValue;
use wasm_bindgen_futures::spawn_local;

use super::{
    api::{self, Refusal},
    home::Home,
    scan::{Scanned, Scanner},
    state::{Door, KidZone, Screen},
};
use crate::play_code::state::PlayCode;

pub const CODE_DIGITS: usize = 6;
pub const PASSWORD_DIGITS: usize = 4;

const WRONG_CODE: &str = "That code didn’t work. Check your card and try again.";
const WRONG_PASSWORD: &str = "That’s not it. Check your card and try again.";
const WRONG_CARD: &str = "This card doesn’t work any more. Ask your teacher for a new one.";
const STUDENT_WAIT: &str = "Too many tries. Wait one minute, or ask your teacher.";
const NETWORK_WAIT: &str = "Too many wrong tries here. Wait a few minutes, or scan your card.";
const FAILED: &str = "That didn’t work. Check the internet and try again.";

/// The server signs a student out after an hour without a request. This does the same for a
/// screen that was left open.
const IDLE_MS: f64 = 60.0 * 60.0 * 1000.0;
/// How often the server hears that a student is still busy
const TELL_SERVER_MS: f64 = 10.0 * 60.0 * 1000.0;

/// Takes the card's secret out of the address, so it isn't left in the address bar or history.
pub fn take_card_token() -> Option<String> {
    let window = web_sys::window()?;
    let location = window.location();
    let token = location.hash().ok()?.strip_prefix("#card=")?.to_owned();
    let path = location.pathname().ok()?;
    window
        .history()
        .ok()?
        .replace_state_with_url(&JsValue::NULL, "", Some(&path))
        .ok()?;
    (!token.is_empty()).then_some(token)
}

impl KidZone {
    pub(super) fn start(self: &Rc<Self>, code: Option<String>, card: Option<String>) {
        let state = Rc::clone(self);
        spawn_local(async move {
            if let Some(token) = card {
                return state.use_card(token).await;
            }
            if let Some(code) = code.and_then(|code| code.parse().ok()) {
                return state.enter(code).await;
            }
            state.show_start().await;
        });
    }

    /// The student's page, or the code screen when nobody is signed in.
    async fn show_start(self: &Rc<Self>) {
        match api::me().await {
            Ok(Some(me)) => self.show_home(me),
            _ => self.show(Screen::Code),
        }
    }

    /// After a JIG is closed.
    pub(super) fn resume(self: &Rc<Self>) {
        let state = Rc::clone(self);
        self.show(Screen::Loading);
        spawn_local(async move { state.show_start().await });
    }

    pub(super) fn show(self: &Rc<Self>, screen: Screen) {
        self.typed.set(String::new());
        self.error.set(None);
        self.scanner.set(None);
        self.screen.set(screen);
    }

    /// After a JIG was shown to the teacher.
    pub(super) fn resume_after_showing(self: &Rc<Self>) {
        self.just_shown.set(true);
        self.resume();
    }

    fn show_home(self: &Rc<Self>, me: StudentMe) {
        let home = Rc::new(Home::new(me, self.just_shown.take()));
        self.show(Screen::Home(Rc::clone(&home)));
        self.load_given(Rc::clone(&home));
        self.load_made(home);
        self.last_active.set(js_sys::Date::now());
        self.watch_idle();
    }

    fn is_signed_in(&self) -> bool {
        matches!(*self.screen.lock_ref(), Screen::Home(_) | Screen::Studio(_))
    }

    fn watch_idle(self: &Rc<Self>) {
        if self.watching.replace(true) {
            return;
        }
        let state = Rc::downgrade(self);
        spawn_local(async move {
            let mut told_server = js_sys::Date::now();
            loop {
                TimeoutFuture::new(30_000).await;
                let Some(state) = state.upgrade() else {
                    return;
                };
                if !state.is_signed_in() {
                    state.watching.set(false);
                    return;
                }
                let (now, active) = (js_sys::Date::now(), state.last_active.get());
                if now - active > IDLE_MS {
                    state.sign_out();
                } else if active > told_server && now - told_server > TELL_SERVER_MS {
                    // Making a JIG can take longer than an hour without a single request, and then
                    // it couldn't be saved
                    let _ = api::me().await;
                    told_server = now;
                }
            }
        });
    }

    pub(super) fn press(self: &Rc<Self>, digit: char) {
        let digits = match *self.screen.lock_ref() {
            Screen::Code => CODE_DIGITS,
            Screen::Home(ref home) if home.is_typing_code() => CODE_DIGITS,
            Screen::Password(..) => PASSWORD_DIGITS,
            _ => return,
        };
        if self.busy.get() || !digit.is_ascii_digit() || self.typed.lock_ref().len() >= digits {
            return;
        }
        self.error.set_neq(None);
        self.typed.lock_mut().push(digit);
        if self.typed.lock_ref().len() == digits {
            self.submit();
        }
    }

    pub(super) fn backspace(self: &Rc<Self>) {
        if !self.busy.get() && !self.typed.lock_ref().is_empty() {
            self.typed.lock_mut().pop();
        }
    }

    pub(super) fn clear(self: &Rc<Self>) {
        self.typed.set(String::new());
        self.error.set(None);
    }

    fn submit(self: &Rc<Self>) {
        let state = Rc::clone(self);
        let typed = self.typed.get_cloned();
        let screen = self.screen.get_cloned();
        self.busy.set(true);
        spawn_local(async move {
            match screen {
                Screen::Password(door, student) => {
                    match api::sign_in(door.code, student.id, typed).await {
                        Ok(me) => state.show_home(me),
                        Err(refusal) => state.refuse(refusal, WRONG_PASSWORD),
                    }
                }
                Screen::Home(home) => state.enter_jig_code(&home, typed.parse().unwrap_ji()).await,
                _ => state.enter(typed.parse().unwrap_ji()).await,
            }
            state.busy.set(false);
        });
    }

    pub(super) fn refuse(self: &Rc<Self>, refusal: Refusal, wrong: &str) {
        self.typed.set(String::new());
        let message = match refusal {
            Refusal::Wrong => wrong,
            Refusal::StudentWait => STUDENT_WAIT,
            Refusal::NetworkWait => NETWORK_WAIT,
            _ => FAILED,
        };
        self.error.set(Some(message.to_owned()));
    }

    /// Opens whatever a six-digit code is for.
    async fn enter(self: &Rc<Self>, code: i32) {
        let refusal = match api::enter(code).await {
            Ok(EntryCodeResponse::Class(class)) => {
                return self.show(Screen::Name(Rc::new(Door {
                    code,
                    class,
                    search: Default::default(),
                })));
            }
            Ok(EntryCodeResponse::PlayCode) => Refusal::Wrong,
            Err(refusal) => refusal,
        };
        // Play codes keep working even when the network has to wait before trying class codes
        match PlayCode::open(code).await {
            Some(play) => self.show(Screen::Play(play)),
            None => {
                self.show(Screen::Code);
                self.refuse(refusal, WRONG_CODE);
            }
        }
    }

    async fn use_card(self: &Rc<Self>, token: String) {
        match api::sign_in_with_card(token).await {
            Ok(me) => self.show_home(me),
            Err(refusal) => {
                self.show(Screen::Code);
                self.refuse(refusal, WRONG_CARD);
            }
        }
    }

    pub(super) fn choose(self: &Rc<Self>, door: &Rc<Door>, student: &StudentAtDoor) {
        self.show(Screen::Password(Rc::clone(door), student.clone()));
    }

    pub(super) fn sign_out(self: &Rc<Self>) {
        self.show(Screen::Code);
        spawn_local(async {
            let _ = api::sign_out().await;
        });
    }

    pub(super) fn open_scanner(self: &Rc<Self>) {
        self.clear();
        let state = Rc::clone(self);
        self.scanner.set(Some(Scanner::new(move |found| {
            state.scanner.set(None);
            state.busy.set(true);
            let state = Rc::clone(&state);
            spawn_local(async move {
                match found {
                    Scanned::Card(token) => state.use_card(token).await,
                    Scanned::Code(code) => state.enter(code).await,
                }
                state.busy.set(false);
            });
        })));
    }
}
