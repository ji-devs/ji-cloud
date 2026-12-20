//! Custom events sent by the word puzzles elements (`frontend/elements/src/module/word-puzzles`).

use dominator_helpers::make_custom_event_serde;
use serde::Deserialize;
use wasm_bindgen::JsValue;

/// A word search cell, in logical order (the element un-mirrors Hebrew grids)
#[derive(Deserialize, Debug, Clone, Copy)]
pub struct CellData {
    /// row
    pub row: i32,
    /// column
    pub col: i32,
}

make_custom_event_serde!("wp-cell-down", CellDown, CellData);
make_custom_event_serde!("wp-cell-move", CellMove, CellData);
make_custom_event_serde!("wp-cell-up", CellUp, CellData);

/// A crossword square
#[derive(Deserialize, Debug, Clone, Copy)]
pub struct SquareData {
    /// index into the board's cells (row-major, logical order)
    pub index: usize,
}

make_custom_event_serde!("wp-square-tap", SquareTap, SquareData);

/// A key typed on the on-screen keyboard, a letter tile or the physical keyboard
#[derive(Deserialize, Debug, Clone)]
pub struct KeyData {
    /// a letter, "Backspace", or an arrow key name
    pub key: String,
}

make_custom_event_serde!("wp-key", WordKey, KeyData);

/// What a control did
#[derive(Deserialize, Debug, Clone, Default)]
pub struct ActionData {
    /// which control
    pub kind: String,
    /// string value
    #[serde(default)]
    pub value: Option<String>,
    /// index (a row of the word list, a clue)
    #[serde(default)]
    pub index: Option<usize>,
    /// number value
    #[serde(default)]
    pub number: Option<f64>,
    /// boolean value
    #[serde(default)]
    pub flag: Option<bool>,
}

make_custom_event_serde!("wp-action", WordAction, ActionData);
