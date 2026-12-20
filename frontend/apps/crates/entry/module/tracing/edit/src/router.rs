use shared::domain::module::ModuleKind;
use std::rc::Rc;
use utils::routes::{ModuleRoute, Route};

use super::state::{create_state, AppState};
use components::module::_common::edit::entry::dom::render_page_body;
use dominator::clone;
use dominator_helpers::futures::AsyncLoader;
use futures_signals::signal::SignalExt;
use std::cell::RefCell;

pub struct Router {
    loader: AsyncLoader,
    app: RefCell<Option<Rc<AppState>>>,
}

impl Router {
    pub fn new() -> Self {
        Self {
            loader: AsyncLoader::new(),
            app: RefCell::new(None),
        }
    }
}

pub fn render(state: Rc<Router>) {
    // ?debug=gallery shows every built-in glyph instead of the editor
    if crate::debug::query_param("debug").as_deref() == Some("gallery") {
        crate::gallery::render();
        return;
    }
    state.loader.load(
        dominator::routing::url()
            .signal_ref(|url| Route::from_url(url))
            .for_each(clone!(state => move |route| {
                if let Route::Module(ModuleRoute::Edit(ModuleKind::Tracing, asset_id, module_id)) = route {
                    let app = create_state(asset_id, module_id);
                    render_page_body(app.clone());
                    *state.app.borrow_mut() = Some(app);
                }
                async {}
            })),
    );
}
