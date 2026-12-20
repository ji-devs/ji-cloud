//! The stroke tool: draw, edit, reorder and delete the strokes of the current item, or of
//! the alphabet glyph being drawn.

use super::state::*;
use shared::{
    domain::module::body::tracing::{
        Guide, Step, Stroke, DEFAULT_LANE_WIDTH, MAX_LANE_WIDTH, MAX_STROKES_PER_ITEM,
        MIN_LANE_WIDTH,
    },
    media::PngImageFile,
};
use std::rc::Rc;
use tracing_common::{
    board::BoardInk,
    geometry::{
        delete_stroke_point, drawn_points_to_stroke, move_stroke_point, stroke_points, Point,
    },
};
use utils::path::module_image_url;

use crate::strings::*;

/// What the stroke tool works on.
#[derive(Clone)]
pub enum ToolTarget {
    /// the activity's current item
    Item,
    /// a glyph of the alphabet being drawn
    Glyph(Rc<AlphabetEditor>),
}

impl Base {
    pub fn tool_target(&self) -> Option<ToolTarget> {
        if let Some(editor) = self.alphabet_editor.get_cloned() {
            return Some(ToolTarget::Glyph(editor));
        }
        if self.step.get() == Step::Two
            && !self.items.lock_ref().is_empty()
            && (self.tab.get() == ContentTab::Upload || self.editing_strokes.get())
        {
            return Some(ToolTarget::Item);
        }
        None
    }

    pub fn target_strokes(&self) -> Vec<Stroke> {
        match self.tool_target() {
            Some(ToolTarget::Glyph(editor)) => editor
                .alphabet
                .lock_ref()
                .glyphs
                .get(editor.index.get())
                .map(|g| g.strokes.clone())
                .unwrap_or_default(),
            _ => self
                .current_item()
                .map(|item| item.strokes)
                .unwrap_or_default(),
        }
    }

    pub fn target_lane_width(&self) -> f32 {
        match self.tool_target() {
            Some(ToolTarget::Glyph(editor)) => editor
                .alphabet
                .lock_ref()
                .glyphs
                .get(editor.index.get())
                .map(|g| g.lane_width)
                .unwrap_or(DEFAULT_LANE_WIDTH),
            _ => self
                .current_item()
                .map(|item| item.lane_width)
                .unwrap_or(DEFAULT_LANE_WIDTH),
        }
    }

    /// Change the target's strokes and lane width. `commit` saves (history or API); without it
    /// only the board is updated (while a point is being dragged).
    fn set_target(&self, strokes: Vec<Stroke>, lane_width: f32, commit: bool) {
        match self.tool_target() {
            Some(ToolTarget::Glyph(editor)) => {
                let index = editor.index.get();
                {
                    let mut alphabet = editor.alphabet.lock_mut();
                    if let Some(glyph) = alphabet.glyphs.get_mut(index) {
                        glyph.strokes = strokes;
                        glyph.lane_width = lane_width;
                    }
                }
                self.refresh_board();
                if commit {
                    self.save_glyph(editor, index);
                }
            }
            Some(ToolTarget::Item) => {
                let index = self.current.get();
                let mut items = self.items.get_cloned();
                if let Some(item) = items.get_mut(index) {
                    item.strokes = strokes;
                    item.lane_width = lane_width;
                }
                self.items.set(items);
                if commit {
                    self.save();
                } else {
                    self.refresh_board();
                }
            }
            None => {}
        }
    }

    pub fn tool_down(&self, p: Point) {
        if self.stroke_tool.mode.get() != ToolMode::Draw
            || self.target_strokes().len() >= MAX_STROKES_PER_ITEM
        {
            return;
        }
        *self.stroke_tool.drawing.borrow_mut() = vec![p];
        self.update_preview();
    }

    pub fn tool_move(&self, p: Point) {
        let mut drawing = self.stroke_tool.drawing.borrow_mut();
        if drawing.is_empty() {
            return;
        }
        drawing.push(p);
        drop(drawing);
        self.update_preview();
    }

    pub fn tool_up(&self) {
        let points = std::mem::take(&mut *self.stroke_tool.drawing.borrow_mut());
        self.stroke_tool.preview.set(Vec::new());
        if let Some(stroke) = drawn_points_to_stroke(&points) {
            let mut strokes = self.target_strokes();
            if strokes.len() < MAX_STROKES_PER_ITEM {
                strokes.push(stroke);
                let index = strokes.len() - 1;
                self.set_target(strokes, self.target_lane_width(), true);
                self.stroke_tool.selected.set(Some(index));
            }
        }
    }

    fn update_preview(&self) {
        let drawing = self.stroke_tool.drawing.borrow();
        let mut points = Vec::with_capacity(drawing.len() * 3);
        for p in drawing.iter() {
            points.extend([p.x, p.y, 0.0]);
        }
        self.stroke_tool
            .preview
            .set(vec![BoardInk { color: 0, points }]);
    }

    pub fn move_point(&self, stroke: usize, index: usize, to: Point, commit: bool) {
        let mut strokes = self.target_strokes();
        if let Some(moved) = strokes
            .get(stroke)
            .and_then(|s| move_stroke_point(s, index, to))
        {
            strokes[stroke] = moved;
            self.set_target(strokes, self.target_lane_width(), commit);
        }
    }

    /// Save after a point drag (the moves only updated the board)
    pub fn commit_strokes(&self) {
        self.set_target(self.target_strokes(), self.target_lane_width(), true);
    }

    pub fn delete_point(&self, stroke: usize, index: usize) {
        let mut strokes = self.target_strokes();
        if stroke >= strokes.len() {
            return;
        }
        match delete_stroke_point(&strokes[stroke], index) {
            Some(shorter) => strokes[stroke] = shorter,
            // a stroke with fewer than 2 points is removed
            None => {
                strokes.remove(stroke);
            }
        }
        self.set_target(strokes, self.target_lane_width(), true);
    }

    pub fn select_stroke(&self, index: usize) {
        self.stroke_tool.selected.set(Some(index));
        self.refresh_board();
    }

    pub fn delete_stroke(&self, index: usize) {
        let mut strokes = self.target_strokes();
        if index < strokes.len() {
            strokes.remove(index);
            self.stroke_tool.selected.set(None);
            self.set_target(strokes, self.target_lane_width(), true);
        }
    }

    pub fn move_stroke(&self, from: usize, to: usize) {
        let mut strokes = self.target_strokes();
        if from < strokes.len() && to < strokes.len() {
            let stroke = strokes.remove(from);
            strokes.insert(to, stroke);
            self.stroke_tool.selected.set(Some(to));
            self.set_target(strokes, self.target_lane_width(), true);
        }
    }

    pub fn clear_strokes(&self) {
        self.stroke_tool.selected.set(None);
        self.set_target(Vec::new(), self.target_lane_width(), true);
    }

    pub fn set_lane_width(&self, lane_width: f32) {
        let lane_width = lane_width.clamp(MIN_LANE_WIDTH, MAX_LANE_WIDTH);
        self.set_target(self.target_strokes(), lane_width, true);
    }

    pub fn set_tool_mode(&self, mode: ToolMode) {
        self.stroke_tool.mode.set_neq(mode);
        self.refresh_board();
    }

    pub fn set_editing_strokes(&self, editing: bool) {
        self.editing_strokes.set_neq(editing);
        self.stroke_tool.selected.set(None);
        self.refresh_board();
    }

    /// Recompute what the canvas board shows.
    pub fn refresh_board(&self) {
        let tool = self.tool_target();
        let (strokes, lane_width, guide, label) = match &tool {
            Some(ToolTarget::Glyph(editor)) => {
                let alphabet = editor.alphabet.lock_ref();
                match alphabet.glyphs.get(editor.index.get()) {
                    Some(g) => (
                        g.strokes.clone(),
                        g.lane_width,
                        Some(g.guide.clone()),
                        g.label.clone(),
                    ),
                    None => (Vec::new(), DEFAULT_LANE_WIDTH, None, String::new()),
                }
            }
            _ => match self.current_item() {
                Some(item) => (item.strokes, item.lane_width, item.guide, item.label),
                None => (Vec::new(), DEFAULT_LANE_WIDTH, None, String::new()),
            },
        };
        let (guide_image, guide_outline) = match guide {
            Some(Guide::Image(image)) => (
                Some(module_image_url(
                    image.lib,
                    image.kind,
                    PngImageFile::Resized,
                    image.id,
                )),
                None,
            ),
            Some(Guide::Outline(d)) => (None, Some(d)),
            None => (None, None),
        };
        let edit_points = tool.is_some() && self.stroke_tool.mode.get() == ToolMode::Edit;
        let handles = if edit_points {
            strokes
                .iter()
                .map(|s| stroke_points(s).iter().flat_map(|p| [p.x, p.y]).collect())
                .collect()
        } else {
            Vec::new()
        };
        let empty = strokes.is_empty() && guide_image.is_none() && guide_outline.is_none();
        self.board.set_neq(BoardProps {
            strokes: strokes.into_iter().map(|s| s.path).collect(),
            lane_width,
            guide_image,
            guide_outline,
            label: format!("{STR_BOARD_LABEL}, {label}"),
            handles,
            tool_open: tool.is_some(),
            edit_points,
            highlight: self
                .stroke_tool
                .selected
                .get()
                .map(|s| s as i32)
                .unwrap_or(-1),
            empty,
        });
    }
}
