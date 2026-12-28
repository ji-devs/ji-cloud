// Keyboard events as the editors and players read and forward them (frontend/apps/crates/utils/src/keyboard.rs).
//
// Owns: KeyEvent from a DOM event, the delete and move tests, whether a field has the key, the nudge of an arrow key. The wire shape of KeyEvent
// (sent to the JIG player) is the contract's. Consumers: the module shells (forwarded keys, undo), stickers, traces.
// Cases: keyboard.test.ts.
import type { Key, KeyEvent } from "../contract/index";
import { getPxNormalized, getResizeInfo, type Pair } from "./stage";

export type { Key, KeyEvent };

/** Shift with an arrow key (keyboard.rs:6). */
export const MOVE_MULTIPLIER = 10.0;
/** One arrow key press, in current pixels (keyboard.rs:7). */
export const MOVE_AMOUNT_PX = 1.0;

/** From<String> for Key (keyboard.rs:56-68). */
export function keyFromString(value: string): Key {
  switch (value) {
    case "ArrowLeft":
    case "ArrowUp":
    case "ArrowRight":
    case "ArrowDown":
    case "Delete":
    case "Backspace":
      return value;
    default:
      return { Other: value };
  }
}

/** From<KeyDown> and From<KeyUp> for KeyEvent (keyboard.rs:70-95). */
export function keyEventFromDom(event: Pick<KeyboardEvent, "shiftKey" | "altKey" | "ctrlKey" | "metaKey" | "key">, userAgent: string = navigator.userAgent): KeyEvent {
  return {
    // Legacy behavior: any user agent with "Mac OS X" counts, an iPad's included
    // (frontend/apps/crates/utils/src/keyboard.rs:83, PB-Q-shared-board-127).
    is_osx: userAgent.includes("Mac OS X"),
    shift: event.shiftKey,
    alt: event.altKey,
    // Command counts as Ctrl on every platform: dominator's ctrl_key() reads both (dominator 0.5.31 src/events.rs:191).
    ctrl_cmd: event.ctrlKey || event.metaKey,
    key: keyFromString(event.key),
  };
}

/** KeyEvent::is_delete_key: Delete, or on macOS Ctrl+Backspace. */
export function isDeleteKey(event: KeyEvent): boolean {
  return (event.is_osx && event.ctrl_cmd && event.key === "Backspace") || event.key === "Delete";
}

/** Whether the key goes to a field or an editable text, which then keeps it: it isn't meant for the board. */
export function isForField(event: Event): boolean {
  const [target] = event.composedPath();
  return target instanceof Element && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') !== null;
}

/** Key::is_move_key. */
export function isMoveKey(key: Key): boolean {
  return key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown";
}

/** Key::translation_from_key: the normalized offset of one press. */
export function translationFromKey(key: Key): Pair {
  const info = getResizeInfo();
  switch (key) {
    case "ArrowLeft":
      return getPxNormalized(info, -MOVE_AMOUNT_PX, 0);
    case "ArrowRight":
      return getPxNormalized(info, MOVE_AMOUNT_PX, 0);
    case "ArrowUp":
      return getPxNormalized(info, 0, -MOVE_AMOUNT_PX);
    case "ArrowDown":
      return getPxNormalized(info, 0, MOVE_AMOUNT_PX);
    default:
      return [0, 0];
  }
}
