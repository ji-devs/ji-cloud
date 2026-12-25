// The Audio tab: records, uploads or deletes the audio of the selected card or cards.
//
// Owns: the audio part of components/src/module/_groups/cards/edit/sidebar/step_1/dom.rs.
// Consumers: ./step-1.tsx.
// Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Audio } from "../../../../../../contract/index";
import { unwrapJi } from "../../../../../../lib/crash";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { AudioInput } from "../../../../../systems/audio-input/audio-input";
import { createAudioInput } from "../../../../../systems/audio-input/state";
import { SidebarEmpty } from "../../../../../shell/edit/components/sidebar-empty";
import { replacePair } from "../../actions";
import type { CardsBase, CardsRawData, Pair, SelectedSide, Selection } from "../../state";

const STR_EMPTY_AUDIO_SELECTION = "Select a card or a pair of cards to add audio";

export interface AudioTabProps<RawData extends CardsRawData, Extra> {
  /** Read once. */
  base: CardsBase<RawData, Extra>;
}

export function AudioTab<RawData extends CardsRawData, Extra>(props: AudioTabProps<RawData, Extra>): JSX.Element {
  const { base } = props;
  // Legacy behavior: step_1/dom.rs:111 (PB-Q-memory-05): the selection stays when a pair is deleted, so deleting the last
  // pair while it is selected is a crash on this tab.
  const audioOf = ({ index, side }: Selection, pairs: readonly Pair[]): Audio | null => selectedAudio(unwrapJi(pairs[index]), side);
  // A new object for every change of the pairs or the selection: each makes a new audio input, which stops one that
  // plays, records or uploads (step_1/dom.rs:145-219).
  const selected = routedMemo((): { readonly selection: Selection; readonly audio: Audio | null } | null => {
    const selection = base.selectedPair.signal();
    const pairs = base.pairs.signal();
    return selection === null ? null : { selection, audio: audioOf(selection, pairs) };
  });
  return (
    <Show
      when={emitted(selected)}
      keyed
      fallback={
        <SidebarEmpty
          label={STR_EMPTY_AUDIO_SELECTION}
          imagePath="module/_groups/cards/edit/sidebar/edit-words.svg"
          imageOffset={32}
        />
      }
    >
      {({ selection: { index, side } }) => {
        // The open input reads the pair for itself, so that crash happens twice: here and in `selected`
        // (step_1/dom.rs:149-151).
        const audio = routedMemo(() => {
          const selection = base.selectedPair.signal();
          const pairs = base.pairs.signal();
          return selection === null ? null : audioOf(selection, pairs);
        });
        const setAudio = (next: Audio | null): void => replacePair(base, index, (pair) => withAudio(pair, side, next));
        return (
          <AudioInput
            state={createAudioInput({ extAudio: () => emitted(audio), onAdd: (added) => setAudio(added), onDelete: () => setAudio(null) })}
          />
        );
      }}
    </Show>
  );
}

/** With both cards selected: their audio when it is the same one, else none. */
function selectedAudio([left, right]: Pair, side: SelectedSide): Audio | null {
  if (side !== "both") return side.one === "left" ? left.audio : right.audio;
  const isSame = left.audio !== null && right.audio !== null && left.audio.id === right.audio.id && left.audio.lib === right.audio.lib;
  return isSame ? left.audio : null;
}

function withAudio([left, right]: Pair, side: SelectedSide, audio: Audio | null): Pair {
  return [
    side === "both" || side.one === "left" ? { ...left, audio } : left,
    side === "both" || side.one === "right" ? { ...right, audio } : right,
  ];
}
