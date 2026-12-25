// Soundboard: areas that each play a sound and show a text; the next slide comes when all were heard.
//
// Owns: entry/module/legacy/play/src/base/activities/soundboard/state.rs.
// highlight_color and one_at_a_time are read and count for nothing: no migrated game has a colour.
// Consumers: soundboard.tsx, actions.ts. Cases: soundboard.test.tsx.
import type { Soundboard as RawSoundboard, SoundboardItem as RawSoundboardItem } from "../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { Base } from "../../state";
import { createHotspot, type Hotspot } from "../common/hotspot/state";
import { start } from "./actions";

/** "Intro": the slide's own sound plays. "Hints": the outlines of all areas show. */
export type Phase = "Intro" | "Hints" | "Playing";

export interface Soundboard {
  readonly base: Base;
  readonly raw: RawSoundboard;
  readonly items: readonly SoundboardItem[];
  readonly phase: Mutable<Phase>;
  /** The intro was cut by a click: the hints come after the area's sound. */
  isHintDue: boolean;
  /** The text of an area without a sound is being read. */
  readTimer: ReturnType<typeof setTimeout> | undefined;
}

export interface SoundboardItem {
  readonly raw: RawSoundboardItem;
  readonly hotspot: Hotspot;
  readonly isRevealed: Mutable<boolean>;
}

export function createSoundboard(base: Base, raw: RawSoundboard): Soundboard {
  const state: Soundboard = {
    base,
    raw,
    items: raw.items.map((item) => ({ raw: item, hotspot: createHotspot(item.hotspot), isRevealed: createMutable(false) })),
    phase: createMutable<Phase>("Intro"),
    isHintDue: false,
    readTimer: undefined,
  };
  base.startListeners.push(() => start(state));
  return state;
}
