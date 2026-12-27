// Build the sound: the sounds the students build, in this order. The teacher turns the wheel on the canvas and adds the
// sound it shows. Without a list the wheel picks.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { WheelSound } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { MAX_ITEMS } from "../../../../../../lib/module-body/alef-bet-wheel";
import { englishOf, hebrewOf } from "../../../../../groups/wheel/alef-bet/letters";
import { currentSound } from "../../../../../groups/wheel/alef-bet/wheel-state";
import { setSounds, type Base } from "../state";
import styles from "./lists.module.css";

const STR_TITLE = "Sounds to build";
const STR_RANDOM = "The wheel picks random sounds. To choose them yourself, turn the wheel to a sound and add it.";
const STR_ORDER = "Students build these, in this order.";
const STR_ADD = "Add";
const STR_CLEAR = "Use random sounds";

const nameOf = (sound: WheelSound): string => `${hebrewOf(sound)} ${englishOf(sound)}`;

export function SoundList(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const { sounds, canvas } = base;
  const onWheel = (): WheelSound | undefined => {
    const wheel = canvas.signal();
    return wheel === undefined ? undefined : currentSound(wheel);
  };
  const add = (): void => {
    const sound = untrack(onWheel);
    if (sound !== undefined) setSounds(base, [...sounds.get(), sound]);
  };
  return (
    <section class={styles["section"]} aria-label={STR_TITLE}>
      <h3 class={styles["title"]}>{STR_TITLE}</h3>
      <p class={styles["text"]}>{sounds.signal().length === 0 ? STR_RANDOM : STR_ORDER}</p>
      <Show when={sounds.signal().length > 0}>
        <ol class={styles["sounds"]}>
          <For each={sounds.signal()}>
            {(sound, place) => (
              <li class={styles["sound"]}>
                <span class={styles["hebrew"]} lang="he">
                  {hebrewOf(sound)}
                </span>
                {englishOf(sound)}
                <button type="button" class={styles["remove"]} aria-label={`Remove ${nameOf(sound)}`} onClick={() => setSounds(base, sounds.get().filter((_sound, at) => at !== place()))}>
                  ×
                </button>
              </li>
            )}
          </For>
        </ol>
      </Show>
      <div class={styles["actions"]}>
        <ButtonRect kind="outline" color="blue" disabled={sounds.signal().length >= MAX_ITEMS} host={{ ref: onCapture("click", add) }}>
          {`${STR_ADD} ${onWheel() === undefined ? "" : nameOf(onWheel() ?? { letter: "Alef", vowel: null })}`}
        </ButtonRect>
        <Show when={sounds.signal().length > 0}>
          <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => setSounds(base, [])) }}>
            {STR_CLEAR}
          </ButtonRect>
        </Show>
      </div>
    </section>
  );
}
