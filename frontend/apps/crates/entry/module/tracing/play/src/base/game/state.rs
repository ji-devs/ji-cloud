use crate::base::state::Base;
use futures_signals::signal::Mutable;
use gloo_timers::callback::Timeout;
use shared::{
    domain::module::body::tracing::{Guide, TraceItem},
    media::PngImageFile,
};
use std::{
    cell::{Cell, RefCell},
    rc::Rc,
};
use tracing_common::{
    board::BoardInk,
    scoring::{TryScore, TryState},
};
use utils::path::module_image_url;

#[derive(Clone)]
pub enum Phase {
    Tracing,
    ScoreCard(Rc<ScoreInfo>),
    WellDone,
}

pub struct ScoreInfo {
    pub score: TryScore,
    pub stars: u8,
    pub passed: bool,
    /// this try is the best so far
    pub saved_best: bool,
    pub best: u8,
    /// this try unlocked the fun cursors
    pub unlocked_now: bool,
    pub tries_left: bool,
    pub is_last: bool,
    /// the trace, in its real colors
    pub ink: Vec<BoardInk>,
}

pub struct Game {
    pub base: Rc<Base>,
    pub index: usize,
    pub item: Rc<TraceItem>,
    pub strokes: Vec<String>,
    pub guide_image: Option<String>,
    pub guide_outline: Option<String>,
    pub try_state: RefCell<TryState>,
    pub ink: Mutable<Vec<BoardInk>>,
    pub fading: Mutable<Vec<BoardInk>>,
    pub phase: Mutable<Phase>,
    /// The stroke to draw next
    pub current_stroke: Mutable<Option<usize>>,
    /// One flag per stroke
    pub done: Mutable<Vec<bool>>,
    /// "Start here" or "Start at number 2"
    pub start_label: Mutable<Option<String>>,
    /// Ring and parked cursor at the current stroke's start
    pub show_ring: Mutable<bool>,
    /// The ring is shown because a stroke was rejected
    pub rejected_hint: Cell<bool>,
    pub oops: Mutable<bool>,
    pub oops_timer: RefCell<Option<Timeout>>,
    pub audio_played: Cell<bool>,
    /// The best score before this try, for the "Best score" chip
    pub best_before: Option<u8>,
    /// No tries left on this item: shown, but not traceable
    pub locked: bool,
    /// Shows where to start after a rejected stroke has faded
    pub reject_timer: RefCell<Option<Timeout>>,
}

impl Game {
    pub fn new(base: Rc<Base>, index: usize, item: Rc<TraceItem>) -> Rc<Self> {
        let try_state = TryState::new(&item, base.settings.strictness, base.settings.out_of_order);
        let strokes: Vec<String> = item.strokes.iter().map(|s| s.path.clone()).collect();
        let (guide_image, guide_outline) = match &item.guide {
            Some(Guide::Image(image)) => (
                Some(module_image_url(
                    image.lib,
                    image.kind,
                    PngImageFile::Resized,
                    image.id,
                )),
                None,
            ),
            Some(Guide::Outline(d)) => (None, Some(d.clone())),
            None => (None, None),
        };
        let show_start = base.settings.show_start;
        let stroke_count = strokes.len();
        let (best_before, _) = base.item_report(index);
        let locked = !base.tries_left(index);
        let show_start = show_start && !locked;

        Rc::new(Self {
            base,
            index,
            item,
            strokes,
            guide_image,
            guide_outline,
            try_state: RefCell::new(try_state),
            ink: Mutable::new(Vec::new()),
            fading: Mutable::new(Vec::new()),
            phase: Mutable::new(Phase::Tracing),
            current_stroke: Mutable::new(Some(0)),
            done: Mutable::new(vec![false; stroke_count]),
            start_label: Mutable::new(
                show_start.then(|| crate::strings::STR_START_HERE.to_string()),
            ),
            show_ring: Mutable::new(show_start),
            rejected_hint: Cell::new(false),
            oops: Mutable::new(false),
            oops_timer: RefCell::new(None),
            audio_played: Cell::new(false),
            best_before,
            locked,
            reject_timer: RefCell::new(None),
        })
    }
}
