//! KidZone, the student side of ClassMate, at `/kids`. One box takes class codes and play codes.

mod actions;
mod aloud;
mod api;
mod dom;
mod family;
mod home;
mod scan;
mod state;
mod studio;

pub use actions::take_card_token;
pub use family::FamilyPage;
pub use state::KidZone;
