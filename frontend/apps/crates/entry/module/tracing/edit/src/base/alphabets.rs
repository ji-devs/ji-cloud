//! Shared alphabets: list, load, add a language, draw its strokes, and hide (admins).

use super::state::*;
use components::image::upload::upload_user_image;
use dominator::clone;
use futures_signals::signal::Mutable;
use shared::{
    api::endpoints::tracing_alphabet as endpoints,
    domain::{
        image::ImageSize,
        jig::TextDirection,
        module::body::{
            tracing::{Guide, ItemSource, LetterCase, DEFAULT_LANE_WIDTH},
            Image,
        },
        tracing_alphabet::{
            AlphabetSource, TracingAlphabet, TracingAlphabetCreatePath,
            TracingAlphabetCreateRequest, TracingAlphabetGetPath, TracingAlphabetHidePath,
            TracingAlphabetId, TracingAlphabetListPath, TracingAlphabetListQuery,
            TracingAlphabetUnhidePath, TracingGlyphCreate, TracingGlyphUpdatePath,
            TracingGlyphUpdateRequest,
        },
    },
    media::{MediaLibrary, PngImageFile},
};
use std::rc::Rc;
use tracing_common::events::AddLanguageData;
use utils::{path::image_lib_url, prelude::*};
use wasm_bindgen_futures::spawn_local;

use crate::strings::*;

/// What to do with an alphabet once it has loaded.
pub type AlphabetLoaded = Box<dyn FnOnce(&Rc<Base>, TracingAlphabet)>;

/// The API answered 409 (a visible alphabet has this name).
const STATUS_CONFLICT: u16 = 409;

impl Base {
    /// Visible alphabets for the dropdown. Failures (e.g. signed out on the debug route) leave
    /// the list empty.
    pub fn load_alphabets(self: &Rc<Self>) {
        let state = self.clone();
        spawn_local(async move {
            let (res, _) = endpoints::List::api_with_auth_status(
                TracingAlphabetListPath(),
                Some(TracingAlphabetListQuery::default()),
            )
            .await;
            if let Ok(res) = res {
                let mut alphabets = res.alphabets;
                alphabets.retain(|a| a.ready_count > 0 || a.can_edit);
                alphabets.sort_by_key(|a| a.name.to_lowercase());
                state.alphabets.set(alphabets);
            }
        });
    }

    /// Load a shared alphabet's glyphs, then optionally do something with it.
    pub fn load_alphabet(self: &Rc<Self>, id: TracingAlphabetId, then: Option<AlphabetLoaded>) {
        let state = self.clone();
        spawn_local(async move {
            let (res, _) =
                endpoints::Get::api_with_auth_status(TracingAlphabetGetPath(id), None).await;
            if let Ok(res) = res {
                if matches!(state.source.get_cloned(), ItemSource::SharedAlphabet { id: current, .. } if current == id)
                {
                    state.alphabet.set(Some(Rc::new(res.alphabet.clone())));
                }
                if let Some(then) = then {
                    then(&state, res.alphabet);
                }
            }
        });
    }

    /// The Alphabet dropdown's value: built-in set, shared alphabet, or an action.
    pub fn select_alphabet(self: &Rc<Self>, value: &str) {
        let case = match self.source.get_cloned() {
            ItemSource::BuiltIn { case, .. } | ItemSource::SharedAlphabet { case, .. } => case,
            ItemSource::Upload => LetterCase::Upper,
        };
        let source = match value {
            "english" => ItemSource::BuiltIn {
                set: shared::domain::module::body::tracing::BuiltInSet::English,
                case,
            },
            "hebrew_print" => ItemSource::BuiltIn {
                set: shared::domain::module::body::tracing::BuiltInSet::HebrewPrint,
                case,
            },
            "hebrew_cursive" => ItemSource::BuiltIn {
                set: shared::domain::module::body::tracing::BuiltInSet::HebrewCursive,
                case,
            },
            "add" => {
                self.dialog
                    .set(Some(Dialog::AddLanguage(AddLanguageState::new())));
                return;
            }
            "manage" => {
                self.open_manage_languages();
                return;
            }
            other => match other.parse::<TracingAlphabetId>() {
                Ok(id) => ItemSource::SharedAlphabet { id, case },
                Err(_) => return,
            },
        };
        self.request_source(source);
    }

    /// Upload letter pictures picked in the Add language dialog.
    pub fn upload_pictures(
        self: &Rc<Self>,
        dialog: Rc<AddLanguageState>,
        files: Vec<web_sys::File>,
    ) {
        dialog.uploading.set(true);
        spawn_local(async move {
            for file in files {
                match upload_user_image(ImageSize::Sticker, &file, None).await {
                    Ok(id) => {
                        let url = image_lib_url(MediaLibrary::User, PngImageFile::Resized, id);
                        dialog.pictures.lock_mut().push((id, url));
                    }
                    Err(_) => dialog.error.set(Some(STR_ERROR_UPLOAD.to_string())),
                }
            }
            dialog.uploading.set(false);
        });
    }

    /// "Add language and draw strokes": save the alphabet, then open the stroke tool.
    pub fn add_language(self: &Rc<Self>, dialog: Rc<AddLanguageState>, data: AddLanguageData) {
        let direction = if data.direction == "rtl" {
            TextDirection::RightToLeft
        } else {
            TextDirection::LeftToRight
        };
        let (source, glyphs) = if data.source == "pictures" {
            let pictures = dialog.pictures.get_cloned();
            let glyphs = pictures
                .iter()
                .zip(data.labels.iter())
                .map(|((id, _), label)| TracingGlyphCreate {
                    label: label.trim().to_string(),
                    case: None,
                    guide: Guide::Image(Image {
                        id: *id,
                        lib: MediaLibrary::User,
                        kind: Default::default(),
                    }),
                    lane_width: DEFAULT_LANE_WIDTH,
                })
                .collect();
            (AlphabetSource::Pictures, glyphs)
        } else {
            let glyphs = data
                .glyphs
                .iter()
                .map(|g| TracingGlyphCreate {
                    label: g.label.clone(),
                    case: match g.case.as_deref() {
                        Some("upper") => Some(LetterCase::Upper),
                        Some("lower") => Some(LetterCase::Lower),
                        _ => None,
                    },
                    guide: Guide::Outline(g.outline.clone()),
                    lane_width: DEFAULT_LANE_WIDTH,
                })
                .collect();
            (AlphabetSource::Font, glyphs)
        };
        let req = TracingAlphabetCreateRequest {
            name: data.name.trim().to_string(),
            direction,
            source,
            has_case: data.has_case,
            glyphs,
        };
        if let Err(error) = req.validate() {
            dialog.error.set(Some(error.to_string()));
            return;
        }

        dialog.saving.set(true);
        dialog.error.set(None);
        let state = self.clone();
        spawn_local(async move {
            let (res, status) =
                endpoints::Create::api_with_auth_status(TracingAlphabetCreatePath(), Some(req))
                    .await;
            dialog.saving.set(false);
            match res {
                Ok(created) => {
                    state.dialog.set(None);
                    state.load_alphabets();
                    state.load_alphabet(
                        created.id,
                        Some(Box::new(|state, alphabet| {
                            state.open_alphabet_editor(alphabet)
                        })),
                    );
                }
                Err(_) if status == STATUS_CONFLICT => {
                    dialog
                        .error
                        .set(Some(STR_ERROR_LANGUAGE_EXISTS.to_string()));
                }
                Err(_) => dialog.error.set(Some(STR_ERROR_LANGUAGE.to_string())),
            }
        });
    }

    /// Draw the strokes of an alphabet, starting at its first glyph without strokes.
    pub fn open_alphabet_editor(self: &Rc<Self>, alphabet: TracingAlphabet) {
        let index = alphabet
            .glyphs
            .iter()
            .position(|g| !g.is_ready())
            .unwrap_or(0);
        self.stroke_tool.selected.set(None);
        self.stroke_tool.mode.set(ToolMode::Draw);
        self.alphabet_editor.set(Some(Rc::new(AlphabetEditor {
            alphabet: Mutable::new(alphabet),
            index: Mutable::new(index),
            error: Mutable::new(None),
        })));
        self.refresh_board();
    }

    /// "Draw strokes" for the selected shared alphabet (creator or admin).
    pub fn edit_current_alphabet(self: &Rc<Self>) {
        if let ItemSource::SharedAlphabet { id, .. } = self.source.get_cloned() {
            self.load_alphabet(
                id,
                Some(Box::new(|state, alphabet| {
                    state.open_alphabet_editor(alphabet)
                })),
            );
        }
    }

    pub fn alphabet_glyph_step(self: &Rc<Self>, delta: i32) {
        if let Some(editor) = self.alphabet_editor.get_cloned() {
            let len = editor.alphabet.lock_ref().glyphs.len() as i32;
            let next = (editor.index.get() as i32 + delta).clamp(0, (len - 1).max(0));
            editor.index.set(next as usize);
            self.stroke_tool.selected.set(None);
            self.refresh_board();
        }
    }

    /// Leave the alphabet stroke tool. Work is saved glyph by glyph, so it can be resumed.
    pub fn close_alphabet_editor(self: &Rc<Self>) {
        let editor = self.alphabet_editor.replace(None);
        self.load_alphabets();
        if let Some(editor) = editor {
            let alphabet = editor.alphabet.get_cloned();
            let id = alphabet.id;
            if alphabet.ready_count() > 0 {
                match self.source.get_cloned() {
                    ItemSource::SharedAlphabet { id: current, .. } if current == id => {
                        self.alphabet.set(Some(Rc::new(alphabet)));
                    }
                    _ => self.request_source(ItemSource::SharedAlphabet {
                        id,
                        case: LetterCase::Upper,
                    }),
                }
            }
        }
        self.refresh_board();
    }

    /// Save one glyph's strokes to the API.
    pub fn save_glyph(&self, editor: Rc<AlphabetEditor>, index: usize) {
        let (id, req) = {
            let alphabet = editor.alphabet.lock_ref();
            let Some(glyph) = alphabet.glyphs.get(index) else {
                return;
            };
            (
                alphabet.id,
                TracingGlyphUpdateRequest {
                    strokes: glyph.strokes.clone(),
                    lane_width: glyph.lane_width,
                },
            )
        };
        if req.validate(index).is_err() {
            // keep drawing; only valid strokes are saved
            return;
        }
        spawn_local(clone!(editor => async move {
            let (res, _) = endpoints::UpdateGlyph::api_with_auth_status(
                TracingGlyphUpdatePath(id, index as u16),
                Some(req),
            )
            .await;
            editor.error.set(res.err().map(|_| STR_ERROR_SAVE_GLYPH.to_string()));
        }));
    }

    pub fn open_manage_languages(self: &Rc<Self>) {
        let manage = Rc::new(ManageLanguagesState {
            list: Mutable::new(Vec::new()),
            error: Mutable::new(None),
        });
        self.dialog
            .set(Some(Dialog::ManageLanguages(manage.clone())));
        Self::refresh_manage_list(manage.list.clone());
    }

    fn refresh_manage_list(
        list: Mutable<Vec<shared::domain::tracing_alphabet::TracingAlphabetSummary>>,
    ) {
        spawn_local(async move {
            let (res, _) = endpoints::List::api_with_auth_status(
                TracingAlphabetListPath(),
                Some(TracingAlphabetListQuery {
                    include_hidden: true,
                }),
            )
            .await;
            if let Ok(res) = res {
                let mut alphabets = res.alphabets;
                alphabets.sort_by_key(|a| a.name.to_lowercase());
                list.set(alphabets);
            }
        });
    }

    pub fn set_alphabet_hidden(
        self: &Rc<Self>,
        manage: Rc<ManageLanguagesState>,
        id: TracingAlphabetId,
        hidden: bool,
    ) {
        let state = self.clone();
        spawn_local(async move {
            let (res, status) = if hidden {
                endpoints::Hide::api_with_auth_status(TracingAlphabetHidePath(id), None).await
            } else {
                endpoints::Unhide::api_with_auth_status(TracingAlphabetUnhidePath(id), None).await
            };
            manage.error.set(match res {
                Ok(_) => None,
                Err(_) if status == STATUS_CONFLICT => Some(STR_ERROR_LANGUAGE_EXISTS.to_string()),
                Err(_) => Some(STR_ERROR_HIDE.to_string()),
            });
            Self::refresh_manage_list(manage.list.clone());
            state.load_alphabets();
        });
    }
}
