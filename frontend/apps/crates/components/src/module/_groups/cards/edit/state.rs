use std::rc::Rc;

use super::debug::DebugSettings;
use crate::{
    module::{_common::edit::prelude::*, _groups::cards::lookup::Side},
    tooltip::state::State as TooltipState,
};
use dominator_helpers::signals::EitherSignal;
use futures_signals::{
    map_ref,
    signal::{Mutable, ReadOnlyMutable, Signal, SignalExt},
    signal_vec::{MutableVec, SignalVecExt},
};
use shared::domain::{
    asset::{Asset, AssetId},
    jig::{assess_review::bodies, JigId, QuestionId},
    module::{
        body::{
            _groups::cards::{self as raw, BaseContent, Mode, Step},
            Audio, Background, BodyExt, Image, ModuleAssist,
        },
        ModuleId, ModuleKind,
    },
};
use utils::prelude::*;

pub trait RawDataExt: BodyExt<Mode, Step> + 'static {
    fn get_content(&self) -> Option<&BaseContent>;
    fn get_content_mut(&mut self) -> Option<&mut BaseContent>;
}

impl RawDataExt for shared::domain::module::body::memory::ModuleData {
    fn get_content(&self) -> Option<&BaseContent> {
        self.content.as_ref().map(|content| &content.base)
    }
    fn get_content_mut(&mut self) -> Option<&mut BaseContent> {
        self.content.as_mut().map(|content| &mut content.base)
    }
}
impl RawDataExt for shared::domain::module::body::flashcards::ModuleData {
    fn get_content(&self) -> Option<&BaseContent> {
        self.content.as_ref().map(|content| &content.base)
    }
    fn get_content_mut(&mut self) -> Option<&mut BaseContent> {
        self.content.as_mut().map(|content| &mut content.base)
    }
}
impl RawDataExt for shared::domain::module::body::matching::ModuleData {
    fn get_content(&self) -> Option<&BaseContent> {
        self.content.as_ref().map(|content| &content.base)
    }
    fn get_content_mut(&mut self) -> Option<&mut BaseContent> {
        self.content.as_mut().map(|content| &mut content.base)
    }
}
impl RawDataExt for shared::domain::module::body::card_quiz::ModuleData {
    fn get_content(&self) -> Option<&BaseContent> {
        self.content.as_ref().map(|content| &content.base)
    }
    fn get_content_mut(&mut self) -> Option<&mut BaseContent> {
        self.content.as_mut().map(|content| &mut content.base)
    }
}

pub trait ExtraExt: 'static {}

pub struct CardsBase<RawData: RawDataExt, E: ExtraExt> {
    pub jig_id: JigId,
    pub module_id: ModuleId,
    pub history: Rc<HistoryStateImpl<RawData>>,
    pub step: ReadOnlyMutable<Step>,
    pub theme_id: Mutable<ThemeId>,
    pub instructions: Mutable<ModuleAssist>,
    pub feedback: Mutable<ModuleAssist>,
    pub mode: Mode,
    pub module_kind: ModuleKind,
    pub tooltips: Tooltips,
    pub pairs: MutableVec<(Card, Card)>,
    pub selected_pair: Mutable<Option<(usize, SelectedSide)>>,
    pub background: Mutable<Option<Background>>,
    pub can_continue_next: Mutable<bool>,
    pub continue_next_fn: ContinueNextFn,
    pub extra: E,
    pub debug: DebugSettings,
    /// The module is an activity of an Assess & Review JIG: its cards come from the JIG's
    /// question bank, so the Content step is locked
    pub assess_review: bool,
    /// Assess & Review JIGs: the question id of each pair
    pub question_ids: Vec<QuestionId>,
    /// Assess & Review JIGs: how many questions each play deals to this activity
    pub per_play: Mutable<u32>,
}

#[derive(Clone)]
pub enum SelectedSide {
    One(Side),
    Both,
}

pub struct Tooltips {
    pub delete: Mutable<Option<Rc<TooltipState>>>,
    pub list_error: Mutable<Option<Rc<TooltipState>>>,
}

impl Default for Tooltips {
    fn default() -> Self {
        Self::new()
    }
}

impl Tooltips {
    pub fn new() -> Self {
        Self {
            delete: Mutable::new(None),
            list_error: Mutable::new(None),
        }
    }
}

impl<RawData: RawDataExt, E: ExtraExt> CardsBase<RawData, E> {
    pub async fn new(
        init_args: BaseInitFromRawArgs<RawData, Mode, Step>,
        extra: E,
        debug: Option<DebugSettings>,
    ) -> Rc<Self> {
        let BaseInitFromRawArgs {
            raw,
            asset_id,
            asset,
            module_id,
            theme_id,
            history,
            step,
            module_kind,
            ..
        } = init_args;

        let content = raw.get_content().unwrap_ji().clone();
        let per_play = bodies::clamped_questions_per_play(&raw.as_body()).unwrap_or_default();

        let debug = debug.unwrap_or_default();
        let assess_review = debug.assess_review
            || matches!(&asset, Asset::Jig(jig) if jig.jig_data.assess_review.is_some());
        if assess_review && step.get() == Step::One {
            step.set(Step::Two);
        }

        let pairs: Vec<(Card, Card)> = content
            .pairs
            .iter()
            .map(|pair| (pair.0.clone().into(), pair.1.clone().into()))
            .collect();

        let pairs = MutableVec::new_with_values(pairs);

        let mode = content.mode;
        let instructions = Mutable::new(content.instructions);
        let feedback = Mutable::new(content.feedback);

        let background = Mutable::new(content.background);

        let state = Rc::new(Self {
            jig_id: *asset_id.unwrap_jig(),
            module_id,
            history,
            step: step.read_only(),
            theme_id,
            instructions,
            feedback,
            mode,
            tooltips: Tooltips::new(),
            pairs,
            selected_pair: Mutable::new(None),
            background,
            can_continue_next: Mutable::new(false),
            continue_next_fn: Mutable::new(None),
            extra,
            module_kind,
            debug,
            assess_review,
            question_ids: content.question_ids.clone(),
            per_play: Mutable::new(per_play),
        });

        // Because images mode doesn't give the teacher a way to initialize a list, we create
        // a default pair of cards for them to add images into.
        if let Mode::Images = state.mode {
            if state.pairs.lock_ref().is_empty() {
                state.add_pair();
            }
        }

        state
    }

    /// Assess & Review JIGs: a questions-per-play value clamped into this activity's stepper
    /// range (§4.7); other JIGs: unchanged
    pub fn clamp_per_play(&self, value: u32) -> u32 {
        if self.assess_review {
            bodies::clamp_per_play(self.module_kind, value, self.pairs.lock_ref().len())
        } else {
            value
        }
    }

    /// Assess & Review JIGs: the stepper range `(min, max, step)` for questions per play
    pub fn per_play_range(&self) -> (u32, u32, u32) {
        bodies::per_play_range(self.module_kind, self.pairs.lock_ref().len())
    }

    /// Re-read the questions-per-play value after a settings change
    pub fn refresh_per_play(&self) {
        if let Some(value) =
            bodies::clamped_questions_per_play(&self.history.get_current().as_body())
        {
            self.per_play.set_neq(value);
        }
    }

    /// Assess & Review JIGs: ask the JIG editor to open the question bank
    pub fn open_question_bank(&self) {
        let msg = IframeAction::new(ModuleToAssetEditorMessage::OpenQuestionBank);
        if msg.try_post_message_to_editor().is_err() {
            log::info!("Couldn't post message to the editor");
        }
    }

    /// The question side of each pair (text cards only), for previews
    pub fn question_texts(&self) -> Vec<String> {
        self.pairs
            .lock_ref()
            .iter()
            .filter_map(
                |(card, _)| match &raw::Card::from(card.clone()).card_content {
                    raw::CardContent::Text(text) => Some(text.clone()),
                    _ => None,
                },
            )
            .collect()
    }

    pub fn clone_pairs_raw(&self) -> Vec<(raw::Card, raw::Card)> {
        self.pairs
            .lock_ref()
            .iter()
            .map(|pair| (pair.0.clone().into(), pair.1.clone().into()))
            .collect()
    }

    pub fn is_empty_signal(&self) -> impl Signal<Item = bool> {
        self.pairs
            .signal_vec_cloned()
            .len()
            .map(|len| len == 0)
            .dedupe()
    }

    pub fn show_add_pair_signal(&self) -> impl Signal<Item = bool> {
        map_ref! {
            let step = self.step.signal_cloned(),
            let is_empty = self.is_empty_signal()
            => {
                match step {
                    Step::One => !is_empty,
                    _ => false
                }
            }
        }
    }

    pub fn theme_id_str_signal(&self) -> impl Signal<Item = &'static str> {
        self.theme_id.signal().map(|id| id.as_str_id())
    }

    pub fn is_valid(&self) -> bool {
        self.pairs
            .lock_ref()
            .iter()
            .filter(|(card_1, card_2)| card_1.get_is_valid_data() && card_2.get_is_valid_data())
            .count()
            >= 2
    }

    pub fn is_valid_signal(&self) -> impl Signal<Item = bool> {
        self.pairs
            .signal_vec_cloned()
            .map_signal(|(card_1, card_2)| {
                map_ref! {
                    let card_1_valid = card_1.is_valid_data_signal(),
                    let card_2_valid = card_2.is_valid_data_signal()
                        => {
                            *card_1_valid && *card_2_valid
                        }
                }
            })
            .to_signal_map(|xs| xs.iter().filter(|x| **x).count() >= 2)
    }
}

//the requirement for this indirection might be a compiler bug...
//I couldn't reproduce it on playground
//here was the latest attempt: https://play.rust-lang.org/?version=nightly&mode=debug&edition=2018&gist=75e158fa8d226b8fdc505ec8551ca259

impl<RawData: RawDataExt, E: ExtraExt> BaseExt<Step> for CardsBase<RawData, E> {
    type CanContinueSignal = impl Signal<Item = bool>;
    fn get_asset_id(&self) -> AssetId {
        self.jig_id.into()
    }

    fn get_module_id(&self) -> ModuleId {
        self.module_id
    }

    fn allowed_step_change(&self, from: Step, to: Step) -> bool {
        if self.is_step_locked(to) {
            return false;
        }
        match from {
            Step::One => self.is_valid(),
            _ => true,
        }
    }

    fn is_step_locked(&self, step: Step) -> bool {
        self.assess_review && step == Step::One
    }

    fn can_continue_next(&self) -> Self::CanContinueSignal {
        self.can_continue_next.signal()
    }

    fn continue_next(&self) -> bool {
        if self.can_continue_next.get() {
            match self.step.get() {
                Step::One | Step::Three => match self.continue_next_fn.get_cloned() {
                    Some(continue_next_fn) => continue_next_fn(),
                    None => false,
                },
                _ => false,
            }
        } else {
            false
        }
    }
}

#[derive(Clone)]
pub struct Card {
    pub audio: Option<Audio>,
    pub card_content: CardContent,
}

#[derive(Clone)]
pub enum CardContent {
    Text(Mutable<String>),
    Image(Mutable<Option<Image>>),
}

impl Card {
    pub fn new_text(data: String) -> Self {
        Self {
            audio: None,
            card_content: CardContent::Text(Mutable::new(data)),
        }
    }
    pub fn new_image(data: Option<Image>) -> Self {
        Self {
            audio: None,
            card_content: CardContent::Image(Mutable::new(data)),
        }
    }

    pub fn as_text_mutable(&self) -> &Mutable<String> {
        match &self.card_content {
            CardContent::Text(m) => m,
            _ => panic!("not a text type!"),
        }
    }
    pub fn as_image_mutable(&self) -> &Mutable<Option<Image>> {
        match &self.card_content {
            CardContent::Image(m) => m,
            _ => panic!("not an image type!"),
        }
    }

    pub fn get_is_valid_data(&self) -> bool {
        match &self.card_content {
            CardContent::Text(text) => !text.lock_ref().is_empty(),
            CardContent::Image(image) => image.lock_ref().is_some(),
        }
    }

    pub fn is_valid_data_signal(&self) -> impl Signal<Item = bool> {
        match &self.card_content {
            CardContent::Text(text) => EitherSignal::Left(text.signal_ref(|text| !text.is_empty())),
            CardContent::Image(image) => {
                EitherSignal::Right(image.signal_ref(|image| image.is_some()))
            }
        }
    }
}

impl From<raw::Card> for Card {
    fn from(raw_card: raw::Card) -> Self {
        let card_content = match raw_card.card_content {
            raw::CardContent::Text(x) => CardContent::Text(Mutable::new(x)),
            raw::CardContent::Image(x) => CardContent::Image(Mutable::new(x)),
        };

        Self {
            audio: raw_card.audio,
            card_content,
        }
    }
}

impl From<Card> for raw::Card {
    fn from(card: Card) -> Self {
        let card_content = match card.card_content {
            CardContent::Text(x) => raw::CardContent::Text(x.get_cloned()),
            CardContent::Image(x) => raw::CardContent::Image(x.get_cloned()),
        };

        Self {
            audio: card.audio,
            card_content,
        }
    }
}
