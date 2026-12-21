use shared::domain::{
    jig::{
        codes::JigPlaySessionMatching,
        player::{ModuleConfig, Seconds},
    },
    module::{
        body::{
            _groups::cards::{CardPair, Mode, Step},
            matching::{ModuleData as RawData, PlayerSettings},
            Background, ModuleAssist, ModuleAssistType,
        },
        ModuleId, StableModuleId,
    },
};

use futures_signals::signal::{Mutable, ReadOnlyMutable};
use std::rc::Rc;

use components::module::_common::play::prelude::*;
use utils::prelude::*;

use super::game::state::Game;
use components::module::_groups::cards::play::assess_review::dealt_pair_indices;
use shared::domain::jig::QuestionId;
use std::{cell::RefCell, collections::VecDeque};

pub struct Base {
    pub module_id: ModuleId,
    pub stable_module_id: StableModuleId,
    pub mode: Mode,
    pub theme_id: ThemeId,
    pub background: Option<Background>,
    pub instructions: ModuleAssist,
    pub feedback: ModuleAssist,
    pub feedback_signal: Mutable<Option<ModuleAssist>>,
    pub settings: PlayerSettings,
    pub raw_pairs: Vec<CardPair>,
    /// Assess & Review JIGs: the question id of each pair
    pub question_ids: Vec<QuestionId>,
    /// Assess & Review JIGs: the dealt pairs (indices into `raw_pairs`) in groups of
    /// `n_choices`, one group per round, each pair matched once; `None` outside a dealt play
    pub dealt_groups: Option<RefCell<VecDeque<Vec<usize>>>>,
    pub phase: Mutable<Phase>,
    pub module_phase: Mutable<ModulePlayPhase>,
    pub play_report: Mutable<JigPlaySessionMatching>,
}

#[derive(Clone)]
pub enum Phase {
    Init,
    Playing(Rc<Game>),
    Ending,
}

impl Base {
    pub async fn new(init_args: InitFromRawArgs<RawData, Mode, Step>) -> Rc<Self> {
        let InitFromRawArgs {
            module_id,
            stable_module_id,
            asset: _,
            raw,
            theme_id,
            ..
        } = init_args;

        let content = raw.content.unwrap_ji();

        // Assess & Review JIGs: the dealt pairs in disjoint groups, one per round (the deal is
        // already in random order)
        let mut settings = content.player_settings;
        let dealt_groups = dealt_pair_indices(&content.base.question_ids).map(|dealt| {
            let size = (settings.n_choices as usize).max(1);
            let mut groups: Vec<Vec<usize>> =
                dealt.chunks(size).map(|chunk| chunk.to_vec()).collect();
            // a one-pair round is no round: move a pair over from the round before
            if groups.len() > 1 && groups.last().map_or(false, |last| last.len() == 1) {
                let n = groups.len();
                if let Some(moved) = groups[n - 2].pop() {
                    groups[n - 1].insert(0, moved);
                }
            }
            let groups: VecDeque<Vec<usize>> = groups.into();
            settings.n_rounds = groups.len() as u32;
            RefCell::new(groups)
        });

        let _self = Rc::new(Self {
            module_id,
            stable_module_id,
            mode: content.base.mode,
            theme_id,
            background: content.base.background,
            instructions: content.base.instructions,
            feedback: content.base.feedback,
            feedback_signal: Mutable::new(None),
            settings,
            raw_pairs: content.base.pairs,
            question_ids: content.base.question_ids,
            dealt_groups,
            module_phase: init_args.play_phase,
            phase: Mutable::new(Phase::Init),
            play_report: Mutable::new(JigPlaySessionMatching::new(stable_module_id)),
        });

        _self.phase.set(Phase::Playing(Game::new(_self.clone())));

        _self
    }
}

impl BaseExt for Base {
    fn module_id(&self) -> ModuleId {
        self.module_id
    }

    fn stable_module_id(&self) -> StableModuleId {
        self.stable_module_id
    }

    fn get_module_assist(&self) -> Option<ModuleAssist> {
        Some(self.instructions.clone())
    }

    fn get_feedback(&self) -> ReadOnlyMutable<Option<ModuleAssist>> {
        self.feedback_signal.read_only()
    }

    fn handle_module_assist_ended(&self, module_assist_type: ModuleAssistType) {
        if let ModuleAssistType::Feedback = module_assist_type {
            self.phase.set(Phase::Ending);
            self.set_play_phase(ModulePlayPhase::Ending(Some(ModuleEnding::Next)));
        }
    }

    fn get_module_config(&self) -> ModuleConfig {
        ModuleConfig {
            timer: self.settings.time_limit.map(|t| Seconds(t)),
            ..Default::default()
        }
    }

    fn play_phase(&self) -> Mutable<ModulePlayPhase> {
        self.module_phase.clone()
    }
}
