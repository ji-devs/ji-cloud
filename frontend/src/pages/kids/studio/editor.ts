// What every kind of activity needs in the studio (frontend/apps/crates/entry/kids/src/kidzone/studio/editor.rs).
//
// Owns: Editor, newEditor and openEditor. Consumers: open-studio.ts, actions.ts, editor-view.tsx.
// Cases: the tests of each editor.
import { bodyToBodyByKind, type Body, type ClassAgeRange, type ModuleKind } from "../../../contract/index";
import { isCardActivity, newCards, openCards, type CardsEditor } from "./cards/state";
import { newDrag, openDrag, type DragEditor } from "./drag/state";
import { newPlaces, openBoard, openQuestions, type PlacesEditor } from "./places/state";
import { newPoster, openPoster, type PosterEditor } from "./poster/state";
import { newPuzzle, openPuzzle, type PuzzleEditor } from "./puzzle/state";
import { newTracing, openTracing, type TracingEditor } from "./tracing/state";

/** Makes one kind of activity. */
export type Editor = CardsEditor | DragEditor | PlacesEditor | PosterEditor | PuzzleEditor | TracingEditor;

/** To make a new activity; null for a kind that students do not make. */
export function newEditor(kind: ModuleKind, age: ClassAgeRange): Editor | null {
  if (isCardActivity(kind)) return newCards();
  switch (kind) {
    case "Poster":
      return newPoster();
    case "TappingBoard":
      return newPlaces("Nothing");
    case "FindAnswer":
      return newPlaces("Questions");
    case "DragDrop":
      return newDrag();
    case "WordPuzzles":
      return newPuzzle(age);
    case "Tracing":
      return newTracing();
    default:
      return null;
  }
}

/** To go on with a saved one. */
export function openEditor(body: Body, age: ClassAgeRange): Editor | null {
  const value = bodyToBodyByKind(body);
  return openSaved(value) ?? newEditor(value.kind, age);
}

function openSaved(value: ReturnType<typeof bodyToBodyByKind>): Editor | undefined {
  switch (value.kind) {
    case "Poster":
      return openPoster(value.data);
    case "TappingBoard":
      return openBoard(value.data);
    case "FindAnswer":
      return openQuestions(value.data);
    case "DragDrop":
      return openDrag(value.data);
    case "WordPuzzles":
      return openPuzzle(value.data);
    case "Tracing":
      return openTracing(value.data);
    default:
      return openCards(value);
  }
}
