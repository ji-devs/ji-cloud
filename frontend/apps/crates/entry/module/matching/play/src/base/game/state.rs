use super::card::state::*;
use crate::base::state::Base;
use components::audio::mixer::AudioHandle;
use components::module::_groups::cards::play::assess_review::question_id;
use dominator_helpers::futures::AsyncLoader;
use futures_signals::signal::Mutable;
use itertools::Itertools;
use rand::prelude::*;
use shared::domain::jig::codes::JigPlaySessionMatchingCard;
use shared::domain::module::body::_groups::cards::Card;
use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;
use std::sync::atomic::AtomicUsize;
use utils::prelude::*;

pub struct Game {
    pub base: Rc<Base>,
    pub audio_handle: Rc<RefCell<Option<AudioHandle>>>,
    pub transition: AsyncLoader,
    pub rng: RefCell<ThreadRng>,
    pub remaining: RefCell<Vec<CardPairId>>,
    pub used: RefCell<Vec<CardPairId>>,
    pub current: Mutable<Option<Rc<Current>>>,
    pub rounds_played: AtomicUsize,
}
impl Game {
    pub fn new(base: Rc<Base>) -> Rc<Self> {
        let _self = Rc::new(Self {
            base,
            audio_handle: Default::default(),
            transition: AsyncLoader::new(),
            remaining: RefCell::new(Vec::new()),
            used: RefCell::new(Vec::new()),
            rng: RefCell::new(thread_rng()),
            current: Mutable::new(None),
            rounds_played: AtomicUsize::new(0),
        });
        Self::reset_deck(_self.clone());
        Self::next(_self.clone());

        _self
    }

    pub fn get_current(&self) -> Option<Rc<Current>> {
        self.current.get_cloned()
    }
}

#[derive(Clone, Debug)]
pub struct CardPairId(pub Card, pub Card, pub usize);

#[derive(Clone)]
pub struct Current {
    pub top: Vec<Rc<CardTop>>,
    pub bottom: Vec<Rc<CardBottom>>,
    pub drag: Mutable<Option<Rc<CardDrag>>>,
}

impl Current {
    pub fn new(game: Rc<Game>) -> Rc<Self> {
        let remaining = &mut *game.remaining.borrow_mut();
        let used = &mut *game.used.borrow_mut();
        let rng = &mut *game.rng.borrow_mut();

        let _deck_len = remaining.len() + used.len();

        let amount: usize = game.base.settings.n_choices.into();
        let amount: usize = amount.min(game.base.raw_pairs.len());

        // Remaining and used is split so that we can detect
        // when the entire deck has been looped through
        // which can be useful for educational purposes
        // even though it technically isn't in play settings yet

        let dealt_group = game
            .base
            .dealt_groups
            .as_ref()
            .and_then(|groups| groups.borrow_mut().pop_front());

        let others: Vec<CardPairId> = match dealt_group {
            // Assess & Review JIGs: this round's group of dealt pairs
            Some(group) => group
                .into_iter()
                .map(|index| {
                    let pair = &game.base.raw_pairs[index];
                    CardPairId(pair.0.clone(), pair.1.clone(), index)
                })
                .collect(),
            None => {
                //remove our target from potential choices
                let target = remaining.pop().unwrap_ji();

                //first get all the potential choices
                let mut others: Vec<&CardPairId> = remaining.iter().chain(used.iter()).collect();
                //shuffle them up
                others.shuffle(rng);

                //take just what we need
                let mut others: Vec<CardPairId> =
                    others.into_iter().take(amount - 1).cloned().collect();

                //add in our target
                others.push(target.clone());

                //re-shuffle to move it
                others.shuffle(rng);

                //add the target to the used buffer
                used.push(target);

                others
            }
        };

        // clone into top/bottom
        let mut top: Vec<(usize, Rc<CardTop>)> = others
            .iter()
            .map(|choice| {
                (
                    choice.2,
                    Rc::new(CardChoice::<TopPhase>::new(game.clone(), choice.clone())),
                )
            })
            .collect();

        let mut bottom: Vec<Rc<CardBottom>> = others
            .iter()
            .map(|choice| Rc::new(CardChoice::<BottomPhase>::new(game.clone(), choice.clone())))
            .collect();

        //shuffle again so there's some horizontal difference
        top.shuffle(rng);
        bottom.shuffle(rng);

        // build up reports for each cards
        let round: HashMap<usize, JigPlaySessionMatchingCard> = top
            .iter()
            .map(|(i, _)| {
                (
                    *i,
                    JigPlaySessionMatchingCard {
                        failed_tries: 0,
                        question_id: question_id(&game.base.question_ids, *i),
                        // succeeded: false,
                    },
                )
            })
            .collect();
        game.base.play_report.lock_mut().rounds.push(round);

        // remove index
        let top = top.into_iter().map(|(_, card)| card).collect_vec();

        Rc::new(Self {
            top,
            bottom,
            drag: Mutable::new(None),
        })
    }
}
