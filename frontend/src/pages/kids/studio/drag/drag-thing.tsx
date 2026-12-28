// A thing to drag, at its right place on the picture
// (frontend/apps/crates/entry/kids/src/kidzone/studio/drag.rs:116-153).
//
// Consumer: drag-view.tsx. Cases: drag.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../lib/listen";
import { moduleImageUrl } from "../../../../lib/path";
import styles from "../../kidzone/styles.module.css";
import { movable, positionStyle } from "../scene/movable";
import type { Studio } from "../state";
import { fitThing, LIMITS, type DragEditor, type Thing } from "./state";

export interface DragThingProps {
  /** Everything here is read once. */
  editor: DragEditor;
  studio: Studio;
  thing: Thing;
  number: number;
}

export function DragThing(props: DragThingProps): JSX.Element {
  const { editor, studio, thing, number } = props;
  const { image } = thing;
  const choose = (): void => editor.chosen.set(thing);
  const fit = (picture: HTMLImageElement): void => onCapture("load", () => fitThing(thing, studio, picture.naturalWidth, picture.naturalHeight))(picture);
  return (
    <button
      class={[styles["thing"], styles["movable"]]}
      data-slot="thing"
      type="button"
      aria-label={`Thing ${number}. Move it with the arrow keys.`}
      aria-pressed={editor.chosen.signal() === thing ? "true" : "false"}
      style={positionStyle(thing.at)}
      ref={[movable(studio, thing.at, LIMITS), onCapture("focus", choose), onCapture("pointerdown", choose)]}
    >
      {/* The file that the player uses, because its size matters */}
      <img alt="" draggable="false" src={moduleImageUrl(image.lib, image.kind, "Resized", image.id)} ref={fit} />
    </button>
  );
}
