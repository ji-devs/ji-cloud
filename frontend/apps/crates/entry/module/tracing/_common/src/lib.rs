//! Shared logic for the Tracing module's editor and player: geometry, scoring and the
//! built-in glyph data. Pure Rust with no browser dependencies, so it is unit-tested natively
//! (`cargo test -p tracing-common`).

pub mod board;
pub mod config;
pub mod debug;
pub mod geometry;
pub mod glyphs;
pub mod scoring;

#[cfg(feature = "web")]
pub mod events;
