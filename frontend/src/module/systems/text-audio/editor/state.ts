// The instructions or feedback of an activity while they are edited: a text and an audio
// (components/src/instructions/editor/{state,callbacks}.rs).
//
// Owns: createTextAudioEditor. Consumers: the Instructions and Feedback tabs of the module editors; the view is
// editor.tsx. Cases: editor.test.tsx.
import type { ModuleAssist } from "../../../../contract/index";
import type { Mutable } from "../../../../lib/mutable";

export const STR_LABEL_INSTRUCTIONS = "Written instructions";
export const STR_PLACEHOLDER_INSTRUCTIONS = "Type instructions";
export const STR_LABEL_FEEDBACK = "Written feedback";
export const STR_PLACEHOLDER_FEEDBACK = "Type feedback";

export interface InstructionsText {
  readonly label: string;
  readonly placeholder: string;
  /** The most characters, in grapheme clusters. Default: 250. */
  readonly max?: number;
}

export type InstructionsType = "Instructions" | "Feedback" | InstructionsText;

export interface TextAudioEditorCallbacks {
  /** Saves; `alsoHistory` says whether the change is also an undo step. */
  readonly save: (instructions: ModuleAssist, alsoHistory: boolean) => void;
}

export interface TextAudioEditorState {
  readonly instructions: Pick<Mutable<ModuleAssist>, "get" | "set" | "signal">;
  readonly callbacks: TextAudioEditorCallbacks;
  readonly text: InstructionsText;
}

function instructionsText(type: InstructionsType): InstructionsText {
  if (type === "Instructions") return { label: STR_LABEL_INSTRUCTIONS, placeholder: STR_PLACEHOLDER_INSTRUCTIONS };
  if (type === "Feedback") return { label: STR_LABEL_FEEDBACK, placeholder: STR_PLACEHOLDER_FEEDBACK };
  return type;
}

export function createTextAudioEditor(instructions: TextAudioEditorState["instructions"], callbacks: TextAudioEditorCallbacks, type: InstructionsType): TextAudioEditorState {
  return { instructions, callbacks, text: instructionsText(type) };
}
