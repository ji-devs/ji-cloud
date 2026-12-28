//! What admins show to, or hide from, everybody who isn't an admin.
//!
//! Hiding a thing stops new uses of it. What people already made with it stays, plays and can be
//! changed.

use super::module::ModuleKind;
use crate::config::RemoteTarget;
use macros::make_path_parts;
use serde::{Deserialize, Serialize};

/// The activities that can be hidden: every kind that people can add to a JIG, but not its cover.
pub const HIDEABLE_MODULES: [ModuleKind; 15] = [
    ModuleKind::Flashcards,
    ModuleKind::Matching,
    ModuleKind::Memory,
    ModuleKind::CardQuiz,
    ModuleKind::Poster,
    ModuleKind::TappingBoard,
    ModuleKind::DragDrop,
    ModuleKind::Tracing,
    ModuleKind::Video,
    ModuleKind::Embed,
    ModuleKind::FindAnswer,
    ModuleKind::WordPuzzles,
    ModuleKind::AlefBetWheel,
    ModuleKind::ShoreshWheel,
    ModuleKind::HtmlPackage,
];

/// A part of the site that can be hidden, besides the activities.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum SiteFeature {
    /// Making a whole JIG with the AI Creator
    AiCreator,
    /// "Generate with AI" in the image picker
    AiImages,
    /// Suggested words and clues in Word Puzzles
    AiWordSuggestions,
    /// AI apps, such as Claude, that work in a person's account
    AiApps,
    /// ClassMate for every teacher. Hidden, only teachers with early access have it.
    ClassMate,
    /// Students making JIGs of their own in KidZone
    KidsCreate,
}

impl SiteFeature {
    /// Every feature, in the order admins see them
    pub const ALL: [Self; 6] = [
        Self::AiCreator,
        Self::AiImages,
        Self::AiWordSuggestions,
        Self::AiApps,
        Self::ClassMate,
        Self::KidsCreate,
    ];
}

/// Something that can be hidden.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum VisibilityItem {
    /// An activity
    Module(ModuleKind),
    /// Another part of the site
    Feature(SiteFeature),
}

impl VisibilityItem {
    /// Everything that can be hidden
    pub fn all() -> impl Iterator<Item = Self> {
        let modules = HIDEABLE_MODULES.into_iter().map(Self::Module);
        modules.chain(SiteFeature::ALL.into_iter().map(Self::Feature))
    }

    /// Whether people see it while no admin has decided. The frontend has the same defaults, for
    /// when it can't ask: `frontend/src/lib/visibility.ts`.
    #[must_use]
    pub const fn is_visible_by_default(self, target: RemoteTarget) -> bool {
        match self {
            Self::Module(ModuleKind::Tracing) => target.tracing_enabled(),
            Self::Module(ModuleKind::WordPuzzles) => target.word_puzzles_enabled(),
            Self::Module(ModuleKind::AlefBetWheel | ModuleKind::ShoreshWheel) => {
                target.wheels_enabled()
            }
            Self::Module(ModuleKind::HtmlPackage) => target.html_packages_enabled(),
            Self::Feature(SiteFeature::AiCreator) => target.ai_creator_enabled(),
            Self::Feature(SiteFeature::ClassMate) => false,
            Self::Module(_) | Self::Feature(_) => true,
        }
    }

    /// Whether this server can offer it at all. If not, it's hidden from admins too.
    #[must_use]
    pub const fn is_available(self, target: RemoteTarget) -> bool {
        match self {
            Self::Module(ModuleKind::HtmlPackage) => target.html_packages_enabled(),
            _ => true,
        }
    }
}

make_path_parts!(VisibilityPath => "/v1/visibility");

/// What is hidden from the person who asks. Admins see everything that the server can offer.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct HiddenItems {
    /// Activities that they can't add
    pub modules: Vec<ModuleKind>,
    /// Features that they can't use
    pub features: Vec<SiteFeature>,
}

make_path_parts!(AdminVisibilityPath => "/v1/admin/visibility");

/// Everything that can be hidden, for admins.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AdminVisibilityResponse {
    /// The activities first, then the features
    pub items: Vec<AdminVisibilityItem>,
}

/// Something that can be hidden, and whether it is.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AdminVisibilityItem {
    /// What it is
    pub item: VisibilityItem,
    /// Whether people who aren't admins have it
    pub is_visible: bool,
    /// Whether this server can offer it. If not, it can't be shown.
    pub is_available: bool,
}

/// Show something to people who aren't admins, or hide it from them.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct UpdateVisibilityRequest {
    /// What to show or hide
    pub item: VisibilityItem,
    /// Whether people see it from now on
    pub is_visible: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_live_site_starts_as_it_was() {
        let hidden: Vec<_> = VisibilityItem::all()
            .filter(|item| !item.is_visible_by_default(RemoteTarget::Release))
            .collect();
        assert_eq!(
            hidden,
            [
                VisibilityItem::Module(ModuleKind::Tracing),
                VisibilityItem::Module(ModuleKind::WordPuzzles),
                VisibilityItem::Module(ModuleKind::AlefBetWheel),
                VisibilityItem::Module(ModuleKind::ShoreshWheel),
                VisibilityItem::Module(ModuleKind::HtmlPackage),
                VisibilityItem::Feature(SiteFeature::AiCreator),
                VisibilityItem::Feature(SiteFeature::ClassMate),
            ]
        );
    }

    #[test]
    fn elsewhere_only_classmate_starts_hidden() {
        for target in [RemoteTarget::Local, RemoteTarget::Sandbox] {
            let mut hidden = VisibilityItem::all().filter(|it| !it.is_visible_by_default(target));
            let classmate = VisibilityItem::Feature(SiteFeature::ClassMate);
            assert_eq!((hidden.next(), hidden.next()), (Some(classmate), None));
        }
    }
}
