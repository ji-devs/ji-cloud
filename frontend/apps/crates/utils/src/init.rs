pub mod analytics;
pub mod settings;
pub mod user;

pub async fn init() {
    crate::jig_pass::take();
    if !is_students_page() {
        analytics::init();
    }
    settings::init().await;
    user::init().await;
}

/// The KidZone and students' own JIGs, which hold children's names and work. Nothing about them
/// goes to an outside service.
pub(crate) fn is_students_page() -> bool {
    crate::jig_pass::get().is_some()
        || web_sys::window()
            .and_then(|window| window.location().pathname().ok())
            .is_some_and(|path| path.starts_with("/kids"))
}
