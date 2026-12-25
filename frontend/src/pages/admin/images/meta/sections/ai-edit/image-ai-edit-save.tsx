// "Save as a new image": a new, unpublished image made from the current version (admin/src/images/meta/sections/ai_edit/save.rs,
// the element of the same name in ai-edit-parts.ts). The original image and its jigs do not change. Consumer: ai-edit.tsx.
// Cases: ai-edit.test.tsx.
//
// A click on the dimmed page and Escape do nothing. The pictures and the original's name are those of the moment it opened.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../../../ui/host";
import { InputCheckbox } from "../../../../../../ui/input-checkbox/input-checkbox";
import { InputTextUnderline } from "../../../../../../ui/input-text-underline/input-text-underline";
import { saveCopy } from "./actions";
import styles from "./image-ai-edit-save.module.css";
import { currentOf, urlOf, type AiEditState } from "./state";

const STR_TITLE = "Save as a new image";
const STR_ARROW = "→";
const STR_COPY_TITLE = "Copy from the original";
const STR_NAME = "New image name";
const STR_DESCRIPTION = "Description";
const STR_STYLES = "Styles & age ranges";
const STR_CATEGORIES = "Categories";
const STR_TAGS = "Tags (internal)";
const STR_PREMIUM = "Premium";
const STR_CANCEL = "Cancel";
const STR_SAVE = "Save as new image";
/** It can no longer be cancelled: the server may have made the image already. */
const STR_SAVING = "Saving…";
const STR_SOURCE = "Source";
const STR_STICKER_WARNING =
  "This is a sticker, but this variation has no transparent background, so it will show as a rectangle in jigs. To keep a transparent background, ask the assistant to remove the background first. You can still save it.";
const strCopyName = (name: string): string => `${name} – AI copy`;
const strNote = (name: string): string => `'${name}' and any jig that uses it won't change. Jigs only use the new image when someone picks it.`;

export function ImageAiEditSave(props: { state: AiEditState }): JSX.Element {
  const root = hostAttrs("ImageAiEditSave", undefined, () => ({ "data-slot": "modal", "data-testid": "aiBoundary.saveDialog" }));
  const { state } = props;
  const sourceName = state.image.name.get();
  const name = createMutable(strCopyName(sourceName));
  const [description, styleTick, categories, tags, premium] = [createMutable(true), createMutable(true), createMutable(true), createMutable(true), createMutable(true)] as const;
  const isSaving = createMutable(false);
  const session = state.session.get();
  const current = currentOf(session);
  const source = session?.variations.find(({ is_source }) => is_source);
  const isWarned = current !== undefined && state.image.original.size === "Sticker" && !current.has_alpha;
  const checks: readonly (readonly [string, Mutable<boolean>])[] = [
    [STR_DESCRIPTION, description],
    [STR_STYLES, styleTick],
    [STR_CATEGORIES, categories],
    [STR_TAGS, tags],
    [STR_PREMIUM, premium],
  ];
  const save = (): void => {
    const variation = currentOf(state.session.get());
    const text = name.get().trim();
    if (variation === undefined || text === "" || isSaving.get() || variation.is_source) return;
    const request = {
      variation_id: variation.id,
      name: text,
      copy_description: description.get(),
      copy_styles_age_ranges: styleTick.get(),
      copy_categories: categories.get(),
      copy_tags: tags.get(),
      copy_premium: premium.get(),
    };
    void saveCopy(state, request, isSaving);
  };
  return (
    <span {...root}>
      <div class={styles["overlay"]} />
      <div class={styles["section"]}>
        <div class={styles["title"]}>{STR_TITLE}</div>
        <div class={styles["images"]}>
          <Show when={source}>{(shown) => <img data-slot="before" src={urlOf(state, shown())} title={STR_SOURCE} />}</Show>
          <span class={styles["arrow"]}>{STR_ARROW}</span>
          <Show when={current}>{(shown) => <img data-slot="after" src={urlOf(state, shown())} title={shown().label} />}</Show>
        </div>
        <div class={styles["note"]}>{strNote(sourceName)}</div>
        <InputTextUnderline
          label={STR_NAME}
          value={name.signal()}
          onInput={({ value }) => name.setNeq(value)}
          onChange={({ value }) => name.setNeq(value)}
          testId="aiBoundary.saveName"
          host={{ "data-slot": "name" }}
        />
        <div class={styles["copyTitle"]}>{STR_COPY_TITLE}</div>
        <div class={styles["checks"]}>
          <For each={checks}>
            {([label, tick]) => <InputCheckbox label={label} checked={tick.signal()} onToggle={({ value }) => tick.setNeq(value)} host={{ "data-slot": "checks", "data-testid": "aiBoundary.saveCheck" }} />}
          </For>
        </div>
        <Show when={isWarned}>
          <div class={styles["warning"]}>{STR_STICKER_WARNING}</div>
        </Show>
        <div class={styles["actions"]}>
          <ButtonRect kind="text" color="blue" disabled={isSaving.signal()} host={{ "data-slot": "cancel", ref: onCapture("click", () => state.saveOpen.setNeq(false)) }}>{STR_CANCEL}</ButtonRect>
          <ButtonRect color="red" disabled={name.signal().trim() === "" || isSaving.signal()} testId="aiBoundary.saveConfirm" host={{ "data-slot": "save", ref: onCapture("click", save) }}>{isSaving.signal() ? STR_SAVING : STR_SAVE}</ButtonRect>
        </div>
      </div>
    </span>
  );
}
