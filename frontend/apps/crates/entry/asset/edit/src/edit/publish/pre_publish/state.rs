use std::{collections::HashMap, rc::Rc};

use dominator_helpers::futures::AsyncLoader;
use futures_signals::signal::Mutable;
use shared::domain::{
    category::{Category, CategoryId},
    meta::{AgeRange, ResourceType},
};
use utils::{
    editable_asset::EditableAsset,
    languages::{Language, JIG_LANGUAGES},
};

use super::super::Publish;

const STR_JIG: &str = "JIG";
const STR_RESOURCE: &str = "Resource";
const STR_PLAYLIST: &str = "Playlist";
const STR_COURSE: &str = "Course";
pub const STR_TAG_FROM_BRIEF: &str = "from your brief";
pub const STR_TAG_WRITTEN_BY_AI: &str = "written by AI · edit";

pub struct PrePublish {
    pub loader: AsyncLoader,
    pub asset: Rc<EditableAsset>,
    pub categories: Mutable<Vec<Category>>,
    // categories has label lookup since it's both more complex to lookup and used more then others (pills)
    pub category_label_lookup: Mutable<HashMap<CategoryId, String>>,
    pub resource_types: Mutable<Vec<ResourceType>>,
    pub ages: Mutable<Vec<AgeRange>>,
    pub submission_tried: Mutable<bool>,
    pub show_missing_info_popup: Mutable<bool>,
    pub languages: Vec<Language>,
    pub publish_state: Rc<Publish>,
    pub show_public_popup: Mutable<bool>,
}

impl PrePublish {
    pub fn new(
        categories: Vec<Category>,
        category_label_lookup: HashMap<CategoryId, String>,
        ages: Vec<AgeRange>,
        resource_types: Vec<ResourceType>,
        publish_state: Rc<Publish>,
    ) -> Self {
        Self {
            // Separate asset for publish as it doesn't auto save
            asset: Rc::clone(&publish_state.asset_edit_state.asset),
            loader: AsyncLoader::new(),
            categories: Mutable::new(categories),
            category_label_lookup: Mutable::new(category_label_lookup),
            ages: Mutable::new(ages),
            resource_types: Mutable::new(resource_types),
            submission_tried: Mutable::new(false),
            show_missing_info_popup: Mutable::new(false),
            languages: JIG_LANGUAGES.clone(),
            show_public_popup: Mutable::new(false),
            publish_state,
        }
    }

    /// An Assess & Review JIG: its fields were pre-filled by the AI build (AR10)
    pub fn is_assess_review(&self) -> bool {
        match &*self.asset {
            EditableAsset::Jig(jig) => jig.assess_review.lock_ref().is_some(),
            _ => false,
        }
    }

    /// The grey tag beside a pre-filled field's label, for Assess & Review JIGs only
    pub fn prefilled_tag(&self, tag: &'static str) -> &'static str {
        if self.is_assess_review() {
            tag
        } else {
            ""
        }
    }

    /// a displayable string for the asset type
    pub fn asset_type_name(&self) -> &'static str {
        match &*self.asset {
            EditableAsset::Jig(_) => STR_JIG,
            EditableAsset::Resource(_) => STR_RESOURCE,
            EditableAsset::Playlist(_) => STR_PLAYLIST,
            EditableAsset::Course(_) => STR_COURSE,
        }
    }
}
