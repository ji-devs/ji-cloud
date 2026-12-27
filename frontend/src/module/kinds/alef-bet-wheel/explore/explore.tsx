// The screen of Spin & explore, in the player and on the editor's canvas.
//
// Consumers: ../game/game.tsx. Cases: explore.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { WheelSound } from "../../../../contract/index";
import { ALEF_BET_WHEEL_MODES } from "../../../../lib/module-body/alef-bet-wheel";
import { englishOf, hebrewOf } from "../../../groups/wheel/alef-bet/letters";
import { currentSound } from "../../../groups/wheel/alef-bet/wheel-state";
import { Stage } from "../../../groups/wheel/stage/stage";
import { SpeakerIcon, StageButton } from "../../../groups/wheel/stage/stage-button";
import { GameWheel, WheelControls } from "../../../groups/wheel/alef-bet/game-wheel";
import { STR_KIND } from "../common/kind";
import styles from "./explore.module.css";
import { hear, type Explore } from "./state";

const STR_YOUR_SOUND = "Your sound";
const STR_HEAR = "Hear it";
const STR_MADE = "Sounds you made";
const STR_NONE_MADE = "Spin, drag or tap the wheel to make a sound.";

export function ExploreView(props: { readonly explore: Explore }): JSX.Element {
  const explore = untrack(() => props.explore);
  const { wheel, isLive, made } = explore;
  const { showEnglish, turning } = wheel;
  const sound = (): WheelSound => currentSound(wheel);
  return (
    <Stage
      kind={STR_KIND}
      name={ALEF_BET_WHEEL_MODES.label("Explore")}
      wheel={<GameWheel wheel={wheel} isLive={isLive} onHub={() => hear(explore)} />}
      controls={<WheelControls wheel={wheel} isLive={isLive} hasSpin />}
    >
      <section class={styles["card"]}>
        <h2 class={styles["heading"]}>{STR_YOUR_SOUND}</h2>
        <span class={styles["hebrew"]} lang="he">
          {hebrewOf(sound())}
        </span>
        <Show when={showEnglish}>
          <span class={styles["english"]}>{englishOf(sound())}</span>
        </Show>
        <div class={styles["hear"]}>
          <StageButton color="purple" disabled={turning.isSpinning.signal()} onClick={() => hear(explore)}>
            <SpeakerIcon />
            {STR_HEAR}
          </StageButton>
        </div>
      </section>
      <section class={styles["made"]}>
        <h2 class={styles["madeTitle"]}>{STR_MADE}</h2>
        <Show when={made.signal().length > 0} fallback={<p class={styles["none"]}>{STR_NONE_MADE}</p>}>
          <ul class={styles["sounds"]} role="log">
            <For each={made.signal()}>{(each) => <MadeSound sound={each} showEnglish={showEnglish} />}</For>
          </ul>
        </Show>
      </section>
    </Stage>
  );
}

function MadeSound(props: { readonly sound: WheelSound; readonly showEnglish: boolean }): JSX.Element {
  return (
    <li class={styles["sound"]}>
      <span class={styles["soundHebrew"]} lang="he">
        {hebrewOf(props.sound)}
      </span>
      <Show when={props.showEnglish}>
        <span class={styles["soundEnglish"]}>{englishOf(props.sound)}</span>
      </Show>
    </li>
  );
}
