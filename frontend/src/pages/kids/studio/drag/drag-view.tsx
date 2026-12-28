// Putting things in their right place on a picture
// (frontend/apps/crates/entry/kids/src/kidzone/studio/drag.rs:170-229).
//
// Consumer: editor-view.tsx. Cases: drag.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { Icon } from "../../kidzone/icon";
import styles from "../../kidzone/styles.module.css";
import { openPicker } from "../pictures/actions";
import { Scene } from "../scene/scene";
import type { Studio } from "../state";
import { DragThing } from "./drag-thing";
import { addThing, LIMITS, MOST_THINGS, removeThing, type DragEditor } from "./state";

const STR_TIP = "Add things. Then drag each one to its right place.";
const STR_WAITING = "Things wait here at the start";
const STR_ADD = "Add a thing";
const STR_REMOVE = "Remove the one I chose";

export interface DragViewProps {
  /** Both are read once. */
  editor: DragEditor;
  studio: Studio;
}

export function DragView(props: DragViewProps): JSX.Element {
  const { editor, studio } = props;
  // Boxed: numbers change when one is removed, so every change makes all of them anew.
  const shown = routedMemo(() => ({ things: editor.things.signal() }));
  const things = (): JSX.Element => (
    <>
      <p class={styles["waiting"]}>{STR_WAITING}</p>
      <div class={styles["editor"]}>
        <Show when={emitted(shown)} keyed>
          {({ things: list }) => list.map((thing, index) => <DragThing editor={editor} studio={studio} thing={thing} number={index + 1} />)}
        </Show>
      </div>
    </>
  );
  return (
    <div class={styles["editor"]}>
      <p class={styles["tip"]}>{STR_TIP}</p>
      <Scene studio={studio} picture={editor.picture} limits={LIMITS} things={things} />
      <DragActions editor={editor} studio={studio} />
    </div>
  );
}

function DragActions(props: DragViewProps): JSX.Element {
  const { editor, studio } = props;
  // Boxed: the buttons are made anew for every change, also when the chosen thing is chosen again.
  const shown = routedMemo(() => {
    const hasPicture = editor.picture.signal() !== null;
    const count = editor.things.signal().length;
    const chosen = editor.chosen.signal();
    // Things go on the picture, so that comes first
    return hasPicture ? { count, chosen } : undefined;
  });
  const add = (): void => openPicker(studio, "", (image) => addThing(editor, studio, image));
  return (
    <Show when={emitted(shown)} keyed>
      {({ count, chosen }) => (
        <div class={styles["actions"]}>
          {count < MOST_THINGS && (
            <button class={[styles["button"], styles["quiet"]]} type="button" ref={onCapture("click", add)}>
              <Icon name="fa-solid fa-plus" />
              {STR_ADD}
            </button>
          )}
          {chosen !== null && (
            <button class={styles["textButton"]} type="button" ref={onCapture("click", () => removeThing(editor, studio, chosen))}>
              <Icon name="fa-regular fa-trash-can" />
              {STR_REMOVE}
            </button>
          )}
        </div>
      )}
    </Show>
  );
}
