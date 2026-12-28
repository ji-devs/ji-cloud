//! Naming (CV-1), exclusions, and the reviewed serde attributes ts-rs does not model. Shared by
//! both test targets, so it does not depend on ts-rs.

use std::collections::{BTreeMap, BTreeSet};

/// Duplicated wire type names: the defining path (without `shared::`) and the exported name.
/// CV-1: the shortest PascalCased module-path suffix that makes the name unique, a segment equal
/// to the type name not repeated. `cv1_renames_follow_the_rule` recomputes this table.
pub const RENAMES: &[(&str, &str)] = &[
    ("domain::asset::OrderBy", "AssetOrderBy"),
    ("domain::billing::Card", "BillingCard"),
    ("domain::circle::OrderBy", "CircleOrderBy"),
    ("domain::course::OrderBy", "CourseOrderBy"),
    ("domain::jig::ListLikedRequest", "JigListLikedRequest"),
    ("domain::jig::ListLikedResponse", "JigListLikedResponse"),
    (
        "domain::jig::assess_review::Question",
        "AssessReviewQuestion",
    ),
    ("domain::jig::curation::CommentId", "JigCurationCommentId"),
    ("domain::jig::report::ReportId", "JigReportReportId"),
    ("domain::locale::ItemKind", "LocaleItemKind"),
    ("domain::meta::ReportId", "MetaReportId"),
    (
        "domain::module::body::_groups::cards::BaseContent",
        "CardsBaseContent",
    ),
    ("domain::module::body::_groups::cards::Card", "CardsCard"),
    (
        "domain::module::body::_groups::cards::EditorState",
        "CardsEditorState",
    ),
    ("domain::module::body::_groups::cards::Mode", "CardsMode"),
    ("domain::module::body::_groups::cards::Step", "CardsStep"),
    (
        "domain::module::body::_groups::design::BaseContent",
        "DesignBaseContent",
    ),
    (
        "domain::module::body::_groups::design::Sticker",
        "GroupsDesignSticker",
    ),
    (
        "domain::module::body::card_quiz::Content",
        "CardQuizContent",
    ),
    (
        "domain::module::body::card_quiz::ModuleData",
        "CardQuizModuleData",
    ),
    (
        "domain::module::body::card_quiz::PlayerSettings",
        "CardQuizPlayerSettings",
    ),
    ("domain::module::body::cover::Content", "CoverContent"),
    (
        "domain::module::body::cover::EditorState",
        "CoverEditorState",
    ),
    ("domain::module::body::cover::ModuleData", "CoverModuleData"),
    ("domain::module::body::cover::Next", "CoverNext"),
    (
        "domain::module::body::cover::PlaySettings",
        "CoverPlaySettings",
    ),
    ("domain::module::body::cover::Step", "CoverStep"),
    (
        "domain::module::body::drag_drop::Content",
        "DragDropContent",
    ),
    (
        "domain::module::body::drag_drop::EditorState",
        "DragDropEditorState",
    ),
    (
        "domain::module::body::drag_drop::ItemKind",
        "DragDropItemKind",
    ),
    ("domain::module::body::drag_drop::Mode", "DragDropMode"),
    (
        "domain::module::body::drag_drop::ModuleData",
        "DragDropModuleData",
    ),
    ("domain::module::body::drag_drop::Step", "DragDropStep"),
    (
        "domain::module::body::drag_drop::play_settings::Hint",
        "DragDropPlaySettingsHint",
    ),
    (
        "domain::module::body::drag_drop::play_settings::PlaySettings",
        "DragDropPlaySettings",
    ),
    ("domain::module::body::embed::Content", "EmbedContent"),
    (
        "domain::module::body::embed::EditorState",
        "EmbedEditorState",
    ),
    ("domain::module::body::embed::Mode", "EmbedMode"),
    ("domain::module::body::embed::ModuleData", "EmbedModuleData"),
    ("domain::module::body::embed::Step", "EmbedStep"),
    (
        "domain::module::body::find_answer::Content",
        "FindAnswerContent",
    ),
    (
        "domain::module::body::find_answer::EditorState",
        "FindAnswerEditorState",
    ),
    ("domain::module::body::find_answer::Mode", "FindAnswerMode"),
    (
        "domain::module::body::find_answer::ModuleData",
        "FindAnswerModuleData",
    ),
    (
        "domain::module::body::find_answer::Question",
        "FindAnswerQuestion",
    ),
    ("domain::module::body::find_answer::Step", "FindAnswerStep"),
    (
        "domain::module::body::find_answer::play_settings::PlaySettings",
        "FindAnswerPlaySettings",
    ),
    (
        "domain::module::body::flashcards::Content",
        "FlashcardsContent",
    ),
    (
        "domain::module::body::flashcards::ModuleData",
        "FlashcardsModuleData",
    ),
    (
        "domain::module::body::flashcards::PlayerSettings",
        "FlashcardsPlayerSettings",
    ),
    (
        "domain::module::body::alef_bet_wheel::Content",
        "AlefBetWheelContent",
    ),
    (
        "domain::module::body::alef_bet_wheel::EditorState",
        "AlefBetWheelEditorState",
    ),
    (
        "domain::module::body::alef_bet_wheel::Mode",
        "AlefBetWheelMode",
    ),
    (
        "domain::module::body::alef_bet_wheel::ModuleData",
        "AlefBetWheelModuleData",
    ),
    (
        "domain::module::body::alef_bet_wheel::PlaySettings",
        "AlefBetWheelPlaySettings",
    ),
    (
        "domain::module::body::alef_bet_wheel::Step",
        "AlefBetWheelStep",
    ),
    (
        "domain::module::body::shoresh_wheel::Content",
        "ShoreshWheelContent",
    ),
    (
        "domain::module::body::shoresh_wheel::EditorState",
        "ShoreshWheelEditorState",
    ),
    (
        "domain::module::body::shoresh_wheel::Mode",
        "ShoreshWheelMode",
    ),
    (
        "domain::module::body::shoresh_wheel::ModuleData",
        "ShoreshWheelModuleData",
    ),
    (
        "domain::module::body::shoresh_wheel::PlaySettings",
        "ShoreshWheelPlaySettings",
    ),
    (
        "domain::module::body::shoresh_wheel::Step",
        "ShoreshWheelStep",
    ),
    ("domain::module::body::dig_site::Content", "DigSiteContent"),
    (
        "domain::module::body::dig_site::EditorState",
        "DigSiteEditorState",
    ),
    (
        "domain::module::body::dig_site::ModuleData",
        "DigSiteModuleData",
    ),
    (
        "domain::module::body::dig_site::PlaySettings",
        "DigSitePlaySettings",
    ),
    ("domain::module::body::dig_site::Step", "DigSiteStep"),
    ("domain::module::body::say_it::Content", "SayItContent"),
    (
        "domain::module::body::say_it::EditorState",
        "SayItEditorState",
    ),
    (
        "domain::module::body::say_it::ModuleData",
        "SayItModuleData",
    ),
    (
        "domain::module::body::say_it::PlaySettings",
        "SayItPlaySettings",
    ),
    ("domain::module::body::say_it::Step", "SayItStep"),
    (
        "domain::module::body::html_package::Content",
        "HtmlPackageContent",
    ),
    (
        "domain::module::body::html_package::EditorState",
        "HtmlPackageEditorState",
    ),
    (
        "domain::module::body::html_package::ModuleData",
        "HtmlPackageModuleData",
    ),
    (
        "domain::module::body::html_package::Step",
        "HtmlPackageStep",
    ),
    (
        "domain::module::body::legacy::ModuleData",
        "LegacyModuleData",
    ),
    (
        "domain::module::body::legacy::design::Sticker",
        "LegacyDesignSticker",
    ),
    ("domain::module::body::matching::Content", "MatchingContent"),
    (
        "domain::module::body::matching::ModuleData",
        "MatchingModuleData",
    ),
    (
        "domain::module::body::matching::PlayerSettings",
        "MatchingPlayerSettings",
    ),
    ("domain::module::body::memory::Content", "MemoryContent"),
    (
        "domain::module::body::memory::ModuleData",
        "MemoryModuleData",
    ),
    (
        "domain::module::body::memory::PlayerSettings",
        "MemoryPlayerSettings",
    ),
    ("domain::module::body::poster::Content", "PosterContent"),
    (
        "domain::module::body::poster::EditorState",
        "PosterEditorState",
    ),
    ("domain::module::body::poster::Mode", "PosterMode"),
    (
        "domain::module::body::poster::ModuleData",
        "PosterModuleData",
    ),
    ("domain::module::body::poster::Next", "PosterNext"),
    (
        "domain::module::body::poster::PlaySettings",
        "PosterPlaySettings",
    ),
    ("domain::module::body::poster::Step", "PosterStep"),
    (
        "domain::module::body::resource_cover::Content",
        "ResourceCoverContent",
    ),
    (
        "domain::module::body::resource_cover::EditorState",
        "ResourceCoverEditorState",
    ),
    (
        "domain::module::body::resource_cover::ModuleData",
        "ResourceCoverModuleData",
    ),
    (
        "domain::module::body::resource_cover::Step",
        "ResourceCoverStep",
    ),
    (
        "domain::module::body::tapping_board::Content",
        "TappingBoardContent",
    ),
    (
        "domain::module::body::tapping_board::EditorState",
        "TappingBoardEditorState",
    ),
    (
        "domain::module::body::tapping_board::Mode",
        "TappingBoardMode",
    ),
    (
        "domain::module::body::tapping_board::ModuleData",
        "TappingBoardModuleData",
    ),
    (
        "domain::module::body::tapping_board::Step",
        "TappingBoardStep",
    ),
    (
        "domain::module::body::tapping_board::play_settings::Hint",
        "TappingBoardPlaySettingsHint",
    ),
    (
        "domain::module::body::tapping_board::play_settings::Next",
        "PlaySettingsNext",
    ),
    (
        "domain::module::body::tapping_board::play_settings::PlaySettings",
        "TappingBoardPlaySettings",
    ),
    ("domain::module::body::tracing::Content", "TracingContent"),
    (
        "domain::module::body::tracing::EditorState",
        "TracingEditorState",
    ),
    (
        "domain::module::body::tracing::ModuleData",
        "TracingModuleData",
    ),
    (
        "domain::module::body::tracing::PlaySettings",
        "TracingPlaySettings",
    ),
    ("domain::module::body::tracing::Step", "TracingStep"),
    ("domain::module::body::video::Content", "VideoContent"),
    (
        "domain::module::body::video::EditorState",
        "VideoEditorState",
    ),
    ("domain::module::body::video::Mode", "VideoMode"),
    ("domain::module::body::video::ModuleData", "VideoModuleData"),
    ("domain::module::body::video::Step", "VideoStep"),
    (
        "domain::module::body::word_puzzles::Content",
        "WordPuzzlesContent",
    ),
    (
        "domain::module::body::word_puzzles::EditorState",
        "WordPuzzlesEditorState",
    ),
    (
        "domain::module::body::word_puzzles::Mode",
        "WordPuzzlesMode",
    ),
    (
        "domain::module::body::word_puzzles::ModuleData",
        "WordPuzzlesModuleData",
    ),
    (
        "domain::module::body::word_puzzles::PlaySettings",
        "WordPuzzlesPlaySettings",
    ),
    (
        "domain::module::body::word_puzzles::Step",
        "WordPuzzlesStep",
    ),
    (
        "domain::playlist::ListLikedRequest",
        "PlaylistListLikedRequest",
    ),
    (
        "domain::playlist::ListLikedResponse",
        "PlaylistListLikedResponse",
    ),
    (
        "domain::resource::ListLikedRequest",
        "ResourceListLikedRequest",
    ),
    (
        "domain::resource::ListLikedResponse",
        "ResourceListLikedResponse",
    ),
    (
        "domain::resource::curation::CommentId",
        "ResourceCurationCommentId",
    ),
    (
        "domain::resource::report::ReportId",
        "ResourceReportReportId",
    ),
    ("domain::user::UserBrowseQuery", "UserUserBrowseQuery"),
    ("domain::user::public_user::OrderBy", "PublicUserOrderBy"),
    (
        "domain::user::public_user::UserBrowseQuery",
        "PublicUserUserBrowseQuery",
    ),
];

/// The exported TypeScript name of a type, from its defining path (`std::any::type_name`).
pub fn ts_name_of(rust: &str) -> String {
    let path = rust.trim_start_matches("shared::");
    RENAMES.iter().find(|(p, _)| *p == path).map_or_else(
        || path.rsplit("::").next().unwrap_or(path).to_owned(),
        |(_, n)| (*n).to_owned(),
    )
}

fn pascal(seg: &str) -> String {
    seg.split('_')
        .filter(|s| !s.is_empty())
        .map(|s| {
            let mut c = s.chars();
            c.next()
                .map_or_else(String::new, |f| f.to_uppercase().chain(c).collect())
        })
        .collect()
}

/// CV-1 applied to a set of defining paths (`domain::jig::JigId`): renames for duplicated names.
pub fn cv1_renames(paths: &[String]) -> BTreeMap<String, String> {
    let mut by_name: BTreeMap<&str, Vec<&String>> = BTreeMap::new();
    for p in paths {
        by_name
            .entry(p.rsplit("::").next().expect("name"))
            .or_default()
            .push(p);
    }
    let unique: BTreeSet<&str> = by_name
        .iter()
        .filter(|(_, v)| v.len() == 1)
        .map(|(k, _)| *k)
        .collect();
    let mut out = BTreeMap::new();
    for (name, group) in by_name.iter().filter(|(_, v)| v.len() > 1) {
        let segs = |p: &str| -> Vec<String> {
            let mut s: Vec<&str> = p.split("::").collect();
            s.pop();
            s.into_iter().map(pascal).filter(|s| s != name).collect()
        };
        for p in group {
            let own = segs(p);
            let mut chosen = None;
            for k in 1..=own.len() {
                let cand = format!("{}{name}", own[own.len() - k..].concat());
                let clash = group.iter().filter(|q| *q != p).any(|q| {
                    let other = segs(q);
                    format!("{}{name}", other[other.len().saturating_sub(k)..].concat()) == cand
                });
                if !clash && !unique.contains(cand.as_str()) {
                    chosen = Some(cand);
                    break;
                }
            }
            out.insert(
                (*p).clone(),
                chosen.unwrap_or_else(|| panic!("no unique CV-1 name for {p}")),
            );
        }
    }
    out
}

/// Types with serde derives or impls that are deliberately not exported, with the reason.
pub const EXCLUDED: &[(&str, &str)] = &[
    ("api::result::HttpStatus", "deprecated module `api::result`; no endpoint or wire type uses it"),
    ("api::result::ResultResponse", "deprecated module `api::result`; no endpoint or wire type uses it"),
    ("domain::module::body::EditorState", "generic over `StepExt` and used by no wire type: every module kind defines its own EditorState"),
    ("domain::UpdateMap", "private helper inside `UpdateNullable`'s Deserialize impl"),
    ("domain::module::body::_groups::cards::CardField", "private helper inside `Card`'s Deserialize impl"),
];

const ALIAS: &str = "an extra name accepted on input only; the TS type lists the name serde writes, which the backend also reads";
const OPTION_OPTION: &str = "reads an absent field as None and null as Some(None): exactly `field?: T | null`, which #[ts(optional)] on Option<Option<T>> gives";
const TRANSPARENT: &str = "ts-rs already emits a one-field tuple struct as its field's type";
pub const LIST_STRING: &str = "#[ts(type = \"string\")] spells the comma-joined string serialize_list writes; the type is only serialized (CSV export)";
pub const CSV_STRING: &str = "#[ts(type = \"string\")] spells the comma-separated string the serializer writes and from_csv reads back";
const SKIP_NONE: &str = "serde_with adds skip_serializing_if = \"Option::is_none\" to every Option field; each of those carries ts(optional), which optional_fields_match_serde checks";
const BACKEND_ONLY_FIELD: &str = "the field exists only under `backend` and is serde(skip): the backend writes the variant as its bare name (see the feature table in the docs)";
const BACKEND_SKIP: &str = "skipped under `backend`, the exported form; a wasm build wrote the key and the backend ignores it";

/// Reviewed serde attributes and attribute macros ts-rs does not model (see
/// `scan::review_findings`): (type, position, attribute, why the generated type is still right,
/// fixtures that prove it).
pub const REVIEWED_SERDE_ATTRIBUTES: &[(&str, &str, &str, &str, &str)] = &[
    (
        "domain::admin::UpdateImageGenerationSettingsRequest",
        "field max_per_day",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::agent::AgentJigUpdateRequest",
        "field background_music",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::billing::SchoolNameValue",
        "container",
        "serde(transparent)",
        TRANSPARENT,
        "school-name-value",
    ),
    (
        "domain::category::GetCategoryRequest",
        "field ids",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::category::GetCategoryRequest",
        "field ids",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::category::UpdateCategoryRequest",
        "field parent_id",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::circle::CircleBrowseQuery",
        "field users",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::circle::CircleBrowseQuery",
        "field users",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseBrowseQuery",
        "field privacy_level",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseBrowseQuery",
        "field privacy_level",
        "serde(serialize_with = \"super::privacy_levels_to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseBrowseQuery",
        "field resource_types",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseBrowseQuery",
        "field resource_types",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseSearchQuery",
        "field categories",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseSearchQuery",
        "field categories",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseSearchQuery",
        "field privacy_level",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseSearchQuery",
        "field privacy_level",
        "serde(serialize_with = \"super::privacy_levels_to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseSearchQuery",
        "field resource_types",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::course::CourseSearchQuery",
        "field resource_types",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field affiliations",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field affiliations",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field age_ranges",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field age_ranges",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field categories",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field categories",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field styles",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field styles",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field tags",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field tags",
        "serde(serialize_with = \"super::csv_encode_i16_indices\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field tags_priority",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ImageSearchQuery",
        "field tags_priority",
        "serde(serialize_with = \"super::csv_encode_i16_indices\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::image::ai_edit::ImageAiRun",
        "field service_calls",
        "serde(alias = \"recraft_calls\")",
        ALIAS,
        "image-ai-run-aliases-input, image-ai-message-response",
    ),
    (
        "domain::image::ai_edit::ImageAiRun",
        "field service_cost_micro_usd",
        "serde(alias = \"recraft_cost_micro_usd\")",
        ALIAS,
        "image-ai-run-aliases-input, image-ai-message-response",
    ),
    (
        "domain::image::ImageUpdateRequest",
        "field publish_at",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::jig::JigBrowseQuery",
        "field privacy_level",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigBrowseQuery",
        "field privacy_level",
        "serde(serialize_with = \"super::privacy_levels_to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigBrowseQuery",
        "field resource_types",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigBrowseQuery",
        "field resource_types",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field affiliations",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field affiliations",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field age_ranges",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field age_ranges",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field categories",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field categories",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field privacy_level",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field privacy_level",
        "serde(serialize_with = \"super::privacy_levels_to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field resource_types",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigSearchQuery",
        "field resource_types",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::jig::JigUpdateDraftDataRequest",
        "field audio_background",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::locale::ListEntryQuery",
        "field bundles",
        "serde(deserialize_with = \"crate::domain::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::locale::ListEntryQuery",
        "field bundles",
        "serde(serialize_with = \"crate::domain::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::locale::UpdateEntryRequest",
        "field comments",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::locale::UpdateEntryRequest",
        "field section",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::locale::UpdateEntryRequest",
        "field zeplin_reference",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::module::body::ModuleAssist",
        "field always_show",
        "cfg_attr(feature = \"backend\") serde(skip)",
        BACKEND_SKIP,
        "module-assist-*",
    ),
    (
        "domain::module::body::_groups::design::EmbedHost",
        "variant Youtube",
        "serde(alias = \"youtube\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::Sticker",
        "variant Embed",
        "serde(alias = \"embed\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::Sticker",
        "variant Sprite",
        "serde(alias = \"sprite\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::Sticker",
        "variant Text",
        "serde(alias = \"text\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::TraceKind",
        "variant Correct",
        "serde(alias = \"correct\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::TraceKind",
        "variant Regular",
        "serde(alias = \"regular\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::TraceKind",
        "variant Wrong",
        "serde(alias = \"wrong\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::TraceShape",
        "variant Ellipse",
        "serde(alias = \"ellipse\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::TraceShape",
        "variant Path",
        "serde(alias = \"path\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::TraceShape",
        "variant PathCommands",
        "serde(alias = \"pathCommands\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::_groups::design::TraceShape",
        "variant Rect",
        "serde(alias = \"rect\")",
        ALIAS,
        "design-*",
    ),
    (
        "domain::module::body::legacy::activity::Hotspot",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::activity::Puzzle",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::activity::PuzzleItem",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::activity::SaySomething",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::activity::Soundboard",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::activity::SoundboardItem",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::activity::TalkType",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::activity::TalkTypeItem",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::activity::Video",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::design::Sticker",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::module::body::legacy::slide::Slide",
        "container",
        "#[skip_serializing_none]",
        SKIP_NONE,
        "legacy-slide-*",
    ),
    (
        "domain::playlist::PlaylistBrowseQuery",
        "field privacy_level",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistBrowseQuery",
        "field privacy_level",
        "serde(serialize_with = \"super::privacy_levels_to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistBrowseQuery",
        "field resource_types",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistBrowseQuery",
        "field resource_types",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field affiliations",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field affiliations",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field age_ranges",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field age_ranges",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field categories",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field categories",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field items",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field items",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field privacy_level",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field privacy_level",
        "serde(serialize_with = \"super::privacy_levels_to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field resource_types",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::playlist::PlaylistSearchQuery",
        "field resource_types",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceBrowseQuery",
        "field privacy_level",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceBrowseQuery",
        "field privacy_level",
        "serde(serialize_with = \"super::privacy_levels_to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceBrowseQuery",
        "field resource_types",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceBrowseQuery",
        "field resource_types",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field affiliations",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field affiliations",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field age_ranges",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field age_ranges",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field categories",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field categories",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field privacy_level",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field privacy_level",
        "serde(serialize_with = \"super::privacy_levels_to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field resource_types",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::resource::ResourceSearchQuery",
        "field resource_types",
        "serde(serialize_with = \"super::csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::PatchProfileAdminDataRequest",
        "field badge",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::user::PatchProfileRequest",
        "field location",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::user::PatchProfileRequest",
        "field organization",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::user::PatchProfileRequest",
        "field profile_image",
        "serde(deserialize_with = \"super::deserialize_optional_field\")",
        OPTION_OPTION,
        "tri-state-*",
    ),
    (
        "domain::user::UserBrowseQuery",
        "field badge",
        "serde(deserialize_with = \"super::from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::UserBrowseQuery",
        "field badge",
        "serde(serialize_with = \"super::to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::UserProfileExport",
        "field affiliations",
        "serde(serialize_with = \"serialize_list\")",
        LIST_STRING,
        "user-profile-export",
    ),
    (
        "domain::user::UserProfileExport",
        "field age_ranges",
        "serde(serialize_with = \"serialize_list\")",
        LIST_STRING,
        "user-profile-export",
    ),
    (
        "domain::user::UserProfileExport",
        "field languages_spoken",
        "serde(serialize_with = \"serialize_list\")",
        LIST_STRING,
        "user-profile-export",
    ),
    (
        "domain::user::UserProfileExport",
        "field persona",
        "serde(serialize_with = \"serialize_list\")",
        LIST_STRING,
        "user-profile-export",
    ),
    (
        "domain::user::UserProfileExport",
        "field subjects",
        "serde(serialize_with = \"serialize_list\")",
        LIST_STRING,
        "user-profile-export",
    ),
    (
        "domain::user::public_user::SearchPublicUserQuery",
        "field languages_spoken",
        "serde(deserialize_with = \"from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::public_user::SearchPublicUserQuery",
        "field languages_spoken",
        "serde(serialize_with = \"to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::public_user::SearchPublicUserQuery",
        "field persona",
        "serde(deserialize_with = \"from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::public_user::SearchPublicUserQuery",
        "field persona",
        "serde(serialize_with = \"to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::public_user::UserBrowseQuery",
        "field badge",
        "serde(deserialize_with = \"from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::public_user::UserBrowseQuery",
        "field badge",
        "serde(serialize_with = \"to_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::public_user::UserBrowseQuery",
        "field circles",
        "serde(deserialize_with = \"from_csv\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "domain::user::public_user::UserBrowseQuery",
        "field circles",
        "serde(serialize_with = \"csv_encode_uuids\")",
        CSV_STRING,
        "query/*",
    ),
    (
        "error::account::AccountError",
        "variant Stripe field 0",
        "#[cfg(feature = \"backend\")]",
        BACKEND_ONLY_FIELD,
        "account-error-stripe*, billing-error-stripe*, config-error-*",
    ),
    (
        "error::billing::BillingError",
        "variant Stripe field 0",
        "#[cfg(feature = \"backend\")]",
        BACKEND_ONLY_FIELD,
        "account-error-stripe*, billing-error-stripe*, config-error-*",
    ),
    (
        "error::config::ConfigError",
        "variant JsonPayloadError field source",
        "#[cfg(feature = \"backend\")]",
        BACKEND_ONLY_FIELD,
        "account-error-stripe*, billing-error-stripe*, config-error-*",
    ),
    (
        "error::config::ConfigError",
        "variant PathError field source",
        "#[cfg(feature = \"backend\")]",
        BACKEND_ONLY_FIELD,
        "account-error-stripe*, billing-error-stripe*, config-error-*",
    ),
    (
        "error::config::ConfigError",
        "variant QueryPayloadError field source",
        "#[cfg(feature = \"backend\")]",
        BACKEND_ONLY_FIELD,
        "account-error-stripe*, billing-error-stripe*, config-error-*",
    ),
];

/// Exported types with a hand-written serde impl: (type, how the TS type spells its JSON, fixtures).
pub const REVIEWED_HAND_IMPLS: &[(&str, &str, &str)] = &[
    ("domain::Base64", "ts(type = \"string\"): writes the base64 of the value, reads the plain string (no decoding)", "base64, base64-reads-plain-string"),
    ("domain::UpdateNonNullable", "derived untagged Serialize, Keep variant ts(skip): `T`; Deserialize reads T as Change", "tri-state-update-*"),
    ("domain::UpdateNullable", "derived untagged Serialize, Keep variant ts(skip): `null | T`; Deserialize reads null as Unset, a value as Change", "tri-state-update-*"),
    ("domain::asset::UserOrMe", "ts(type = \"\\\"me\\\" | string\"): writes and reads \"me\" or the uuid", "user-or-me-me, user-or-me-user"),
    ("domain::module::body::_groups::cards::Card", "derived Serialize decides the TS shape; the Deserialize also reads the legacy bare CardContent", "card, card-legacy-input"),
];

/// Exported types with omittable keys but no omission pair: (type, why, fixtures).
pub const REVIEWED_OMISSION_EXCEPTIONS: &[(&str, &str, &str)] = &[];

/// Reviewed `ts(..)` arguments that decide the TypeScript on their own: (type, position, argument,
/// why the TypeScript is right, a fixture of real serde output, what that fixture must contain:
/// `key:<json key>` or `value:<json string>`).
pub const REVIEWED_TS_ARGS: &[(&str, &str, &str, &str, &str, &str)] = &[
    ("domain::Base64", "container", "concrete(T = String)", "the wire form does not depend on T (always a string), so one non-generic declaration", "base64", "value:aHR0cHM6Ly9leGFtcGxlLm9yZy9hLnBuZw=="),
    ("domain::Base64", "container", "type = \"string\"", "the hand-written Serialize writes a base64 string (see REVIEWED_HAND_IMPLS)", "base64", "value:aHR0cHM6Ly9leGFtcGxlLm9yZy9hLnBuZw=="),
    ("domain::CreateResponse", "container", "concrete(T = Uuid)", "every T is a uuid newtype written as a string, so one declaration `{ id: string }`", "create-response", "key:id"),
    ("domain::Publish", "variant In", "type = \"{ secs: number, nanos: number }\"", "serde writes std::time::Duration as { secs, nanos }", "duration-publish-in", "key:nanos"),
    ("domain::UpdateNonNullable", "variant Keep", "skip", "Keep is never written: every field of this type skips it (update_fields_are_skipped_on_keep_or_typed)", "tri-state-update-value", "key:email"),
    ("domain::UpdateNullable", "variant Keep", "skip", "Keep is never written: every field of this type skips it; Unset is the null", "tri-state-update-null", "key:description"),
    ("domain::asset::UserOrMe", "container", "type = \"\\\"me\\\" | string\"", "the hand-written impls write and read \"me\" or the uuid", "user-or-me-me", "value:me"),
    ("domain::billing::AdminSchool", "field location", "type = \"unknown\"", UNKNOWN_VALUE, "omit-billing-admin-school-present", "key:location"),
    ("domain::billing::CreateSchoolAccountRequest", "field location", "type = \"unknown\"", UNKNOWN_VALUE, "omit-billing-create-school-account-request-present", "key:location"),
    ("domain::billing::School", "field location", "type = \"unknown\"", UNKNOWN_VALUE, "omit-billing-school-present", "key:location"),
    ("domain::billing::UpdateSchoolAccountRequest", "field location", "type = \"unknown\"", UNKNOWN_VALUE, "omit-billing-update-school-account-request-present", "key:location"),
    ("domain::billing::UpdateSubscriptionRecord", "field subscription_plan_id", "as = \"Option<PlanId>\"", "the field has no skip_serializing_if, so Keep is written as null", "update-subscription-record-keep", "key:subscription_plan_id"),
    ("domain::jig::codes::JigCodeUpdateRequest", "field name", "as = \"Option<String>\"", "Option<Option<String>> with plain serde writes None and Some(None) both as null and reads null as None", "jig-code-update-request", "key:name"),
    ("domain::module::body::Background", "variant Color", "type = \"{ r: number, g: number, b: number, a: number } | null\"", "rgb's serde writes RGBA8 as { r, g, b, a }", "body-memory", "key:Color"),
    ("domain::user::CreateProfileRequest", "field location", "type = \"unknown\"", UNKNOWN_VALUE, "omit-user-create-profile-request-present", "key:location"),
    ("domain::user::CreateProfileRequest", "field timezone", "type = \"string\"", "chrono-tz writes a Tz as its IANA name", "omit-user-create-profile-request-present", "value:Asia/Jerusalem"),
    (
        "domain::user::PatchProfileRequest",
        "field location",
        "type = \"unknown\"",
        UNKNOWN_VALUE,
        "omit-user-patch-profile-request-present",
        "key:location",
    ),
    ("domain::user::PatchProfileRequest", "field timezone", "as = \"Option<String>\"", "chrono-tz writes a Tz as its IANA name; with ts(optional) the field is `timezone?: string`", "omit-user-patch-profile-request-present", "value:Asia/Jerusalem"),
    ("domain::user::UserColorResponse", "field colors", "type = \"Array<{ r: number, g: number, b: number, a: number }>\"", "rgb's serde writes RGBA8 as { r, g, b, a }", "user-color-response", "key:colors"),
    ("domain::user::UserColorValueRequest", "field color", "type = \"{ r: number, g: number, b: number, a: number }\"", "rgb's serde writes RGBA8 as { r, g, b, a }", "user-color-value-request", "key:color"),
    ("domain::user::UserProfile", "field location", "type = \"unknown\"", UNKNOWN_VALUE, "user-profile", "key:location"),
    ("domain::user::UserProfile", "field timezone", "type = \"string\"", "chrono-tz writes a Tz as its IANA name", "user-profile", "value:Asia/Jerusalem"),
    ("error::EmptyError", "container", "type = \"{ [key in string]?: unknown }\"", "serde reads any object into this empty struct (unknown fields are ignored)", "api-error-legacy-message", "key:message"),
];

const UNKNOWN_VALUE: &str =
    "serde_json::Value is any JSON value; `unknown` is the TypeScript for that";

/// serde impls generated inside a `macro_rules!` body: (location, why).
pub const REVIEWED_MACRO_IMPLS: &[(&str, &str)] = &[];
