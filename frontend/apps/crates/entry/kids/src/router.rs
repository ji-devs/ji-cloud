use crate::kidzone::{FamilyPage, KidZone};

use dominator::{html, Dom};
use futures_signals::signal::Signal;
use utils::{
    component::Component,
    routes::{KidsRoute, Route},
};

pub struct Router {}

impl Router {
    pub fn render(card: Option<String>) -> Dom {
        html!("main", {
            .child_signal(Self::dom_signal(card))
        })
    }

    fn dom_signal(mut card: Option<String>) -> impl Signal<Item = Option<Dom>> {
        dominator::routing::url().signal_ref(move |url| {
            let route = Route::from_url(url);
            match route {
                Route::Kids(route) => match route {
                    KidsRoute::StudentCode(code) => Some(KidZone::new(code, card.take()).render()),
                    KidsRoute::Family => Some(FamilyPage::new().render()),
                },
                _ => None,
            }
        })
    }
}
