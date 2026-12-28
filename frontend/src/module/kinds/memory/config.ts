// The constants of the Memory module (editor and player), under their Rust names.
//
// Owns: entry/module/memory/edit/src/config.rs and entry/module/memory/play/src/config.rs. The player's
// get_debug_pairs belongs to its debug fixture (module/kinds/memory/play/debug.ts).
// Consumers: module/kinds/memory/edit and module/kinds/memory/play.

/** The time limit offered when a module has none, in minutes (edit/src/config.rs:1). */
export const DEFAULT_TIME_LIMIT = 20;

// The flight of a found pair to the sidebar (play/src/config.rs:12-18): the duration in milliseconds, the rest in
// rem and degrees.
export const TRANISITION_DURATION = 3000;
