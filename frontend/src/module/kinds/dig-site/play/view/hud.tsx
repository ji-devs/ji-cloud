// Over the site: the period, the sounds, the points, and what the last strike did.
//
// Consumers: ./view.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { DIG_SITE_POINTS_EACH } from "../../../../../lib/module-body/dig-site";
import { DIR_AUTO } from "../../../../../ui/direction";
import { FaIcon } from "../../../../../ui/fa-icon/fa-icon";
import { placeOf } from "../../common/period";
import type { Game } from "../game/state";
import { foundOf, pointsOf } from "../game/texts";
import styles from "./view.module.css";

const STR_SOUNDS = "Sounds";

export function Hud(props: { readonly game: Game }): JSX.Element {
  const { period, sounds, points, collected, hidden, message, isFirstRound } = untrack(() => props.game);
  return (
    <>
      <header class={styles["hud"]}>
        <div class={styles["where"]}>
          <h1 dir={DIR_AUTO}>{period.name}</h1>
          <p dir={DIR_AUTO}>{placeOf(period)}</p>
        </div>
        <button
          type="button"
          class={styles["sounds"]}
          aria-label={STR_SOUNDS}
          title={STR_SOUNDS}
          aria-pressed={sounds.isOn.signal() ? "true" : "false"}
          ref={onCapture("click", () => sounds.isOn.set(!sounds.isOn.get()))}
        >
          <FaIcon icon={sounds.isOn.signal() ? "fa-solid fa-volume-high" : "fa-solid fa-volume-xmark"} />
        </button>
        <p class={styles["points"]} data-testid="digSite.points">
          {isFirstRound.signal() ? pointsOf(points.signal(), hidden * DIG_SITE_POINTS_EACH) : foundOf(collected.signal().length, hidden)}
        </p>
      </header>
      <p class={styles["message"]} role="status" dir={DIR_AUTO} data-testid="digSite.message">
        {message.signal()}
      </p>
    </>
  );
}
