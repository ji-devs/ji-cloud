//! A JIG that a student made, as students, teachers and families see it.

use dominator::{html, Dom};
use shared::domain::{
    asset::DraftOrLive,
    jig::JigId,
    module::ModuleKind,
    student::{FeedbackSticker, StudentJigFeedback},
};
use utils::asset::JigPlayerOptions;

use super::art;
use crate::player_popup::{PlayerPopup, PreviewPopupCallbacks};

/// Stands in for a screenshot, which these JIGs don't have: they're private.
pub fn activity_picture(kind: ModuleKind) -> Dom {
    html!("img-ui", {
        .prop("path", format!("entry/jig/modules/large/{}.svg", kind.as_str()))
        .attr("aria-hidden", "true")
    })
}

/// Plays it. `play_url` comes from the server, and has a pass in it.
pub fn render_player(id: JigId, play_url: String, on_close: impl Fn() + 'static) -> Dom {
    let options = JigPlayerOptions {
        draft_or_live: DraftOrLive::Draft,
        is_student: true,
        quota: false,
        ..Default::default()
    };
    PlayerPopup::new_signed_url(
        id.into(),
        play_url,
        options.into(),
        PreviewPopupCallbacks::new(on_close),
    )
    .render(None)
}

/// A sticker's picture. `alt` says what it is when there are no words next to it.
pub fn sticker_picture(sticker: FeedbackSticker, alt: &str) -> Dom {
    html!("img", {
        .attr("alt", alt)
        .attr("src", &art::sticker_url(sticker))
    })
}

/// What the teacher said, in words.
pub fn feedback_words(feedback: &StudentJigFeedback) -> String {
    if feedback.comment.is_empty() {
        feedback
            .sticker
            .map_or("", FeedbackSticker::label)
            .to_owned()
    } else {
        feedback.comment.clone()
    }
}

/// What the teacher said: the sticker, with the comment or the sticker's name next to it.
pub fn feedback_contents(feedback: &StudentJigFeedback) -> Vec<Dom> {
    let has_comment = !feedback.comment.is_empty();
    let label = feedback.sticker.map_or("", FeedbackSticker::label);
    let mut contents = Vec::new();
    if let Some(sticker) = feedback.sticker {
        contents.push(sticker_picture(
            sticker,
            if has_comment { label } else { "" },
        ));
    }
    contents.push(html!("span", {
        .attr("dir", "auto")
        .text(&feedback_words(feedback))
    }));
    contents
}
