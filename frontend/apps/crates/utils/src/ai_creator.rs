//! Whether to show the AI Creator entry points (Home button, Studio card).
//!
//! Off where `RemoteTarget::ai_creator_enabled()` is false. Otherwise the API is asked once per
//! page load (`GET /v1/ai-creator/suggestions`): 501 (no AI key) or 404 (an older API) hides
//! them. A signed-out visitor sees them without asking; the first API call of the AI Creator
//! then goes through sign-in. Until the answer arrives, they stay hidden.

use futures_signals::signal::{Mutable, Signal};
use shared::{api::endpoints::ai_creator, domain::ai_creator::SuggestionsPath};
use std::cell::RefCell;
use wasm_bindgen_futures::spawn_local;

use crate::{init::user::is_user_set, prelude::ApiEndpointExt, unwrap::UnwrapJiExt};

thread_local! {
    static AVAILABLE: RefCell<Option<Mutable<Option<bool>>>> = const { RefCell::new(None) };
}

fn available() -> Mutable<Option<bool>> {
    AVAILABLE.with(|cell| {
        if let Some(available) = &*cell.borrow() {
            return available.clone();
        }
        let available = Mutable::new(None);
        *cell.borrow_mut() = Some(available.clone());
        let enabled = crate::prelude::SETTINGS
            .get()
            .unwrap_ji()
            .remote_target
            .ai_creator_enabled();
        if !enabled {
            available.set(Some(false));
        } else if !is_user_set() {
            available.set(Some(true));
        } else {
            let available = available.clone();
            spawn_local(async move {
                let (_, status) =
                    ai_creator::Suggestions::api_with_auth_status(SuggestionsPath(), None).await;
                available.set(Some(!matches!(status, 404 | 501)));
            });
        }
        available
    })
}

/// True once the entry points may show
pub fn show_entry_points_signal() -> impl Signal<Item = bool> {
    available().signal_ref(|available| *available == Some(true))
}

/// Open the AI Creator (after the free-plan JIG limit check, as "Create a JIG" does)
pub fn open() {
    let jig_count = crate::init::user::with_user(|user| user.total_jig_count).unwrap_or(0);
    if !crate::paywall::can_create_jig(jig_count) {
        crate::paywall::dialog_limit(
            "Wanting to create more than 3 JIGs? Upgrade to Pro to create unlimited JIGs.",
        );
        return;
    }
    let url: String = crate::routes::Route::Asset(crate::routes::AssetRoute::AiCreator(
        crate::routes::AiCreatorRoute::Landing,
    ))
    .into();
    let _ = web_sys::window().unwrap_ji().location().set_href(&url);
}
