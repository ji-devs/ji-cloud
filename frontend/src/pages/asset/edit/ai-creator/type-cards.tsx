// The three kinds of JIG. Student Creator can't be picked yet, nor can the alef-bet where its wheel is not released
// (elements/src/entry/asset/ai-creator/widgets.ts:52-145). Consumer: widget.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { ModuleKind } from "../../../../contract/index";
import { SETTINGS } from "../../../../lib/settings";
import { hostAttrs } from "../../../../ui/host";
import { activityIcon } from "./activity-icon";
import { alefBetWheelIcon } from "../../../../ui/module-kind/wheel-icons";
import { offeredKinds } from "../edit/jig/module-selection/state";
import card from "./card.module.css";
import { STR_ALEF_BET } from "./new-jig";
import styles from "./type-cards.module.css";

const STR_AVAILABLE = "AVAILABLE NOW";
const STR_COMING_SOON = "COMING SOON";
const STR_ASSESS_REVIEW = "Assess & Review";
const STR_ASSESS_REVIEW_TEXT =
  "Check what students know. One bank of questions, shuffled across several game activities every time they play.";
const STR_ALEF_BET_TEXT =
  "From practicing the alef-bet and vowel sounds to building short words, with the Alef-Bet Wheel. Change the settings and add activities in between.";
const STUDENT_CREATOR = { title: "Student Creator", text: "Students make something themselves, like a poster, story or quiz for classmates." };

const PICTURED: readonly ModuleKind[] = ["CardQuiz", "Matching", "Memory", "WordPuzzles"];

interface CardProps {
  readonly title: string;
  readonly text: string;
}

function PickCard(props: CardProps & { readonly testId: string; readonly icons: readonly string[]; readonly onPick: () => void }): JSX.Element {
  return (
    <button data-testid={props.testId} type="button" class={[card["card"], styles["card"], styles["pick"]]} onClick={() => props.onPick()}>
      <span class={[styles["badge"], styles["green"]]}>{STR_AVAILABLE}</span>
      <h3 class={styles["title"]}>{props.title}</h3>
      <p class={styles["text"]}>{props.text}</p>
      <div class={styles["icons"]}>
        <For each={props.icons}>{(icon) => <img data-shadow class={styles["icon"]} src={icon} alt="" />}</For>
      </div>
    </button>
  );
}

function SoonCard(props: CardProps): JSX.Element {
  return (
    <div class={[card["card"], styles["card"], styles["disabled"]]} aria-disabled="true">
      <span class={styles["badge"]}>{STR_COMING_SOON}</span>
      <h3 class={styles["title"]}>{props.title}</h3>
      <p class={styles["text"]}>{props.text}</p>
    </div>
  );
}

export function TypeCards(props: { readonly onPickType: () => void; readonly onPickAlefBet: () => void }): JSX.Element {
  const root = hostAttrs("AiCreatorTypeCards", styles["host"], () => undefined);
  const hasWheel = offeredKinds(SETTINGS.remoteTarget).includes("AlefBetWheel");
  return (
    <span {...root}>
      <PickCard testId="aiBoundary.typeCard" title={STR_ASSESS_REVIEW} text={STR_ASSESS_REVIEW_TEXT} icons={PICTURED.map(activityIcon)} onPick={() => props.onPickType()} />
      <Show when={hasWheel} fallback={<SoonCard title={STR_ALEF_BET} text={STR_ALEF_BET_TEXT} />}>
        <PickCard testId="aiBoundary.alefBetCard" title={STR_ALEF_BET} text={STR_ALEF_BET_TEXT} icons={[alefBetWheelIcon("/small/")]} onPick={() => props.onPickAlefBet()} />
      </Show>
      <SoonCard title={STUDENT_CREATOR.title} text={STUDENT_CREATOR.text} />
    </span>
  );
}
