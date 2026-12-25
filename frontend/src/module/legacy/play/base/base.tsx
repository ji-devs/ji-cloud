// The stage of the Legacy player: the slide's full picture, its design and its activity.
//
// Owns: entry/module/legacy/play/src/base/dom.rs. Consumers: ../index.ts. Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { routedOnSettled } from "../../../../lib/routed";
import { clickStage } from "./actions";
import { ActivityView } from "./activities/activities";
import { checkActivity, createActivity } from "./activities/state";
import { DesignView } from "./design/design";
import { parseHtml } from "./design/sticker/image/actions";
import { drawnHtml } from "./design/sticker/image/state";
import { createDesign } from "./design/state";
import { designMediaUrl, markShown, type Base } from "./state";
import styles from "./styles.module.css";

const STR_MISSING = "This page couldn't be loaded. You can go on to the next one.";

/** What cannot be shown was found before this is made (checkRender below). */
export function BaseView(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  const { slide } = base;
  // The stickers and the activity add their start listeners here.
  const design = slide.activity !== undefined && "puzzle" in slide.activity ? undefined : createDesign(base);
  const activity = createActivity(base);
  routedOnSettled(() => markShown(base));
  return (
    <div
      ref={onCapture("click", ({ clientX, clientY }) => clickStage(base, { x: Math.trunc(clientX), y: Math.trunc(clientY) }))}
      class={styles["contents"]}
      // Here and not in the style sheet, whose build adds the name that Safari knows: the old player (base/dom.rs:15) set
      // only this one, so there the text of a sticker can be selected.
      style={{ "user-select": "none" }}
      data-slot="main"
      data-testid="legacy.main"
    >
      <Show when={!base.isMissing} fallback={<p class={styles["missing"]} data-testid="legacy.missing">{STR_MISSING}</p>}>
        <img class={styles["fullStage"]} src={designMediaUrl(base, slide.image_full)} data-testid="legacy.fullImage" />
      </Show>
      <Show when={design}>{(shown) => <DesignView design={shown()} />}</Show>
      <ActivityView activity={activity} />
    </div>
  );
}

/**
 * A text sticker without an element in it, and what the activity cannot show.
 * Differs from the old player: there the full image is made, and asked for, before the design crashes
 * (entry/module/legacy/play/src/base/dom.rs:16-22); here the check comes first and the image is not asked for.
 */
export function checkRender({ slide }: Base): void {
  if (slide.activity === undefined || !("puzzle" in slide.activity)) {
    for (const raw of slide.design.stickers) {
      const html = raw.animation === undefined ? drawnHtml(raw) : undefined;
      if (html !== undefined) parseHtml(html);
    }
  }
  if (slide.activity !== undefined) checkActivity(slide.activity);
}
