use components::{
    backgrounds::{callbacks::Callbacks as BackgroundsCallbacks, state::Backgrounds},
    image::tag::ImageTag,
    module::{_common::edit::prelude::*, _groups::design::edit::design_ext::DesignExt},
    stickers::{
        callbacks::Callbacks as StickersCallbacks,
        state::{Sticker, Stickers},
    },
    text_editor::{TextEditor, TextEditorCallbacks},
};
use dominator::clone;
use futures_signals::signal::{Mutable, ReadOnlyMutable, Signal, SignalExt};
use shared::domain::{
    asset::AssetId,
    image::ImageId,
    module::{
        body::{
            tracing::{
                validate_item, BuiltInSet, ItemSource, ModuleData as RawData, PlaySettings,
                Selection, Step, TraceItem,
            },
            BodyExt, ModuleAssist,
        },
        ModuleId,
    },
    tracing_alphabet::{TracingAlphabet, TracingAlphabetSummary},
    user::UserScope,
};
use std::{cell::RefCell, rc::Rc};
use tracing_common::{board::BoardInk, geometry::Point};
use utils::prelude::*;

/// The Content step's sidebar tabs.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ContentTab {
    Letters,
    Numbers,
    Shapes,
    Upload,
}

impl ContentTab {
    pub fn for_source(source: &ItemSource) -> Self {
        match source {
            ItemSource::BuiltIn {
                set: BuiltInSet::Numbers,
                ..
            } => Self::Numbers,
            ItemSource::BuiltIn {
                set: BuiltInSet::Shapes,
                ..
            } => Self::Shapes,
            ItemSource::Upload => Self::Upload,
            _ => Self::Letters,
        }
    }
}

/// Draw or edit points in the stroke tool.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ToolMode {
    Draw,
    Edit,
}

/// The stroke tool: used for uploaded shapes, "Edit stroke order" and alphabet drawing.
pub struct StrokeTool {
    pub mode: Mutable<ToolMode>,
    pub selected: Mutable<Option<usize>>,
    /// points of the stroke being drawn
    pub drawing: RefCell<Vec<Point>>,
    /// the stroke being drawn, for the board
    pub preview: Mutable<Vec<BoardInk>>,
}

impl StrokeTool {
    pub fn new() -> Self {
        Self {
            mode: Mutable::new(ToolMode::Draw),
            selected: Mutable::new(None),
            drawing: RefCell::new(Vec::new()),
            preview: Mutable::new(Vec::new()),
        }
    }
}

/// Drawing the strokes of a shared alphabet, one glyph at a time.
pub struct AlphabetEditor {
    pub alphabet: Mutable<TracingAlphabet>,
    pub index: Mutable<usize>,
    pub error: Mutable<Option<String>>,
}

/// A change of source that waits for "Replace the N items?"
#[derive(Clone, Debug, PartialEq)]
pub struct PendingSource {
    pub source: ItemSource,
    pub item_count: usize,
}

/// Dialogs over the editor.
#[derive(Clone)]
pub enum Dialog {
    AddLanguage(Rc<AddLanguageState>),
    ManageLanguages(Rc<ManageLanguagesState>),
}

/// The Manage languages dialog (admins).
pub struct ManageLanguagesState {
    pub list: Mutable<Vec<TracingAlphabetSummary>>,
    pub error: Mutable<Option<String>>,
}

/// The Add language dialog's uploads.
pub struct AddLanguageState {
    /// uploaded pictures: image id and URL, in order
    pub pictures: Mutable<Vec<(ImageId, String)>>,
    pub uploading: Mutable<bool>,
    pub saving: Mutable<bool>,
    pub error: Mutable<Option<String>>,
}

impl AddLanguageState {
    pub fn new() -> Rc<Self> {
        Rc::new(Self {
            pictures: Mutable::new(Vec::new()),
            uploading: Mutable::new(false),
            saving: Mutable::new(false),
            error: Mutable::new(None),
        })
    }
}

/// What the canvas board shows.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct BoardProps {
    pub strokes: Vec<String>,
    pub lane_width: f32,
    pub guide_image: Option<String>,
    pub guide_outline: Option<String>,
    pub label: String,
    pub handles: Vec<Vec<f32>>,
    /// the stroke tool is open: the board takes drawing input
    pub tool_open: bool,
    pub edit_points: bool,
    pub highlight: i32,
    /// nothing to show yet
    pub empty: bool,
}

pub struct Base {
    pub history: Rc<HistoryStateImpl<RawData>>,
    pub step: ReadOnlyMutable<Step>,
    pub step_mut: Mutable<Step>,
    pub theme_id: Mutable<ThemeId>,
    pub instructions: Mutable<ModuleAssist>,
    pub asset_id: AssetId,
    pub module_id: ModuleId,
    pub continue_next_fn: ContinueNextFn,
    pub backgrounds: Rc<Backgrounds>,
    pub stickers: Rc<Stickers<Sticker>>,
    /// kept alive for the stickers' text editing
    pub _text_editor: Rc<TextEditor>,

    // Tracing
    pub source: Mutable<ItemSource>,
    pub selection: Mutable<Selection>,
    pub items: Mutable<Vec<TraceItem>>,
    pub current: Mutable<usize>,
    pub play_settings: Mutable<PlaySettings>,
    pub tab: Mutable<ContentTab>,
    pub alphabets: Mutable<Vec<TracingAlphabetSummary>>,
    /// the shared alphabet the source points at, once loaded
    pub alphabet: Mutable<Option<Rc<TracingAlphabet>>>,
    /// A range: the first tap sets From, the next sets To
    pub range_anchor: RefCell<Option<String>>,
    /// "Edit stroke order" is open for a built-in item
    pub editing_strokes: Mutable<bool>,
    pub stroke_tool: Rc<StrokeTool>,
    pub alphabet_editor: Mutable<Option<Rc<AlphabetEditor>>>,
    pub pending: Mutable<Option<PendingSource>>,
    pub dialog: Mutable<Option<Dialog>>,
    pub board: Mutable<BoardProps>,
    pub is_admin: bool,
}

impl Base {
    pub async fn new(init_args: BaseInitFromRawArgs<RawData, (), Step>) -> Rc<Self> {
        let BaseInitFromRawArgs {
            mut raw,
            asset_id,
            theme_id,
            module_id,
            history,
            step,
            asset,
            ..
        } = init_args;

        if raw.content.is_none() {
            raw = RawData::new_with_mode_and_theme((), asset.theme());
            history.push_modify(clone!(raw => |init| {
                *init = raw;
            }));
            theme_id.set(asset.theme());
        }

        let content = raw.content.unwrap_ji();
        let base_content = content.base;

        let stickers_ref: Rc<RefCell<Option<Rc<Stickers<Sticker>>>>> = Rc::new(RefCell::new(None));

        let text_editor = TextEditor::new(
            theme_id.read_only(),
            None,
            TextEditorCallbacks::new(
                Some(clone!(stickers_ref => move |value:&str| {
                    if let Some(stickers) = stickers_ref.borrow().as_ref() {
                        Stickers::add_text(stickers.clone(), value.to_string());
                    }
                })),
                Some(clone!(stickers_ref => move |value:&str| {
                    if let Some(stickers) = stickers_ref.borrow().as_ref() {
                        stickers.set_current_text_value(value.to_string());
                    }
                })),
                Some(clone!(stickers_ref => move || {
                    if let Some(stickers) = stickers_ref.borrow().as_ref() {
                        stickers.stop_current_text_editing();
                    }
                })),
            ),
        );

        let backgrounds = Rc::new(Backgrounds::from_raw(
            &base_content.backgrounds,
            theme_id.read_only(),
            BackgroundsCallbacks::new(Some(clone!(history => move |raw_bgs| {
                history.push_modify(|raw| {
                    if let Some(content) = &mut raw.content {
                        content.base.backgrounds = raw_bgs;
                    }
                });
            }))),
        ));

        let stickers = Stickers::new(
            text_editor.clone(),
            StickersCallbacks::new(Some(clone!(history => move |stickers:&[Sticker]| {
                history.push_modify(|raw| {
                    if let Some(content) = &mut raw.content {
                        content.base.stickers = stickers
                            .iter()
                            .map(|sticker| sticker.to_raw())
                            .collect();
                    }
                });
            }))),
        );

        stickers.replace_all(
            base_content
                .stickers
                .iter()
                .map(|raw_sticker| Sticker::new(stickers.clone(), raw_sticker))
                .collect::<Vec<Sticker>>(),
        );

        *stickers_ref.borrow_mut() = Some(stickers.clone());

        let is_admin = utils::init::user::get_user_cloned()
            .map(|user| user.scopes.contains(&UserScope::Admin))
            .unwrap_or(false);

        let tab = ContentTab::for_source(&content.source);

        let _self = Rc::new(Self {
            asset_id,
            module_id,
            history,
            step: step.read_only(),
            step_mut: step,
            continue_next_fn: Mutable::new(None),
            theme_id,
            instructions: Mutable::new(base_content.instructions),
            _text_editor: text_editor,
            backgrounds,
            stickers,
            source: Mutable::new(content.source),
            selection: Mutable::new(content.selection),
            items: Mutable::new(content.items),
            current: Mutable::new(0),
            play_settings: Mutable::new(content.play_settings),
            tab: Mutable::new(tab),
            alphabets: Mutable::new(Vec::new()),
            alphabet: Mutable::new(None),
            range_anchor: RefCell::new(None),
            editing_strokes: Mutable::new(false),
            stroke_tool: Rc::new(StrokeTool::new()),
            alphabet_editor: Mutable::new(None),
            pending: Mutable::new(None),
            dialog: Mutable::new(None),
            board: Mutable::new(BoardProps::default()),
            is_admin,
        });

        _self.refresh_board();
        _self.load_alphabets();
        if let ItemSource::SharedAlphabet { id, .. } = _self.source.get_cloned() {
            _self.load_alphabet(id, None);
        }

        _self
    }
}

impl BaseExt<Step> for Base {
    type CanContinueSignal = impl Signal<Item = bool>;

    fn allowed_step_change(&self, _from: Step, _to: Step) -> bool {
        true
    }

    fn can_continue_next(&self) -> Self::CanContinueSignal {
        let items = self.items.clone();
        self.step.signal().switch(move |step| {
            items.signal_ref(move |items| match step {
                Step::Two => {
                    !items.is_empty() && items.iter().all(|item| validate_item(item).is_ok())
                }
                _ => true,
            })
        })
    }

    fn continue_next(&self) -> bool {
        match self.step.get() {
            Step::Three => match self.continue_next_fn.get_cloned() {
                Some(continue_next_fn) => continue_next_fn(),
                None => false,
            },
            _ => false,
        }
    }

    fn get_asset_id(&self) -> AssetId {
        self.asset_id
    }

    fn get_module_id(&self) -> ModuleId {
        self.module_id
    }
}

impl DesignExt<()> for Base {
    fn get_backgrounds(&self) -> Rc<Backgrounds> {
        Rc::clone(&self.backgrounds)
    }

    fn get_theme(&self) -> Mutable<ThemeId> {
        self.theme_id.clone()
    }

    fn set_theme(&self, theme: ThemeId) {
        self.theme_id.set(theme);

        self.history.push_modify(|raw| {
            raw.set_theme(theme);
        });
    }

    fn get_image_tag_priorities(&self) -> Option<Vec<ImageTag>> {
        None
    }
}
