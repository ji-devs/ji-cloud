// An area of the stage that can be clicked or hinted at, with a text that hangs on it.
//
// Owns: entry/module/legacy/play/src/base/activities/_common/hotspot/state.rs.
// Consumers: activities/{ask-questions,soundboard}. Cases: hotspot.test.tsx.
import type { Hotspot as RawHotspot } from "../../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import { createAnimation, type Animation } from "../../../animation";

const FADE_DURATION_MS = 1000;

export interface Tooltip {
  readonly text: string;
}

export interface Hotspot {
  readonly raw: RawHotspot;
  /** A new object shows the tooltip anew, also with the same text. */
  readonly tooltip: Mutable<Tooltip | undefined>;
  /** 0 shows the area, 1 hides it. */
  readonly fade: Animation;
}

export function createHotspot(raw: RawHotspot): Hotspot {
  return { raw, tooltip: createMutable<Tooltip | undefined>(undefined), fade: createAnimation(FADE_DURATION_MS) };
}
