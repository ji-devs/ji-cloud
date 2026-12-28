// The first step: three ready-made sets, and an empty one for any other period.
//
// Consumers: ./main.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { DigSitePeriod, DigSiteStarter } from "../../../../../../contract/index";
import { confirm } from "../../../../../../ui/confirm/confirm";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { modelNamed, pictureUrl } from "../../../common/models";
import { placeOf } from "../../../common/period";
import { setOf } from "../../../common/starter-sets";
import { chooseStarter, hasOwnWork, hasPeriod, type Base } from "../state";
import styles from "./main.module.css";
import { UnfinishedNote } from "./unfinished-note";

const STR_TITLE = "Which period will students dig up?";
const STR_OWN = "Your own period";
const STR_OWN_PLACE = "Any time and place";
const STR_REPLACE = {
  title: "Change the period?",
  message: "Another period has its own artifacts. The ones you have now go, with the changes and recordings you made.",
  confirmText: "Change it",
  cancelText: "Keep mine",
};

const STARTERS: readonly DigSiteStarter[] = ["SecondTemple", "FirstTemple", "AncientEgypt", "Own"];
/** The artifacts on the card of a set, by their place in it. */
const ON_CARD = [0, 5, 6];

const picturesOf = (starter: DigSiteStarter): readonly string[] =>
  starter === "Own" ? [pictureUrl("brush"), pictureUrl("pick")] : ON_CARD.map((at) => pictureUrl(modelNamed(setOf(starter).artifacts[at]?.model ?? null)));

export function PeriodChoice(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const { starter: chosen } = base;
  const choose = async (starter: DigSiteStarter): Promise<void> => {
    if (starter === chosen.get()) return;
    if (hasOwnWork(base) && !(await confirm(STR_REPLACE))) return;
    chooseStarter(base, starter);
  };
  /** The chosen one in the teacher's words. */
  const periodOf = (starter: DigSiteStarter): DigSitePeriod => (chosen.signal() === starter ? base.period.signal() : setOf(starter).period);
  return (
    <>
      <h2 class={styles["title"]}>{STR_TITLE}</h2>
      <Show when={base.isRefused.signal() && hasPeriod(base.period.signal())}>
        <UnfinishedNote base={base} />
      </Show>
      <div class={styles["periods"]}>
        <For each={STARTERS}>
          {(starter) => (
            <button
              type="button"
              class={styles["period"]}
              aria-pressed={chosen.signal() === starter ? "true" : "false"}
              data-testid="digSite.starter"
              data-starter={starter}
              onClick={() => void choose(starter)}
            >
              <span class={styles["soil"]}>
                <For each={picturesOf(starter)}>{(url) => <img src={url} alt="" />}</For>
              </span>
              <strong class={styles["periodName"]} dir={DIR_AUTO}>
                {periodOf(starter).name.trim() || STR_OWN}
              </strong>
              <span class={styles["periodPlace"]} dir={DIR_AUTO}>
                {placeOf(periodOf(starter)) || STR_OWN_PLACE}
              </span>
            </button>
          )}
        </For>
      </div>
    </>
  );
}
