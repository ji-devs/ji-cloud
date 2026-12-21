//! "Edit a copy with AI": the workspace. The source image is never changed: the admin edits a
//! copy, and "Save as new image" creates a new image.

mod actions;
mod dom;
mod save;
mod state;

pub use dom::AiEditDom;
