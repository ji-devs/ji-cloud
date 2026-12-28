// The picture that an activity happens on, with things on it that can be moved, and the button to choose it
// (frontend/apps/crates/entry/kids/src/kidzone/studio/scene.rs:80-138).
//
// Consumers: the poster, the places and the things to drag. Cases: places.test.tsx, drag.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Image } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import type { Mutable } from "../../../../lib/mutable";
import { moduleImageUrl } from "../../../../lib/path";
import { emitted, routedMemo } from "../../../../lib/routed";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import { Icon } from "../../kidzone/icon";
import styles from "../../kidzone/styles.module.css";
import { openPicker } from "../pictures/actions";
import type { Studio } from "../state";
import { hold, type Limits, type Point } from "./geometry";
import { placeOn } from "./movable";

const STR_CHOOSE = "Choose a picture";
const STR_CHANGE = "Change the picture";

export interface SceneProps {
  /** Everything here is read once. */
  studio: Studio;
  picture: Mutable<Image | null>;
  limits: Limits;
  /** Gets the place of a tap next to the things. */
  onTap?: ((at: Point) => void) | undefined;
  /** What is on the picture, made anew with it. */
  things: () => JSX.Element;
}

export function Scene(props: SceneProps): JSX.Element {
  const { studio, picture } = props;
  const choose = (): void => openPicker(studio, "", (image) => picture.set(image));
  // Boxed: choosing the same picture again makes the scene anew.
  const shown = routedMemo(() => ({ image: picture.signal() }));
  return (
    <div>
      <Show when={emitted(shown)} keyed>
        {({ image }) =>
          image === null ? (
            <button class={[styles["scene"], styles["empty"]]} data-slot="scene" type="button" ref={onCapture("click", choose)}>
              <Icon name="fa-regular fa-image" />
              {STR_CHOOSE}
            </button>
          ) : (
            <div>
              <div class={styles["scene"]} data-slot="scene">
                <ImgUi path="theme/jigzi/bg.jpg" draggable={false} />
                <img alt="" draggable="false" src={moduleImageUrl(image.lib, image.kind, "Resized", image.id)} />
                {props.onTap !== undefined && <Taps limits={props.limits} onTap={props.onTap} />}
                {props.things()}
              </div>
              <button class={styles["textButton"]} type="button" ref={onCapture("click", choose)}>
                <Icon name="fa-regular fa-image" />
                {STR_CHANGE}
              </button>
            </div>
          )
        }
      </Show>
    </div>
  );
}

function Taps(props: { limits: Limits; onTap: (at: Point) => void }): JSX.Element {
  const listen = (taps: HTMLDivElement): void => {
    onCapture("click", (event) => props.onTap(hold(props.limits, placeOn(taps, event))))(taps);
  };
  return <div class={styles["taps"]} data-slot="taps" ref={listen} />;
}
