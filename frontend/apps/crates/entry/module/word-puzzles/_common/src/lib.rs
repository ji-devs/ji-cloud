//! Shared logic for the Word Puzzles module's editor and player: the word search and crossword
//! generators, word search selection, crossword checking, scoring, alphabets and the player's
//! strings. Pure Rust with no browser dependencies, so it is unit-tested natively
//! (`cargo test -p word-puzzles-common`).

pub mod alphabet;
pub mod bank_play;
pub mod colors;
pub mod crossword;
pub mod debug;
pub mod rng;
pub mod scoring;
pub mod selection;
pub mod strings;
pub mod word_search;

#[cfg(feature = "web")]
pub mod events;

#[cfg(test)]
mod tests;
