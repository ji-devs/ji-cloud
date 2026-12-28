// The fields of Talk or Type and the hints that hang on them.
//
// Owns: entry/module/legacy/play/src/base/activities/talk_type/dom.rs. Consumers: ../activities.tsx.
// Cases: talk-type.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { denormalizeBounds, type Bounds } from "../../../../../../lib/math/bounds";
import { denormalizeMatrix } from "../../../../../../lib/math/mat4";
import { routedEffect } from "../../../../../../lib/routed";
import { resizeInfo, type ResizeInfo } from "../../../../../../lib/stage";
import { OverlayHandle } from "../../../../../../ui/overlay/overlay-handle";
import { OverlayTooltipBubble } from "../../../../../../ui/overlay-tooltip-bubble/overlay-tooltip-bubble";
import { HINT_TIME_MS } from "../../../config";
import styles from "../../styles.module.css";
import { LEGACY_TOOLTIP } from "../common/hotspot/hotspot";
import { evaluate, playItemAudio, type } from "./actions";
import { LegacyInputFit } from "./legacy-input-fit";
import { hintText, type TalkType, type TalkTypeItem, type TalkTypePhase } from "./state";

const COLORS: Readonly<Record<TalkTypePhase, "green" | "red" | undefined>> = { Input: undefined, Wrong: "red", Correct: "green" };

export function TalkTypeView(props: { /** Read once. */ readonly state: TalkType }): JSX.Element {
  const state = untrack(() => props.state);
  return (
    <div class={styles["fullStage"]} data-testid="legacy.talkType">
      <For each={state.items}>{(item) => <Field state={state} item={item} />}</For>
    </div>
  );
}

interface FieldProps {
  readonly state: TalkType;
  readonly item: TalkTypeItem;
}

/** The upright box, in px of the stage, around the area where its matrix puts it. */
function fieldBounds({ bounds, raw }: TalkTypeItem, info: ResizeInfo): Omit<Bounds, "invertY"> {
  const { x, y, width, height } = denormalizeBounds(bounds, info);
  const saved = raw.hotspot.transform_matrix;
  if (saved === undefined) return { x, y, width, height };
  const matrix = denormalizeMatrix(saved, info);
  const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([cx = 0, cy = 0]) => [matrix[0] * cx + matrix[4] * cy + matrix[12], matrix[1] * cx + matrix[5] * cy + matrix[13]]);
  const [xs, ys] = [corners.map(([cx = 0]) => cx), corners.map(([, cy = 0]) => cy)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

function Field(props: FieldProps): JSX.Element {
  const { state, item } = untrack(() => ({ ...props }));
  const { phase, value } = item;
  const bounds = () => fieldBounds(item, resizeInfo());

  // Any other answer in between ends the wait of a wrong one.
  routedEffect(
    () => phase.signal(),
    (now) => {
      if (now !== "Wrong") return;
      const timer = setTimeout(() => phase.setNeq("Input"), HINT_TIME_MS);
      return () => clearTimeout(timer);
    },
  );

  // A new object for each wrong answer and each resize: the bubble is made anew.
  const hint = (): { readonly text: string; readonly target: DOMRect } | undefined => {
    if (phase.signal() !== "Wrong") return undefined;
    const info = resizeInfo();
    const { x, y, width, height } = bounds();
    return { text: hintText(item.hint), target: new DOMRect(x + info.x, y + info.y, width, height) };
  };
  return (
    <>
      <LegacyInputFit
        x={bounds().x}
        y={bounds().y}
        width={bounds().width}
        height={bounds().height}
        value={value.signal()}
        color={COLORS[phase.signal()]}
        readOnly={phase.signal() === "Correct"}
        onInput={(text) => type(item, text)}
        onEnter={() => evaluate(state, item)}
        host={{ "data-testid": "legacy.input", ref: onCapture("focus", () => playItemAudio(item)) }}
      />
      <Show when={state.raw.show_hints}>
        <OverlayHandle>
          <Show when={hint()} keyed>
            {({ text, target }) => (
              <OverlayTooltipBubble target={target} targetAnchor="bm" contentAnchor="oppositeV" {...LEGACY_TOOLTIP} host={{ "data-testid": "legacy.tooltip" }}>
                {text}
              </OverlayTooltipBubble>
            )}
          </Show>
        </OverlayHandle>
      </Show>
    </>
  );
}
