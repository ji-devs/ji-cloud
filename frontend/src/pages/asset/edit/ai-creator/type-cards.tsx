// The three kinds of JIG. The alef-bet and the shoreshim can't be picked where their wheel is hidden
// (elements/src/entry/asset/ai-creator/widgets.ts:52-145). Consumer: widget.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { ModuleKind } from "../../../../contract/index";
import { isModuleVisible } from "../../../../lib/visibility";
import { hostAttrs } from "../../../../ui/host";
import { activityIcon } from "./activity-icon";
import { alefBetWheelIcon, shoreshWheelIcon } from "../../../../ui/module-kind/wheel-icons";
import card from "./card.module.css";
import { ALEF_BET_JIG, SHORESH_JIG, type WheelJig } from "./new-jig";
import styles from "./type-cards.module.css";

const STR_AVAILABLE = "AVAILABLE NOW";
const STR_COMING_SOON = "COMING SOON";
const STR_ASSESS_REVIEW = "Assess & Review";
const STR_ASSESS_REVIEW_TEXT =
  "Check what students know. One bank of questions, shuffled across several game activities every time they play.";
const STR_ALEF_BET_TEXT =
  "Practice the alef-bet and vowel sounds, then build short words. Seven activities you can adapt.";
const STR_SHORESH_TEXT =
  "Explore Hebrew verbs, then build them from their roots in different tenses. Three activities you can adapt.";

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

interface WheelCardProps {
  readonly testId: string;
  readonly kind: ModuleKind;
  readonly jig: WheelJig;
  readonly text: string;
  readonly icon: string;
  readonly onPick: (jig: WheelJig) => void;
}

function WheelCard(props: WheelCardProps): JSX.Element {
  return (
    <Show when={isModuleVisible(props.kind)} fallback={<SoonCard title={props.jig.title} text={props.text} />}>
      <PickCard testId={props.testId} title={props.jig.title} text={props.text} icons={[props.icon]} onPick={() => props.onPick(props.jig)} />
    </Show>
  );
}

export function TypeCards(props: { readonly onPickType: () => void; readonly onPickWheel: (jig: WheelJig) => void }): JSX.Element {
  const root = hostAttrs("AiCreatorTypeCards", styles["host"], () => undefined);
  return (
    <span {...root}>
      <PickCard testId="aiBoundary.typeCard" title={STR_ASSESS_REVIEW} text={STR_ASSESS_REVIEW_TEXT} icons={PICTURED.map(activityIcon)} onPick={() => props.onPickType()} />
      <WheelCard testId="aiBoundary.alefBetCard" kind="AlefBetWheel" jig={ALEF_BET_JIG} text={STR_ALEF_BET_TEXT} icon={alefBetWheelIcon("/small/")} onPick={props.onPickWheel} />
      <WheelCard testId="aiBoundary.shoreshCard" kind="ShoreshWheel" jig={SHORESH_JIG} text={STR_SHORESH_TEXT} icon={shoreshWheelIcon("/small/")} onPick={props.onPickWheel} />
    </span>
  );
}
