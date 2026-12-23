use std::rc::Rc;

use futures_signals::signal::Mutable;
use shared::{
    api::endpoints::jig,
    domain::jig::{
        codes::{
            instance::{
                PlayerSessionInstanceCreatePath, PlayerSessionInstanceCreateRequest,
                PlayerSessionInstanceResponse,
            },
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
    /// Asks who is playing, for a teacher who wants scores
    pub(super) ask_name: bool,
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
            let ask_name = res.settings.scoring;
            Self::new(res, ask_name)
        })
    }

    pub fn new(res: PlayerSessionInstanceResponse, ask_name: bool) -> Rc<Self> {
        Rc::new(Self {
            id: res.jig_id,
            settings: res.settings,
            share_url: res.share_url,
            ask_name,
            name: Mutable::new(None),
        })
    }
}
