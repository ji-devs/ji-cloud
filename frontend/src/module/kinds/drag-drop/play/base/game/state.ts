// The phase of a Drag & Drop game: the places to drop are highlighted first, or the items can be dragged at once.
//
// Owns: entry/module/drag-drop/play/src/base/game/state.rs.
// Consumers: ../base.tsx, hints, playing. Cases: hints/hints.test.tsx.
import type { PlayOutcome } from "../../../../../../lib/audio";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { createAudioSlot, type AudioSlot } from "../../../../../shell/play/audio-slot";
import type { Phase } from "../../../../../groups/design/play/kind/base/game/hints/state";
import type { Base } from "../state";

export interface Game {
  readonly base: Base;
  readonly phase: Mutable<Phase>;
  /** The one sound that plays: pressing another item stops it. */
  readonly interactiveAudio: AudioSlot;
  /** Settles when the audio of the item that was pressed last is over. */
  itemAudioEnded: Promise<PlayOutcome>;
}

/** Game::new. */
export function createGame(base: Base): Game {
  return {
    base,
    phase: createMutable<Phase>(base.settings.hint === "Highlight" ? "ShowHints" : "Playing"),
    interactiveAudio: createAudioSlot(),
    itemAudioEnded: Promise.resolve<PlayOutcome>("ended"),
  };
}
