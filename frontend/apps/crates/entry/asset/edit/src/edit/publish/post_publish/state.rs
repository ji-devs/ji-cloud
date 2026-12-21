use std::rc::Rc;

use components::share_asset::ShareAsset;
use shared::domain::asset::Asset;

use super::super::super::state::AssetEditState;

pub struct PostPublish {
    pub share_state: Rc<ShareAsset>,
    pub asset_edit_state: Rc<AssetEditState>,
    /// The asset as published
    pub asset: Asset,
}

impl PostPublish {
    pub fn new(asset_edit_state: Rc<AssetEditState>, asset: &Asset) -> Rc<Self> {
        Rc::new(Self {
            share_state: ShareAsset::new(asset.clone()),
            asset_edit_state,
            asset: asset.clone(),
        })
    }

    /// An Assess & Review JIG (AR11)
    pub fn is_assess_review(&self) -> bool {
        match &self.asset {
            Asset::Jig(jig) => jig.jig_data.assess_review.is_some(),
            _ => false,
        }
    }
}
