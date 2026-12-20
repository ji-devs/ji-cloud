use super::{
    footer::state::Footer, header::state::Header, main::state::Main, overlay::state::Overlay,
    sidebar::state::Sidebar, state::*,
};
use components::module::_common::edit::prelude::*;
use shared::domain::module::body::{
    tracing::{
        BuiltInSet, Guide, ItemSource, LetterCase, ModuleData as RawData, Selection, Step, Stroke,
        TraceItem, DEFAULT_LANE_WIDTH, MAX_ITEMS,
    },
    Audio, Image,
};
use std::rc::Rc;
use tracing_common::glyphs::GlyphSetId;
use uuid::Uuid;

use crate::strings::*;

pub async fn init_from_raw(
    init_args: BaseInitFromRawArgs<RawData, (), Step>,
) -> BaseInit<Step, Base, Main, Sidebar, Header, Footer, Overlay> {
    let force_step = {
        if init_args.source == InitSource::ForceRaw {
            crate::debug::settings().step
        } else {
            None
        }
    };

    let base = Base::new(init_args).await;

    BaseInit {
        force_step,
        force_theme: None,
        base: base.clone(),
        main: Rc::new(Main::new(base.clone())),
        sidebar: Rc::new(Sidebar::new(base.clone())),
        header: Rc::new(Header::new()),
        footer: Rc::new(Footer::new()),
        overlay: Rc::new(Overlay::new(base)),
    }
}

/// A glyph the current source offers.
#[derive(Clone, Debug)]
pub struct SourceGlyph {
    pub label: String,
    pub strokes: Vec<Stroke>,
    pub lane_width: f32,
    pub guide: Option<Guide>,
    /// has strokes (shared alphabets can have glyphs without strokes yet)
    pub ready: bool,
}

impl Base {
    /// Save the tracing content into the module body (with undo history).
    pub fn save(&self) {
        let source = self.source.get_cloned();
        let selection = self.selection.get_cloned();
        let items = self.items.get_cloned();
        let play_settings = self.play_settings.get_cloned();
        self.history.push_modify(move |raw| {
            if let Some(content) = &mut raw.content {
                content.source = source;
                content.selection = selection;
                content.items = items;
                content.play_settings = play_settings;
            }
        });
        self.refresh_board();
    }

    /// The glyphs of the current source, in set order.
    pub fn source_glyphs(&self) -> Vec<SourceGlyph> {
        match self.source.get_cloned() {
            ItemSource::BuiltIn { set, case } => GlyphSetId::for_source(set, case)
                .set()
                .glyphs
                .iter()
                .map(|g| SourceGlyph {
                    label: g.label.clone(),
                    strokes: g.strokes(),
                    lane_width: g.lane_width,
                    guide: None,
                    ready: true,
                })
                .collect(),
            ItemSource::SharedAlphabet { case, .. } => match self.alphabet.get_cloned() {
                Some(alphabet) => alphabet
                    .glyphs
                    .iter()
                    .filter(|g| !alphabet.has_case || g.case == Some(case) || g.case.is_none())
                    .map(|g| SourceGlyph {
                        label: g.label.clone(),
                        strokes: g.strokes.clone(),
                        lane_width: g.lane_width,
                        guide: Some(g.guide.clone()),
                        ready: g.is_ready(),
                    })
                    .collect(),
                None => Vec::new(),
            },
            ItemSource::Upload => Vec::new(),
        }
    }

    pub fn source_is_rtl(&self) -> bool {
        match self.source.get_cloned() {
            ItemSource::BuiltIn {
                set: BuiltInSet::HebrewPrint | BuiltInSet::HebrewCursive,
                ..
            } => true,
            ItemSource::SharedAlphabet { .. } => self
                .alphabet
                .get_cloned()
                .map(|a| a.direction.is_rtl())
                .unwrap_or(false),
            _ => false,
        }
    }

    pub fn source_has_case(&self) -> bool {
        match self.source.get_cloned() {
            ItemSource::BuiltIn { set, .. } => set.has_case(),
            ItemSource::SharedAlphabet { .. } => self
                .alphabet
                .get_cloned()
                .map(|a| a.has_case)
                .unwrap_or(false),
            ItemSource::Upload => false,
        }
    }

    /// An item for a glyph: the activity's existing item with that label (keeping its id,
    /// sound and edits), or a new one.
    fn item_for(&self, glyph: &SourceGlyph) -> TraceItem {
        if let Some(existing) = self
            .items
            .lock_ref()
            .iter()
            .find(|item| item.label == glyph.label)
        {
            return existing.clone();
        }
        let mut item = TraceItem::new(
            Uuid::new_v4(),
            glyph.label.clone(),
            glyph.strokes.clone(),
            glyph.lane_width,
        );
        item.guide = glyph.guide.clone();
        item
    }

    fn set_items(&self, items: Vec<TraceItem>, current: usize) {
        let len = items.len();
        self.items.set(items);
        self.current.set(current.min(len.saturating_sub(1)));
        self.editing_strokes.set_neq(false);
        self.save();
    }

    /// The labels between `from` and `to` in set order, as items.
    fn range_items(&self, from: &str, to: &str) -> Vec<TraceItem> {
        let glyphs = self.source_glyphs();
        let index = |label: &str| glyphs.iter().position(|g| g.label == label);
        match (index(from), index(to)) {
            (Some(a), Some(b)) => {
                let (lo, hi) = if a <= b { (a, b) } else { (b, a) };
                glyphs[lo..=hi]
                    .iter()
                    .filter(|g| g.ready)
                    .take(MAX_ITEMS)
                    .map(|g| self.item_for(g))
                    .collect()
            }
            _ => Vec::new(),
        }
    }

    /// A tap on the grid.
    pub fn select_glyph(&self, label: &str) {
        let glyphs = self.source_glyphs();
        let Some(glyph) = glyphs.iter().find(|g| g.label == label && g.ready) else {
            return;
        };
        match self.selection.get_cloned() {
            Selection::One => {
                self.set_items(vec![self.item_for(glyph)], 0);
            }
            Selection::Range { from, .. } => {
                let anchor = self.range_anchor.borrow_mut().take();
                match anchor {
                    // first tap: From
                    None => {
                        *self.range_anchor.borrow_mut() = Some(label.to_string());
                        self.selection.set(Selection::Range {
                            from: label.to_string(),
                            to: label.to_string(),
                        });
                        self.set_items(vec![self.item_for(glyph)], 0);
                    }
                    // second tap: To
                    Some(_) => {
                        let items = self.range_items(&from, label);
                        let current = items.iter().position(|i| i.label == label).unwrap_or(0);
                        self.selection.set(Selection::Range {
                            from,
                            to: label.to_string(),
                        });
                        self.set_items(items, current);
                    }
                }
            }
            Selection::Pick => {
                let mut items = self.items.get_cloned();
                if let Some(index) = items.iter().position(|i| i.label == label) {
                    items.remove(index);
                    let current = self.current.get().min(items.len().saturating_sub(1));
                    self.set_items(items, current);
                } else if items.len() < MAX_ITEMS {
                    items.push(self.item_for(glyph));
                    let current = items.len() - 1;
                    self.set_items(items, current);
                }
            }
        }
    }

    pub fn set_selection_mode(&self, mode: &str) {
        let items = self.items.get_cloned();
        let current = items.get(self.current.get()).cloned();
        *self.range_anchor.borrow_mut() = None;
        match mode {
            "one" => {
                self.selection.set(Selection::One);
                self.set_items(current.into_iter().collect(), 0);
            }
            "range" => {
                let label = current.map(|c| c.label).unwrap_or_default();
                self.selection.set(Selection::Range {
                    from: label.clone(),
                    to: label.clone(),
                });
                let items = self.range_items(&label, &label);
                self.set_items(items, 0);
            }
            _ => {
                self.selection.set(Selection::Pick);
                self.save();
            }
        }
    }

    pub fn set_range(&self, from: Option<String>, to: Option<String>) {
        if let Selection::Range {
            from: old_from,
            to: old_to,
        } = self.selection.get_cloned()
        {
            let from = from.unwrap_or(old_from);
            let to = to.unwrap_or(old_to);
            *self.range_anchor.borrow_mut() = None;
            let items = self.range_items(&from, &to);
            self.selection.set(Selection::Range { from, to });
            self.set_items(items, 0);
        }
    }

    pub fn select_item(&self, index: usize) {
        if index < self.items.lock_ref().len() {
            self.current.set(index);
            self.stroke_tool.selected.set(None);
            self.refresh_board();
        }
    }

    pub fn move_item(&self, from: usize, to: usize) {
        let mut items = self.items.get_cloned();
        if from < items.len() && to < items.len() {
            let item = items.remove(from);
            items.insert(to, item);
            self.set_items(items, to);
        }
    }

    /// The source a sidebar tab starts with.
    pub fn source_for_tab(&self, tab: ContentTab) -> ItemSource {
        match tab {
            ContentTab::Letters => ItemSource::BuiltIn {
                set: BuiltInSet::English,
                case: LetterCase::Upper,
            },
            ContentTab::Numbers => ItemSource::BuiltIn {
                set: BuiltInSet::Numbers,
                case: LetterCase::Upper,
            },
            ContentTab::Shapes => ItemSource::BuiltIn {
                set: BuiltInSet::Shapes,
                case: LetterCase::Upper,
            },
            ContentTab::Upload => ItemSource::Upload,
        }
    }

    pub fn select_tab(self: &Rc<Self>, tab: ContentTab) {
        if self.tab.get() == tab {
            return;
        }
        if ContentTab::for_source(&self.source.get_cloned()) == tab {
            self.tab.set(tab);
            return;
        }
        self.request_source(self.source_for_tab(tab));
    }

    /// Change the source, asking first when the activity has items.
    pub fn request_source(self: &Rc<Self>, source: ItemSource) {
        if source == self.source.get_cloned() {
            return;
        }
        let item_count = self.items.lock_ref().len();
        if item_count > 0 {
            self.pending.set(Some(PendingSource { source, item_count }));
        } else {
            self.apply_source(source);
        }
    }

    pub fn apply_source(self: &Rc<Self>, source: ItemSource) {
        self.pending.set(None);
        *self.range_anchor.borrow_mut() = None;
        self.tab.set(ContentTab::for_source(&source));
        if let ItemSource::SharedAlphabet { id, .. } = &source {
            let loaded = self
                .alphabet
                .get_cloned()
                .map(|a| a.id == *id)
                .unwrap_or(false);
            if !loaded {
                self.alphabet.set(None);
                self.load_alphabet(*id, None);
            }
        }
        self.source.set(source);
        self.selection.set(Selection::One);
        self.set_items(Vec::new(), 0);
    }

    pub fn set_case(self: &Rc<Self>, case: LetterCase) {
        let source = match self.source.get_cloned() {
            ItemSource::BuiltIn { set, .. } => ItemSource::BuiltIn { set, case },
            ItemSource::SharedAlphabet { id, .. } => ItemSource::SharedAlphabet { id, case },
            other => other,
        };
        self.request_source(source);
    }

    pub fn current_item(&self) -> Option<TraceItem> {
        self.items.lock_ref().get(self.current.get()).cloned()
    }

    /// Change the current item and save.
    pub fn update_current_item(&self, f: impl FnOnce(&mut TraceItem)) {
        let index = self.current.get();
        let mut items = self.items.get_cloned();
        if let Some(item) = items.get_mut(index) {
            f(item);
            self.items.set(items);
            self.save();
        }
    }

    pub fn set_item_audio(&self, audio: Option<Audio>) {
        self.update_current_item(|item| item.audio = audio);
    }

    pub fn set_item_picture(&self, image: Image) {
        if self.items.lock_ref().is_empty() {
            self.add_upload_item();
        }
        self.update_current_item(|item| item.guide = Some(Guide::Image(image)));
    }

    /// "+ Add another shape" (Upload tab)
    pub fn add_upload_item(&self) {
        let mut items = self.items.get_cloned();
        if items.len() >= MAX_ITEMS {
            return;
        }
        let n = items.len() + 1;
        items.push(TraceItem::new(
            Uuid::new_v4(),
            format!("{STR_SHAPE} {n}"),
            Vec::new(),
            DEFAULT_LANE_WIDTH,
        ));
        let current = items.len() - 1;
        self.selection.set(Selection::Pick);
        self.set_items(items, current);
    }

    pub fn remove_current_upload_item(&self) {
        let mut items = self.items.get_cloned();
        let index = self.current.get();
        if index < items.len() {
            items.remove(index);
            let current = index.min(items.len().saturating_sub(1));
            self.set_items(items, current);
        }
    }

    /// "Try it yourself" on the Settings step
    pub fn go_to_preview(&self) {
        self.step_mut.set(Step::Four);
    }
}
