use crate::audio::mixer::AUDIO_MIXER;
use dominator::{clone, Dom, DomHandle};
use dominator_helpers::futures::AsyncLoader;
use futures_signals::signal::{Mutable, ReadOnlyMutable};
use shared::api::endpoints;
use shared::domain::asset::{Asset, AssetId, AssetType, DraftOrLive, PrivacyLevel};
use shared::domain::course::{CourseGetDraftPath, CourseGetLivePath};
use shared::domain::jig::player::ModuleConfig;
use shared::domain::jig::{
    AudioEffects, JigAdminData, JigData, JigId, JigPlayerSettings, JigResponse,
};
use shared::domain::module::body::{ModuleAssist, ModuleAssistType};
use shared::domain::module::{ModuleBody, ModuleId, StableModuleId};
use shared::domain::playlist::{PlaylistGetDraftPath, PlaylistGetLivePath};
use shared::domain::resource::{ResourceGetDraftPath, ResourceGetLivePath};
use shared::domain::{
    jig::{JigGetDraftPath, JigGetLivePath},
    module::{
        body::{BodyExt, ModeExt, StepExt, ThemeId},
        ModuleGetDraftPath, ModuleGetLivePath,
    },
};
use std::cell::RefCell;
use std::collections::HashMap;
use std::convert::{TryFrom, TryInto};
use std::future::Future;
use std::marker::PhantomData;
use std::rc::Rc;
use std::str::FromStr;
use utils::languages::Language;
use utils::{iframe::*, prelude::*};

pub struct GenericState<RawData, Mode, Step, Base>
where
    RawData: BodyExt<Mode, Step> + 'static,
    Mode: ModeExt + 'static,
    Base: BaseExt + 'static,
    Step: StepExt + 'static,
{
    pub(super) phase: Mutable<Rc<InitPhase<RawData, Base>>>,
    pub(super) asset: RefCell<Option<Asset>>,
    pub(super) opts: StateOpts<RawData>,
    pub(super) raw_loader: AsyncLoader,
    pub(super) page_body_switcher: AsyncLoader,
    pub(super) dom_body_handle: Mutable<Option<DomHandle>>,
    phantom: PhantomData<(Mode, Step)>,
}

impl<RawData, Mode, Step, Base> GenericState<RawData, Mode, Step, Base>
where
    RawData: BodyExt<Mode, Step> + 'static,
    Mode: ModeExt + 'static,
    Base: BaseExt + 'static,
    Step: StepExt + 'static,
{
    pub fn new<InitFromRawFn, InitFromRawOutput>(
        opts: StateOpts<RawData>,
        init_from_raw: InitFromRawFn,
    ) -> Rc<Self>
    where
        InitFromRawFn:
            Fn(InitFromRawArgs<RawData, Mode, Step>) -> InitFromRawOutput + Clone + 'static,
        InitFromRawOutput: Future<Output = Rc<Base>>,
        <RawData as TryFrom<ModuleBody>>::Error: std::fmt::Debug,
    {
        let loading_kind = {
            let direct_data = opts.force_raw.as_ref().and_then(|data| {
                if opts.force_raw_even_in_iframe || !should_get_iframe_data() {
                    Some(data.clone())
                } else {
                    None
                }
            });

            match direct_data {
                Some(data) => LoadingKind::Direct(data),
                None => {
                    if should_get_iframe_data() {
                        LoadingKind::Iframe
                    } else {
                        LoadingKind::Remote
                    }
                }
            }
        };

        let mut draft_or_live: DraftOrLive = utils::routes::get_param("draft_or_live")
            .map(|dl| DraftOrLive::from_str(&dl).unwrap_ji())
            .unwrap_or(DraftOrLive::Live);

        // if url param `draft=true` set draft_or_live to draft.
        // Here for legacy reasons, since this was the way we used to specify draft
        if utils::routes::is_param_bool("draft") {
            draft_or_live = DraftOrLive::Draft;
        };

        let _self = Rc::new(Self {
            opts,
            asset: RefCell::new(None),
            phase: Mutable::new(Rc::new(InitPhase::Loading(loading_kind))),
            raw_loader: AsyncLoader::new(),
            page_body_switcher: AsyncLoader::new(),
            dom_body_handle: Mutable::new(None),
            phantom: PhantomData,
        });

        _self.raw_loader.load(clone!(_self, init_from_raw => async move {
            *_self.asset.borrow_mut() = {
                if _self.opts.skip_load_jig {
                    Some(Asset::Jig(JigResponse {
                        id: JigId::from_u128(0),
                        admin_data: JigAdminData {
                            rating: None,
                            blocked: false,
                            curated: true,
                            premium: false,
                            requires_signature: true,
                        },
                        creator_id: None,
                        author_id: None,
                        author_name: None,
                        published_at: None,
                        live_up_to_date: false,
                        is_liked: false,
                        jig_data: JigData {
                            created_at: chrono::offset::Utc::now(),
                            last_edited: None,
                            draft_or_live: DraftOrLive::Draft,
                            display_name: String::from("debug!"),
                            modules: Vec::new(),
                            age_ranges: Vec::new(),
                            affiliations: Vec::new(),
                            language: String::from(Language::default().code()),
                            categories: Vec::new(),
                            additional_resources: Vec::new(),
                            description: String::from("debug"),
                            theme: ThemeId::default(),
                            audio_background: None,
                            audio_effects: AudioEffects::default(),
                            default_player_settings: JigPlayerSettings::default(),
                            privacy_level: PrivacyLevel::default(),
                            locked: true,
                            other_keywords: String::from(""),
                            translated_keywords: String::from(""),
                            translated_description: HashMap::new(),
                            assess_review: None,
                        },
                        likes: 0,
                        plays: 0,
                        max_score: 0,
                        share_url: String::new(),
                        student_share_url: String::new(),
                        snippet: None,
                        matched_activity: None,
                    }))
                } else {
                    let resp = match draft_or_live {
                        DraftOrLive::Draft => match _self.opts.asset_id {
                            AssetId::JigId(jig_id) => {
                                endpoints::jig::GetDraft::api_no_auth(
                                    JigGetDraftPath(jig_id.clone()),
                                    None
                                )
                                    .await
                                    .map(|jig| Asset::Jig(jig))
                            },
                            AssetId::ResourceId(resource_id) => {
                                // resources only played for thumbnail generation
                                endpoints::resource::GetDraft::api_no_auth(
                                    ResourceGetDraftPath(resource_id),
                                    None
                                )
                                    .await
                                    .map(|resource| Asset::Resource(resource))
                            },
                            AssetId::PlaylistId(playlist_id) => {
                                endpoints::playlist::GetDraft::api_no_auth(
                                    PlaylistGetDraftPath(playlist_id.clone()),
                                    None
                                )
                                    .await
                                    .map(|playlist| Asset::Playlist(playlist))
                            },
                            AssetId::CourseId(course_id) => {
                                endpoints::course::GetDraft::api_no_auth(
                                    CourseGetDraftPath(course_id.clone()),
                                    None
                                )
                                    .await
                                    .map(|course| Asset::Course(course))
                            }
                        },
                        DraftOrLive::Live => match _self.opts.asset_id {
                            AssetId::JigId(jig_id) => {
                                endpoints::jig::GetLive::api_no_auth(
                                    JigGetLivePath(jig_id.clone()),
                                    None
                                )
                                    .await
                                    .map(|jig| Asset::Jig(jig))
                            },
                            AssetId::ResourceId(resource_id) => {
                                // resources only played for thumbnail generation
                                endpoints::resource::GetLive::api_no_auth(
                                    ResourceGetLivePath(resource_id),
                                    None
                                )
                                    .await
                                    .map(|resource| Asset::Resource(resource))
                            },
                            AssetId::PlaylistId(playlist_id) => {
                                endpoints::playlist::GetLive::api_no_auth(
                                    PlaylistGetLivePath(playlist_id.clone()),
                                    None
                                )
                                    .await
                                    .map(|playlist| Asset::Playlist(playlist))
                            },
                            AssetId::CourseId(course_id) => {
                                endpoints::course::GetLive::api_no_auth(
                                    CourseGetLivePath(course_id.clone()),
                                    None
                                )
                                    .await
                                    .map(|course| Asset::Course(course))
                            }
                        }
                    };

                    match resp {
                        Ok(asset) => {
                            Some(asset)
                        },
                        Err(_) => {
                            panic!("error loading jig!")
                        },
                    }
                }
            };


            let asset = _self.asset.borrow().as_ref().unwrap_ji().clone();

            if let Asset::Jig(jig) = &asset {
                AUDIO_MIXER.with(|mixer| mixer.set_from_jig(&jig.jig_data));
            };

            let raw_source_player = match _self.phase.get_cloned().loading_kind_unchecked() {
                LoadingKind::Direct(raw) => Some((raw.clone(), InitSource::ForceRaw, false)),
                LoadingKind::Iframe => {
                    _self.phase.set(Rc::new(InitPhase::WaitingIframeRaw(
                        Rc::new(clone!(init_from_raw, _self => move |raw| {
                            _self.raw_loader.load(clone!(init_from_raw, _self => async move {

                                let (asset_id, module_id, asset) = (
                                    _self.opts.asset_id,
                                    _self.opts.module_id,
                                    _self.asset.borrow().as_ref().unwrap_ji().clone()
                                );
                                let lite_module = match &asset {
                                    Asset::Jig(jig) => jig.jig_data.modules.iter().find(|m| m.id == module_id),
                                    _ => asset.cover(),
                                }.unwrap_ji();
                                assert_eq!(lite_module.id, module_id);
                                let stable_module_id = lite_module.stable_id;
                                let base = init_from_raw(InitFromRawArgs::new(asset_id, module_id, stable_module_id, asset, raw, InitSource::IframeData)).await;

                                _self.phase.set(Rc::new(InitPhase::Ready(Ready {
                                    base: Rc::clone(&base),
                                    jig_player: false,
                                })));

                                // auto play
                                start_playback(base);
                            }));
                        }))
                    )));

                    None
                },
                LoadingKind::Remote => {
                    let resp = match draft_or_live {
                        DraftOrLive::Draft => {
                            endpoints::module::GetDraft::api_no_auth(
                                ModuleGetDraftPath(AssetType::from(&_self.opts.asset_id), _self.opts.module_id.clone()),
                                None
                            ).await
                        },
                        DraftOrLive::Live => {
                            endpoints::module::GetLive::api_no_auth(
                                ModuleGetLivePath(AssetType::from(&_self.opts.asset_id), _self.opts.module_id.clone()),
                                None
                            ).await
                        },
                    };

                    match resp {
                        Ok(resp) => {
                            let body = resp.module.body;
                            Some((body.try_into().unwrap_ji(), InitSource::Load, true))
                        },
                        Err(_) => {
                            panic!("error loading module!")
                        }
                    }
                }
            };

            if let Some((raw, init_source, jig_player)) = raw_source_player {
                let (asset_id, module_id, asset) = (
                    _self.opts.asset_id,
                    _self.opts.module_id,
                    _self.asset.borrow().as_ref().unwrap_ji().clone()
                );

                let lite_module = match &asset {
                    Asset::Jig(jig) => {
                        jig.jig_data.modules.iter().find(|m| m.id == module_id)
                    },
                    _ => asset.cover(),
                };
                let stable_module_id = match lite_module {
                    Some(lite_module) => {
                        assert_eq!(lite_module.id, module_id);
                        lite_module.stable_id
                    }
                    // The debug route (skip_load_jig) has a stand-in jig with no modules
                    None if _self.opts.skip_load_jig => StableModuleId(module_id.0),
                    None => panic!("module not found in its jig"),
                };
                let base = init_from_raw(InitFromRawArgs::new(asset_id, module_id, stable_module_id, asset, raw, init_source)).await;

                _self.phase.set(Rc::new(InitPhase::Ready(Ready {
                    base,
                    jig_player,
                })));
            }
        }));

        _self
    }
}

pub fn start_playback<Base>(base: Rc<Base>)
where
    Base: BaseExt + 'static,
{
    base.play_phase().set_neq(ModulePlayPhase::PreStart);
    Base::play(base);
}

#[derive(Debug, Clone)]
pub struct StateOpts<RawData> {
    pub asset_id: AssetId,
    pub module_id: ModuleId,
    pub force_raw: Option<RawData>,
    pub force_raw_even_in_iframe: bool,
    pub skip_load_jig: bool,
    pub skip_play: bool,
}

impl<RawData> StateOpts<RawData> {
    pub fn new(asset_id: AssetId, module_id: ModuleId) -> Self {
        Self {
            asset_id,
            module_id,
            force_raw: None,
            force_raw_even_in_iframe: false,
            skip_load_jig: false,
            skip_play: false,
        }
    }
}

pub type RawDirect = bool;

pub enum InitPhase<RawData, Base> {
    Loading(LoadingKind<RawData>),
    WaitingIframeRaw(Rc<dyn Fn(RawData)>),
    Ready(Ready<Base>),
}

pub struct Ready<Base> {
    pub base: Rc<Base>,
    pub jig_player: bool,
}

impl<RawData, Base> InitPhase<RawData, Base> {
    pub fn waiting_iframe_raw(&self) -> bool {
        matches!(self, Self::Loading(LoadingKind::Iframe))
    }

    pub fn loading_kind_unchecked(&self) -> &LoadingKind<RawData> {
        match self {
            Self::Loading(kind) => kind,
            _ => panic!("not loading kind!"),
        }
    }
}

pub enum LoadingKind<RawData> {
    Direct(RawData),
    Remote,
    Iframe,
}

pub enum InitSource {
    ForceRaw,
    Load,
    IframeData,
}

#[derive(Debug, Copy, Clone, Eq, PartialEq)]
pub enum ModulePlayPhase {
    Preload,
    Init,
    PreStart,
    Playing,
    Ending(Option<ModuleEnding>),
}
#[derive(Debug, Copy, Clone, Eq, PartialEq)]
pub enum ModuleEnding {
    // [Ty] I'm not 100% sure about these endings, but afaict they are not implemented except
    // for Next.
    /// The student completed the module correctly
    ///
    /// Don't move on to the next module though.
    Positive,
    /// The student completed the module, but there were mistakes
    Negative,
    /// Move on to the next module
    Next,
}

pub struct InitFromRawArgs<RawData, Mode, Step>
where
    RawData: BodyExt<Mode, Step> + 'static,
    Mode: ModeExt + 'static,
    Step: StepExt + 'static,
{
    pub asset_id: AssetId,
    pub module_id: ModuleId,
    pub stable_module_id: StableModuleId,
    pub asset: Asset,
    pub raw: RawData,
    pub source: InitSource,
    pub theme_id: ThemeId,
    pub play_phase: Mutable<ModulePlayPhase>,
    phantom: PhantomData<(Mode, Step)>,
}

impl<RawData, Mode, Step> InitFromRawArgs<RawData, Mode, Step>
where
    RawData: BodyExt<Mode, Step> + 'static,
    Mode: ModeExt + 'static,
    Step: StepExt + 'static,
{
    pub fn new(
        asset_id: AssetId,
        module_id: ModuleId,
        stable_module_id: StableModuleId,
        asset: Asset,
        raw: RawData,
        source: InitSource,
    ) -> Self {
        let theme_id = match raw.get_theme() {
            Some(theme_id) => theme_id,
            None => {
                log::warn!("this shouldn't happen! playing a module with no theme id...");
                ThemeId::default()
            }
        };

        Self {
            asset_id,
            module_id,
            stable_module_id,
            theme_id,
            asset,
            raw,
            source,
            play_phase: Mutable::new(if RawData::has_preload() {
                ModulePlayPhase::Preload
            } else {
                ModulePlayPhase::Init
            }),
            phantom: PhantomData,
        }
    }
}

pub trait DomRenderable {
    fn render(state: Rc<Self>) -> Dom;
}

pub trait BaseExt: DomRenderable {
    fn module_id(&self) -> ModuleId;

    fn stable_module_id(&self) -> StableModuleId;

    fn play(_state: Rc<Self>) {}

    /// Get the module assistance which is set for the current activity
    fn get_module_assist(&self) -> Option<ModuleAssist> {
        None
    }

    fn get_feedback(&self) -> ReadOnlyMutable<Option<ModuleAssist>> {
        Mutable::new(None).read_only()
    }

    fn handle_module_assist_ended(&self, _module_assist_type: ModuleAssistType) {
        // Do nothing. Activities which have custom ended logic/rules should implement this.
    }

    fn handle_navigation(&self, _message: JigToModulePlayerMessage) {
        // Do nothing. Acitivities which control navigation should implement this.
    }

    fn get_module_config(&self) -> ModuleConfig {
        ModuleConfig::default()
    }

    fn set_play_phase(&self, phase: ModulePlayPhase) {
        self.play_phase().set_neq(phase);
    }

    fn play_phase(&self) -> Mutable<ModulePlayPhase>;
}
