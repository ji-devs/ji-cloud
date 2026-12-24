use std::rc::Rc;

use super::{HebrewButtonOpened, HebrewButtons, Popup};
use dominator::traits::StaticEvent;
use utils::unwrap::UnwrapJiExt;
use wasm_bindgen::JsCast;
use web_sys::{window, DocumentFragment, Event, HtmlElement};

impl HebrewButtons {
    pub(super) fn on_action_click(self: &Rc<Self>, popup: Popup) {
        let _ = window()
            .unwrap_ji()
            .dispatch_event(&Event::new(HebrewButtonOpened::EVENT_TYPE).unwrap_ji());

        let mut active_popup = self.active_popup.lock_mut();

        *active_popup = match &*active_popup {
            Some(active_popup) if active_popup == &popup => None,
            _ => Some(popup),
        };
    }

    /// The field to type into, if there's a set one. `elem` is these buttons.
    pub(super) fn find_field(&self, elem: &HtmlElement) -> Option<HtmlElement> {
        elem.get_root_node()
            .dyn_ref::<DocumentFragment>()?
            .query_selector(self.field?)
            .ok()??
            .dyn_into()
            .ok()
    }

    /// The keyboard types into whatever has the focus, which a click on a button takes away
    pub(super) fn focus_field(&self, elem: &HtmlElement) {
        if let Some(field) = self.find_field(elem) {
            let _ = field.focus();
        }
    }
}
