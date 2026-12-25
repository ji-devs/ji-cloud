// The JIG player direction setting: its default, the URL override, the editor's switch and what arrow keys do.
//
// Owns: the logic of shared/rust TextDirection (domain/jig/player.rs:33-64) as the frontend uses it: the
// player's direction state (entry/asset/play/src/jig/state.rs:69-71,127-128 and actions.rs:340-342), its arrow-key
// navigation (actions.rs:134-150) and the editor's switch (elements core/inputs/composed/switch-direction.ts:63-66).
// The other two meanings of RTL are not settings: rich text and user-content fields carry
// dir="auto" (ui/direction.ts), and the stored WysiwygValue has no direction key (contract/wire/wysiwyg.ts).
// External contract: "ltr" / "rtl" are the wire spellings of TextDirection (JigPlayerSettings.direction, the
// player URL's `direction` query value, JigShareUrlRequest).
// Consumers: the asset player (state, keyboard, the landing's rtl mirroring), the asset editor's JIG settings and
// pre-publish switch, share-jig, classroom codes. Cases: direction.test.ts; the asset player and editor cases.
import type { Key, TextDirection } from "../contract/index";

/** TextDirection::default() (player.rs:48-52). */
export const DEFAULT_TEXT_DIRECTION: TextDirection = "ltr";

/** TextDirection::is_rtl (player.rs:61-63). */
export function isRtl(direction: TextDirection): boolean {
  return direction === "rtl";
}

/**
 * The player's direction before the JIG has loaded (jig/state.rs:127-128): the URL's `direction`, else the default.
 * The URL value is kept apart (url_direction) because it always takes precedence.
 */
export function initialPlayerDirection(urlDirection: TextDirection | undefined): TextDirection {
  return urlDirection ?? DEFAULT_TEXT_DIRECTION;
}

/**
 * The player's direction once the JIG has loaded (jig/actions.rs:340-342): the JIG's default_player_settings
 * direction, unless the URL set one. This is the value the landing mirrors its bottom bar by (jig/dom.rs:136).
 */
export function loadedPlayerDirection(urlDirection: TextDirection | undefined, jigDirection: TextDirection): TextDirection {
  return urlDirection ?? jigDirection;
}

/** What an arrow key does in the JIG player. */
export type ArrowNavigation = "back" | "forward";

// Legacy behavior: frontend/apps/crates/entry/asset/play/src/jig/actions.rs:134-150 (PB-Q-asset-play-03): the arrow
// keys follow the JIG's own default_player_settings.direction, not the URL override that drives the mirroring, so
// with ?direction=rtl on an ltr JIG the bar is mirrored but ArrowRight still goes forward.
/**
 * navigate_from_keyboard_event: before the JIG has loaded (`jigDirection` undefined) no key does anything
 * (actions.rs:135, `if let Some(jig) = self.jig.get_cloned()`); in an ltr JIG ArrowLeft goes back and ArrowRight
 * forward, in an rtl JIG the other way round; any other key does nothing. `jigDirection` must be the loaded JIG's
 * default_player_settings.direction, never the player's (URL-overridden) direction.
 */
export function arrowNavigation(jigDirection: TextDirection | undefined, key: Key): ArrowNavigation | undefined {
  if (jigDirection === undefined) return undefined;
  if (key === "ArrowLeft") return jigDirection === "ltr" ? "back" : "forward";
  if (key === "ArrowRight") return jigDirection === "ltr" ? "forward" : "back";
  return undefined;
}
