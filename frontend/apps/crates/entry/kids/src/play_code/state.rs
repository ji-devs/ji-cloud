use std::rc::Rc;

use futures_signals::signal::Mutable;
use shared::{
    api::endpoints::jig,
    domain::jig::{
        codes::{
            instance::{PlayerSessionInstanceCreatePath, PlayerSessionInstanceCreateRequest},
            JigCode,
        },
        JigId, JigPlayerSettings,
    },
};
use utils::prelude::*;

pub struct PlayCode {
    pub(super) id: JigId,
    pub(super) settings: JigPlayerSettings,
    pub(super) share_url: String,
    pub(super) name: Mutable<Option<String>>,
}

impl PlayCode {
    /// Starts a play with a code, or `None` if it isn't a play code that works.
    pub async fn open(code: i32) -> Option<Rc<Self>> {
        let req = PlayerSessionInstanceCreateRequest {
            code: JigCode(code),
        };
        let path = PlayerSessionInstanceCreatePath();
        let (res, _) = jig::codes::instance::Create::api_no_auth_status(path, Some(req)).await;
        res.ok().map(|res| {
            Rc::new(Self {
                id: res.jig_id,
                settings: res.settings,
                share_url: res.share_url,
                name: Mutable::new(None),
            })
        })
    }
}
