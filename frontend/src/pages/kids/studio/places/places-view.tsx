// The places on a picture, or the questions about it
// (frontend/apps/crates/entry/kids/src/kidzone/studio/places.rs:315-373).
//
// Consumer: editor-view.tsx. Cases: places.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { Icon } from "../../kidzone/icon";
import styles from "../../kidzone/styles.module.css";
import { focusNew } from "../fields";
import { AREA_LIMITS } from "../scene/geometry";
import { Scene } from "../scene/scene";
import { isBusy, type Studio } from "../state";
import { StudioKeys } from "../studio-keys";
import { PlaceRow } from "./place-row";
import { PlaceSpot } from "./place-spot";
import { addPlace, MOST, tapPicture, type PlacesEditor } from "./state";

const STR_TIP_PLACES = "Tap the picture to add a place. Drag a circle to move it.";
const STR_TIP_QUESTIONS = "Write a question. Then tap the right answer in the picture.";
const STR_TIP_QUESTIONS_YOUNG = "Record a question. Then tap the right answer in the picture.";
const STR_ADD_PLACE = "Add a place";
const STR_ADD_QUESTION = "Add a question";

export interface PlacesViewProps {
  /** Both are read once. */
  editor: PlacesEditor;
  studio: Studio;
}

export function PlacesView(props: PlacesViewProps): JSX.Element {
  const { editor, studio } = props;
  const isBoard = editor.asks === "Nothing";
  const questionTip = studio.young ? STR_TIP_QUESTIONS_YOUNG : STR_TIP_QUESTIONS;
  const list = focusNew(editor.added);
  // Boxed: numbers change when one is removed, so every change makes all of them, and the
  // button that adds one, anew.
  const shown = routedMemo(() => ({ places: editor.places.signal() }));
  // Next to each other.
  // Legacy behavior: counted, so after one is removed a new place can lie on another
  // (frontend/apps/crates/entry/kids/src/kidzone/studio/places.rs:364, PB-Q-kids-studio-11).
  const add = (): void => addPlace(editor, studio, isBoard ? [0.14 + editor.places.get().length * 0.1, 0.25] : null);
  const spots = (): JSX.Element => (
    <div class={styles["editor"]}>
      <Show when={emitted(shown)} keyed>
        {({ places }) => places.map((place, index) => <PlaceSpot editor={editor} studio={studio} place={place} number={index + 1} />)}
      </Show>
    </div>
  );
  return (
    <div class={styles["editor"]}>
      <p class={styles["tip"]}>{isBoard ? STR_TIP_PLACES : questionTip}</p>
      <Scene studio={studio} picture={editor.picture} limits={AREA_LIMITS} onTap={(at) => tapPicture(editor, studio, at)} things={spots} />
      <ol class={[styles["rows"], styles["places"]]} ref={list}>
        <Show when={emitted(shown)} keyed>
          {({ places }) => places.map((place, index) => <PlaceRow editor={editor} studio={studio} place={place} number={index + 1} />)}
        </Show>
      </ol>
      <Show when={emitted(shown)} keyed>
        {({ places }) =>
          places.length < MOST[editor.asks] && (
            <button class={styles["textButton"]} type="button" disabled={isBusy(studio)} ref={onCapture("click", add)}>
              <Icon name="fa-solid fa-plus" />
              {isBoard ? STR_ADD_PLACE : STR_ADD_QUESTION}
            </button>
          )
        }
      </Show>
      {!studio.young && <StudioKeys />}
    </div>
  );
}
