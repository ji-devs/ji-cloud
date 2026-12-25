// The fields of Talk or Type and the hints that hang on them.
//
// Owns: entry/module/legacy/play/src/base/activities/talk_type/dom.rs. Consumers: ../activities.tsx.
// Cases: talk-type.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { denormalizeBounds } from "../../../../../../lib/math/bounds";
import { routedEffect, routedOnCleanup } from "../../../../../../lib/routed";
import { resizeInfo, type ResizeInfo } from "../../../../../../lib/stage";
import { OverlayHandle } from "../../../../../../ui/overlay/overlay-handle";
import { OverlayTooltipBubble } from "../../../../../../ui/overlay-tooltip-bubble/overlay-tooltip-bubble";
import { HINT_TIME_MS } from "../../../config";
import styles from "../../styles.module.css";
import { evaluate, playItemAudio, type } from "./actions";
import { LegacyInputFit } from "./legacy-input-fit";
import { hintText, type TalkType, type TalkTypeItem, type TalkTypePhase } from "./state";

const COLORS: Readonly<Record<TalkTypePhase, "green" | "red" | undefined>> = { Input: undefined, Wrong: "red", Correct: "green" };

export function TalkTypeView(props: { /** Read once. */ readonly state: TalkType }): JSX.Element {
  const state = untrack(() => props.state);
  return (
    <div class={styles["fullStage"]} data-testid="legacy.talkType">
      {/* Legacy behavior: entry/module/legacy/play/src/base/activities/talk_type/dom.rs:23 (PB-Q-legacy-11): a resize makes the fields anew, so the one in use loses the
          focus; the text stays. */}
      <Show when={resizeInfo()} keyed>
        {(info) => <For each={state.items}>{(item) => <Field state={state} item={item} info={info} />}</For>}
      </Show>
    </div>
  );
}

interface FieldProps {
  readonly state: TalkType;
  readonly item: TalkTypeItem;
  readonly info: ResizeInfo;
}

function Field(props: FieldProps): JSX.Element {
  const { state, item, info } = untrack(() => ({ ...props }));
  const { phase, value } = item;
  const bounds = denormalizeBounds(item.bounds, info);
  const viewportBounds = new DOMRect(bounds.x + info.x, bounds.y + info.y, bounds.width, bounds.height);

  // Legacy behavior: entry/module/legacy/play/src/base/activities/talk_type/dom.rs:49-56 (PB-Q-legacy-13): the wait of a wrong answer runs to its end whatever comes in
  // between, so it takes away the colour of a right answer too, and shortens the hint of a second wrong one.
  let timer: ReturnType<typeof setTimeout> | undefined;
  routedEffect(
    () => phase.signal(),
    (now) => {
      if (now !== "Wrong" || timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        phase.setNeq("Input");
      }, HINT_TIME_MS);
    },
  );
  routedOnCleanup(() => clearTimeout(timer));

  // A new object for each wrong answer: the bubble is made anew.
  const hint = (): { readonly text: string } | undefined => (phase.signal() === "Wrong" ? { text: hintText(item.hint) } : undefined);
  return (
    <>
      <LegacyInputFit
        x={bounds.x}
        y={bounds.y}
        width={bounds.width}
        height={bounds.height}
        value={value.signal()}
        color={COLORS[phase.signal()]}
        onInput={(text) => type(item, text)}
        onEnter={() => evaluate(state, item)}
        host={{ "data-testid": "legacy.input", ref: onCapture("focus", () => playItemAudio(item)) }}
      />
      <Show when={state.raw.show_hints}>
        <OverlayHandle>
          <Show when={hint()} keyed>
            {({ text }) => (
              <OverlayTooltipBubble target={viewportBounds} targetAnchor="bm" contentAnchor="oppositeV" host={{ "data-testid": "legacy.tooltip" }}>
                {text}
              </OverlayTooltipBubble>
            )}
          </Show>
        </OverlayHandle>
      </Show>
    </>
  );
}
