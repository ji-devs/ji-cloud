use components::module::_common::play::{prelude::*, scoring::MAX_POINTS_PER_ITEM};
use futures_signals::signal::{Mutable, ReadOnlyMutable};
use shared::domain::{
    jig::{
        codes::{JigPlaySessionModule, JigPlaySessionTracing},
        player::{ModuleConfig, PlayerNavigationHandler},
    },
    module::{
        body::{
            _groups::design::{Backgrounds, Sticker},
            tracing::{validate_item, ModuleData as RawData, PlaySettings, Step, TraceItem},
            ModuleAssist, ModuleAssistType,
        },
        ModuleId, StableModuleId,
    },
};
use std::rc::Rc;
use tracing_common::board::ItemNoun;
use utils::prelude::*;

use super::game::state::Game;

pub struct Base {
    pub module_id: ModuleId,
    pub stable_module_id: StableModuleId,
    pub theme_id: ThemeId,
    pub backgrounds: Backgrounds,
    pub stickers: Vec<Sticker>,
    pub instructions: ModuleAssist,
    pub feedback: ModuleAssist,
    pub feedback_signal: Mutable<Option<ModuleAssist>>,
    pub module_phase: Mutable<ModulePlayPhase>,
    pub settings: PlaySettings,
    /// Items that pass validation, in play order
    pub items: Vec<Rc<TraceItem>>,
    pub noun: ItemNoun,
    /// One entry per item; best score and finished tries
    pub play_report: Mutable<JigPlaySessionTracing>,
    /// The item being traced
    pub game: Mutable<Option<Rc<Game>>>,
    /// Unlocked after the first passing try; kept for the rest of this play only
    pub cursors_unlocked: Mutable<bool>,
    pub cursor: Mutable<&'static str>,
    pub color: Mutable<u8>,
    /// How the module was loaded: in the JIG player the activity waits for the instructions
    pub init_source: InitSource,
}

impl Base {
    pub async fn new(init_args: InitFromRawArgs<RawData, (), Step>) -> Rc<Self> {
        let InitFromRawArgs {
            module_id,
            stable_module_id,
            raw,
            theme_id,
            source: init_source,
            ..
        } = init_args;

        let content = raw.content.unwrap_ji();

        let mut settings = content.play_settings;
        settings.passing_score = settings.passing_score.min(100);

        // An item that fails validation is skipped rather than played with missing strokes
        let items: Vec<Rc<TraceItem>> = content
            .items
            .into_iter()
            .filter(|item| validate_item(item).is_ok())
            .map(Rc::new)
            .collect();

        let play_report = JigPlaySessionTracing::new(stable_module_id, items.iter().map(|i| i.id));

        let base = Rc::new(Self {
            module_id,
            stable_module_id,
            theme_id,
            backgrounds: content.base.backgrounds,
            stickers: content.base.stickers,
            instructions: content.base.instructions,
            feedback: content.base.feedback,
            feedback_signal: Mutable::new(None),
            module_phase: init_args.play_phase,
            settings,
            items,
            noun: ItemNoun::for_source(&content.source),
            play_report: Mutable::new(play_report),
            game: Mutable::new(None),
            cursors_unlocked: Mutable::new(false),
            cursor: Mutable::new("pencil"),
            color: Mutable::new(0),
            init_source,
        });

        base.go_to_item(0);

        base
    }

    pub fn go_to_item(self: &Rc<Self>, index: usize) {
        if let Some(item) = self.items.get(index) {
            self.game
                .set(Some(Game::new(self.clone(), index, item.clone())));
        }
    }

    pub fn is_last_item(&self, index: usize) -> bool {
        index + 1 >= self.items.len()
    }

    /// Best score and finished tries for an item
    pub fn item_report(&self, index: usize) -> (Option<u8>, u16) {
        self.play_report
            .lock_ref()
            .items
            .get(index)
            .map(|i| (i.best_score, i.tries))
            .unwrap_or((None, 0))
    }

    /// Record a finished try, send the report, and return the previous best.
    pub fn record_try(&self, index: usize, score: u8) -> Option<u8> {
        let previous = {
            let mut report = self.play_report.lock_mut();
            let item = report.items.get_mut(index)?;
            let previous = item.best_score;
            item.best_score = Some(previous.map_or(score, |best| best.max(score)));
            item.tries = item.tries.saturating_add(1);
            previous
        };

        // Points for the jig player only grow when the best score does
        let points = |best: Option<u8>| (best.unwrap_or(0) as u32 * MAX_POINTS_PER_ITEM + 50) / 100;
        let new_best = previous.map_or(score, |best| best.max(score));
        let earned = points(Some(new_best)).saturating_sub(points(previous));
        if earned > 0 {
            let _ = IframeAction::new(ModuleToJigPlayerMessage::AddPoints(earned))
                .try_post_message_to_player();
        }

        // Sent after every try so a student who leaves early keeps their best score
        let info = JigPlaySessionModule::Tracing(self.play_report.get_cloned());
        let _ = IframeAction::new(ModuleToJigPlayerMessage::AddCodeSessionInfo(info))
            .try_post_message_to_player();

        previous
    }

    /// The last item is done: play the feedback, or end the module.
    pub fn finish(&self) {
        if self.feedback.has_content() {
            self.feedback_signal.set(Some(self.feedback.clone()));
        } else {
            self.set_play_phase(ModulePlayPhase::Ending(Some(ModuleEnding::Next)));
        }
    }

    /// The activity runs once playback has started. In the JIG player that is the Playing
    /// phase (PreStart is while the instructions play). Elsewhere (the editor preview and the
    /// debug route) the framework stays in PreStart, so that counts too.
    pub fn can_play(&self, phase: &ModulePlayPhase) -> bool {
        match phase {
            ModulePlayPhase::Playing => true,
            ModulePlayPhase::PreStart => !matches!(self.init_source, InitSource::Load),
            _ => false,
        }
    }

    /// Whether another finished try is allowed on an item
    pub fn tries_left(&self, index: usize) -> bool {
        let (_, tries) = self.item_report(index);
        self.settings.attempts.allows_another(tries)
    }

    pub fn current_index(&self) -> Option<usize> {
        self.game.lock_ref().as_ref().map(|game| game.index)
    }
}

impl BaseExt for Base {
    fn module_id(&self) -> ModuleId {
        self.module_id
    }

    fn stable_module_id(&self) -> StableModuleId {
        self.stable_module_id
    }

    fn play_phase(&self) -> Mutable<ModulePlayPhase> {
        self.module_phase.clone()
    }

    fn get_module_assist(&self) -> Option<ModuleAssist> {
        Some(self.instructions.clone())
    }

    fn get_feedback(&self) -> ReadOnlyMutable<Option<ModuleAssist>> {
        self.feedback_signal.read_only()
    }

    fn handle_module_assist_ended(&self, module_assist_type: ModuleAssistType) {
        if let ModuleAssistType::Feedback = module_assist_type {
            self.set_play_phase(ModulePlayPhase::Ending(Some(ModuleEnding::Next)))
        }
    }

    fn handle_navigation(&self, message: JigToModulePlayerMessage) {
        let Some(index) = self.current_index() else {
            return;
        };
        let game = self.game.get_cloned();
        match message {
            JigToModulePlayerMessage::Previous => {
                if index > 0 {
                    if let Some(game) = game {
                        game.base.go_to_item(index - 1);
                    }
                } else {
                    let _ = IframeAction::new(ModuleToJigPlayerMessage::Previous)
                        .try_post_message_to_player();
                }
            }
            JigToModulePlayerMessage::Next => {
                if !self.is_last_item(index) {
                    if let Some(game) = game {
                        game.base.go_to_item(index + 1);
                    }
                } else {
                    let _ = IframeAction::new(ModuleToJigPlayerMessage::Next)
                        .try_post_message_to_player();
                }
            }
            _ => {}
        }
    }

    fn get_module_config(&self) -> ModuleConfig {
        ModuleConfig {
            navigation_handler: PlayerNavigationHandler::Module,
            timer: None,
        }
    }
}
