//! The pass that lets a player open a student's JIG.
//!
//! The API puts it in the player's address, after the `#` so that it stays out of server logs. The
//! player sends it with every request, and hands it on to the activity's iframe.

use once_cell::unsync::OnceCell;
use wasm_bindgen::JsValue;

const PREFIX: &str = "#pass=";

thread_local! {
    static PASS: OnceCell<String> = const { OnceCell::new() };
}

/// Takes the pass out of this page's address, if it was opened with one. Before anything that
/// reports the address, such as analytics.
pub fn take() {
    let Some(window) = web_sys::window() else {
        return;
    };
    let location = window.location();
    let (Ok(hash), Ok(path), Ok(query)) = (location.hash(), location.pathname(), location.search())
    else {
        return;
    };
    let Some(pass) = hash.strip_prefix(PREFIX) else {
        return;
    };
    PASS.with(|stored| {
        let _ = stored.set(pass.to_owned());
    });
    if let Ok(history) = window.history() {
        let address = format!("{path}{query}");
        let _ = history.replace_state_with_url(&JsValue::NULL, "", Some(&address));
    }
}

/// This page's pass, if it was opened with one.
pub fn get() -> Option<String> {
    PASS.with(|pass| pass.get().cloned())
}

/// The pass in a player's address from the API.
pub fn from_address(address: &str) -> Option<&str> {
    address.split_once(PREFIX).map(|(_, pass)| pass)
}

/// Hands this page's pass on to a page it embeds, which is then for a student too.
pub fn add_to(url: &web_sys::Url) {
    if let Some(pass) = get() {
        add_pass_to(url, &pass);
    }
}

/// Hands a pass on to a page this one embeds.
pub fn add_pass_to(url: &web_sys::Url, pass: &str) {
    url.search_params().set("is_student", "true");
    url.set_hash(&format!("{PREFIX}{pass}"));
}
