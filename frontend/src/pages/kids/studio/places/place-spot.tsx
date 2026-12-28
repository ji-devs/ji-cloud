// The numbered circle of a place on the picture
// (frontend/apps/crates/entry/kids/src/kidzone/studio/places.rs:189-209).
//
// Consumer: places-view.tsx. Cases: places.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../lib/listen";
import styles from "../../kidzone/styles.module.css";
import { AREA_LIMITS } from "../scene/geometry";
import { movable, positionStyle } from "../scene/movable";
import type { Studio } from "../state";
import { STR_NAME, type Place, type PlacesEditor } from "./state";

export interface PlaceSpotProps {
  /** Everything here is read once. */
  editor: PlacesEditor;
  studio: Studio;
  place: Place;
  number: number;
}

export function PlaceSpot(props: PlaceSpotProps): JSX.Element {
  const { editor, studio, place, number } = props;
  const choose = (): void => editor.chosen.set(place);
  return (
    <button
      class={[styles["spot"], styles["movable"]]}
      data-slot="spot"
      type="button"
      aria-label={`${STR_NAME[editor.asks]} ${number}. Move it with the arrow keys.`}
      aria-pressed={editor.chosen.signal() === place ? "true" : "false"}
      style={{ ...positionStyle(place.at), display: place.isPlaced.signal() ? undefined : "none" }}
      ref={[movable(studio, place.at, AREA_LIMITS), onCapture("focus", choose), onCapture("pointerdown", choose)]}
    >
      {number}
    </button>
  );
}
