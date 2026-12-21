use shared::domain::module::{
    body::{
        _groups::cards::{CardPair, Mode, Step},
        flashcards::{ModuleData as RawData, PlayerSettings},
        Background, ModuleAssist, ModuleAssistType,
    },
    ModuleId, StableModuleId,
};

use futures_signals::signal::{Mutable, ReadOnlyMutable};
use std::rc::Rc;

use components::module::_common::play::prelude::*;
use components::module::_groups::cards::play::assess_review::dealt_pair_indices;
use utils::prelude::*;

use super::game::state::Game;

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
    pub phase: Mutable<Phase>,
    pub module_phase: Mutable<ModulePlayPhase>,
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

        let mut content = raw.content.unwrap_ji();

        // Assess & Review JIGs: exactly the dealt pairs
        if let Some(dealt) = dealt_pair_indices(&content.base.question_ids) {
            let pairs = std::mem::take(&mut content.base.pairs);
            content.base.pairs = dealt
                .iter()
                .filter_map(|index| pairs.get(*index).cloned())
                .collect();
            content.player_settings.view_pairs = Some(content.base.pairs.len() as u32);
        }

        let _self = Rc::new(Self {
            module_id,
            stable_module_id,
            mode: content.base.mode,
            theme_id,
            background: content.base.background,
            instructions: content.base.instructions,
            feedback: content.base.feedback,
            feedback_signal: Mutable::new(None),
            settings: content.player_settings,
            raw_pairs: content.base.pairs,
            phase: Mutable::new(Phase::Init),
            module_phase: init_args.play_phase,
        });

        _self
            .phase
            .set(Phase::Playing(Rc::new(Game::new(_self.clone()))));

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

    fn play_phase(&self) -> Mutable<ModulePlayPhase> {
        self.module_phase.clone()
    }
}
