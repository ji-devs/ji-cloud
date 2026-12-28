// The constants of the Drag & Drop module (editor and player), under their Rust names.
//
// Owns: entry/module/drag-drop/edit/src/config.rs, entry/module/drag-drop/play/src/config.rs and the drag threshold of
// entry/module/drag-drop/play/src/base/game/playing/actions.rs.
// Consumers: module/kinds/drag-drop/edit and module/kinds/drag-drop/play.

/**
 * The time limit offered when a module has none, in seconds (edit/src/config.rs:1), as the editor shows it and the player
 * counts it.
 */
export const DEFAULT_TIME_LIMIT = 20;

/** How long the places to drop are highlighted once the game runs, in milliseconds; a press ends it sooner. */
export const HINT_TIME = 1500;

/** How long an item takes to its place, or back, in milliseconds. */
export const GLIDE_TIME = 250;

/** From the last sound to the next activity, when there is no feedback, in milliseconds. */
export const END_DELAY = 1000;

/** How far from its start a pointer moves before the item follows, in pixels (playing/actions.rs:18). */
export const DRAG_MOVE_THRESHOLD_PX = 20;
