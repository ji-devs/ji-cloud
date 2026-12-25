// The third step: the audio and the label of the selected area. Its open tab.
//
// Owns: entry/module/tapping-board/edit/src/base/sidebar/step_3/state.rs.
// Consumers: ./step-3.tsx. Cases: ../sidebar.test.tsx.
import { panic } from "../../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";
import { createAudioInput, type AudioInputState } from "../../../../../../systems/audio-input/state";
import { setTraceAudio } from "../../../../../../systems/traces/edit/actions";
import { getTraceText, traceAudioSignal } from "../../../../../../systems/traces/edit/state";
import { settings as debugSettings } from "../../../debug";
import type { Base } from "../../state";

export type Step3Tab =
  /** `text` is the text as it is typed; the trace gets it when the field is left. */
  | { readonly kind: "label"; readonly index: number; readonly text: Mutable<string | null> }
  | { readonly kind: "audio"; readonly input: AudioInputState };

/**
 * The open tab while an area is selected (selected_tab_signal).
 * Legacy behavior: step_3/state.rs:27-42 (PB-Q-tapping-board-18): made when a selection starts, not when it goes from one area to
 * another, so the tab stays then.
 */
export function createSelectedTab(): Mutable<MenuTabKind> {
  return createMutable<MenuTabKind>(debugSettings().interactionTab ?? "audio");
}

/** next_kind: the tab Continue opens; undefined on the last one. */
export function nextKind(kind: MenuTabKind): MenuTabKind | undefined {
  return kind === "audio" ? "label" : undefined;
}

/** Tab::new. */
export function createTab(base: Base, kind: MenuTabKind, index: number): Step3Tab {
  switch (kind) {
    case "label":
      return { kind, index, text: createMutable(getTraceText(base.traces, index)) };
    case "audio":
      return {
        kind,
        input: createAudioInput({
          extAudio: () => traceAudioSignal(base.traces, index),
          onAdd: (audio) => setTraceAudio(base.traces, index, audio),
          onDelete: () => setTraceAudio(base.traces, index, null),
        }),
      };
    default:
      return panic("not implemented: unsupported tab kind!");
  }
}
