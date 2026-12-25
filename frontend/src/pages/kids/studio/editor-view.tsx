// The view of each kind of activity (Editor::render, frontend/apps/crates/entry/kids/src/kidzone/studio/editor.rs:30).
//
// Consumer: make-step.tsx. Cases: the tests of each editor.
import type { JSX } from "@solidjs/web";
import { CardsView } from "./cards/cards-view";
import { DragView } from "./drag/drag-view";
import type { Editor } from "./editor";
import { PlacesView } from "./places/places-view";
import { PosterView } from "./poster/poster-view";
import { PuzzleView } from "./puzzle/puzzle-view";
import type { Studio } from "./state";
import { TracingView } from "./tracing/tracing-view";

/** Both are read once: another editor is another step. */
export function EditorView(props: { editor: Editor; studio: Studio }): JSX.Element {
  const { editor, studio } = props;
  switch (editor.type) {
    case "Cards":
      return <CardsView editor={editor} studio={studio} />;
    case "Places":
      return <PlacesView editor={editor} studio={studio} />;
    case "Poster":
      return <PosterView editor={editor} studio={studio} />;
    case "Puzzle":
      return <PuzzleView editor={editor} studio={studio} />;
    case "Drag":
      return <DragView editor={editor} studio={studio} />;
    case "Tracing":
      return <TracingView editor={editor} studio={studio} />;
  }
}
