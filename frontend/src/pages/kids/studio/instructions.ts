// Where each activity keeps its instructions (instructions_mut, shared/rust/src/domain/student.rs:356-375).
//
// Consumers: open-studio.ts, actions.ts. Cases: studio.test.tsx.
import { bodyToBodyByKind, type Body, type ModuleAssist } from "../../../contract/index";

/** The body's own instructions, to read or to write into; undefined for an activity that students do not make. */
export function instructionsOf(body: Body): ModuleAssist | undefined {
  const value = bodyToBodyByKind(body);
  switch (value.kind) {
    case "Flashcards":
    case "Matching":
    case "Memory":
    case "CardQuiz":
    case "Poster":
    case "TappingBoard":
    case "FindAnswer":
    case "WordPuzzles":
    case "Tracing":
      return value.data.content?.base.instructions;
    case "DragDrop":
      return value.data.content?.instructions;
    default:
      return undefined;
  }
}
