// The screen of Spin & explore verbs, in the player and on the editor's canvas.
//
// Consumers: ../game/game.tsx. Cases: explore.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { Binyan } from "../../../../contract/index";
import { SHORESH_WHEEL_MODES } from "../../../../lib/module-body/shoresh-wheel";
import { Stage } from "../../../groups/wheel/stage/stage";
import { STR_KIND } from "../common/kind";
import { Legend, VerbText } from "../common/verb-text";
import { BINYANIM, PERSONS, TENSES } from "../verbs/conjugate";
import { rootDots, type Root } from "../verbs/roots";
import { ShoreshControls, ShoreshWheel } from "../wheel/shoresh-wheel";
import { currentPlace, currentVerb } from "../wheel/state";
import styles from "./explore.module.css";
import { chooseBinyan, chooseRoot, spin, type Explore } from "./state";

const STR_SHORESH = "Shoresh";
const STR_BINYAN = "Binyan (greyed out = not used with this root)";

export function ExploreView(props: { readonly explore: Explore }): JSX.Element {
  const explore = untrack(() => props.explore);
  const { wheel, isLive } = explore;
  const { source, showEnglish, turning } = wheel;
  const verb = () => currentVerb(wheel);
  const about = (): string => {
    const { person, tense } = currentPlace(wheel);
    const { binyan } = source.signal();
    const who = PERSONS[person];
    return (showEnglish ? [BINYANIM[binyan].english, TENSES[tense].english, who?.english] : [BINYANIM[binyan].hebrew, TENSES[tense].hebrew, who?.pronoun]).join(" · ");
  };
  return (
    <Stage
      kind={STR_KIND}
      name={SHORESH_WHEEL_MODES.label("ExploreVerbs")}
      wheel={<ShoreshWheel wheel={wheel} isLive={isLive} />}
      controls={<ShoreshControls wheel={wheel} isLive={isLive} onSpin={() => spin(explore)} />}
    >
      <Choices explore={explore} />
      <section class={styles["card"]} aria-live="polite" aria-busy={turning.isMoving.signal() ? "true" : "false"}>
        <p class={styles["about"]} dir={showEnglish ? "ltr" : "rtl"}>
          {about()}
        </p>
        <div class={styles["verb"]} dir="rtl">
          <VerbText verb={verb()} />
        </div>
        <Show when={showEnglish}>
          <p class={styles["english"]}>{verb().english}</p>
        </Show>
        <p class={styles["note"]}>{verb().note}</p>
      </section>
      <Legend />
    </Stage>
  );
}

function Choices(props: { readonly explore: Explore }): JSX.Element {
  const explore = untrack(() => props.explore);
  const { roots, binyanim, binyanimFor, isLive, wheel } = explore;
  const { source, showEnglish, turning } = wheel;
  const nameOf = (root: Root): string => `${rootDots(root)}${showEnglish ? ` – ${root.english}` : ""}`;
  const onRoot = (event: Event & { readonly currentTarget: HTMLSelectElement }): void => {
    const root = roots.find(({ letters }) => letters === event.currentTarget.value);
    if (root !== undefined && isLive()) chooseRoot(explore, root);
  };
  const isUsed = (binyan: Binyan): boolean => binyanimFor(source.signal().root).includes(binyan);
  return (
    <section class={styles["choices"]}>
      <label class={styles["rootLine"]}>
        <span class={styles["label"]}>{STR_SHORESH}</span>
        <select class={styles["root"]} value={source.signal().root.letters} disabled={turning.isSpinning.signal()} onChange={onRoot}>
          <For each={roots}>
            {(root) => (
              <option value={root.letters} selected={source.signal().root === root}>
                {nameOf(root)}
              </option>
            )}
          </For>
        </select>
      </label>
      <p class={styles["hint"]}>{STR_BINYAN}</p>
      <div class={styles["binyanim"]}>
        <For each={binyanim}>
          {(binyan) => (
            <button
              type="button"
              class={styles["binyan"]}
              aria-pressed={source.signal().binyan === binyan ? "true" : "false"}
              disabled={!isUsed(binyan)}
              onClick={() => { if (isLive()) chooseBinyan(explore, binyan); }}
            >
              <span class={styles["binyanHebrew"]} lang="he">
                {BINYANIM[binyan].hebrew}
              </span>
              <Show when={showEnglish}>
                <span class={styles["binyanEnglish"]}>{BINYANIM[binyan].english}</span>
              </Show>
            </button>
          )}
        </For>
      </div>
    </section>
  );
}
