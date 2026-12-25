// The three kinds of JIG, of which only Assess & Review can be picked
// (elements/src/entry/asset/ai-creator/widgets.ts:52-145). Consumer: widget.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { ModuleKind } from "../../../../contract/index";
import { hostAttrs } from "../../../../ui/host";
import { activityIcon } from "./activity-icon";
import card from "./card.module.css";
import styles from "./type-cards.module.css";

const STR_AVAILABLE = "AVAILABLE NOW";
const STR_COMING_SOON = "COMING SOON";
const STR_ASSESS_REVIEW = "Assess & Review";
const STR_ASSESS_REVIEW_TEXT =
  "Check what students know. One bank of questions, shuffled across several game activities every time they play.";
const SOON = [
  { title: "Teach & Explore", text: "Deeper learning: the AI builds a JIG that teaches a topic step by step." },
  { title: "Student Creator", text: "Students make something themselves, like a poster, story or quiz for classmates." },
] as const;

const PICTURED: readonly ModuleKind[] = ["CardQuiz", "Matching", "Memory", "WordPuzzles"];

export function TypeCards(props: { readonly onPickType: () => void }): JSX.Element {
  const root = hostAttrs("AiCreatorTypeCards", styles["host"], () => undefined);
  return (
    <span {...root}>
      <button data-testid="aiBoundary.typeCard" type="button" class={[card["card"], styles["card"], styles["pick"]]} onClick={() => props.onPickType()}>
        <span class={[styles["badge"], styles["green"]]}>{STR_AVAILABLE}</span>
        <h3 class={styles["title"]}>{STR_ASSESS_REVIEW}</h3>
        <p class={styles["text"]}>{STR_ASSESS_REVIEW_TEXT}</p>
        <div class={styles["icons"]}>
          <For each={PICTURED}>{(kind) => <img data-shadow class={styles["icon"]} src={activityIcon(kind)} alt="" />}</For>
        </div>
      </button>
      <For each={SOON}>
        {({ title, text }) => (
          <div class={[card["card"], styles["card"], styles["disabled"]]} aria-disabled="true">
            <span class={styles["badge"]}>{STR_COMING_SOON}</span>
            <h3 class={styles["title"]}>{title}</h3>
            <p class={styles["text"]}>{text}</p>
          </div>
        )}
      </For>
    </span>
  );
}
