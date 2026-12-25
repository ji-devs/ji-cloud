// "Edit a copy with AI": the picture and its versions on the left, the chat on the right, what to do with the copy below
// (admin/src/images/meta/sections/ai_edit/dom.rs, elements/src/entry/admin/images/meta/sections/ai-edit.ts). The source image
// never changes. Consumer: meta.tsx. Cases: ai-edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { ImageAiSessionId } from "../../../../../../contract/index";
import { onCapture } from "../../../../../../lib/listen";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../../../ui/host";
import { ModalConfirm } from "../../../../../../ui/modal-confirm/modal-confirm";
import { WindowLoaderBlock } from "../../../../../../ui/window-loader-block/window-loader-block";
import type { EditableImage, MetaState } from "../../state";
import { discard, goBack, loadSession, refreshUrls, removeVariation } from "./actions";
import styles from "./ai-edit.module.css";
import { ImageAiEditCanvas } from "./image-ai-edit-canvas";
import { ImageAiEditChat } from "./image-ai-edit-chat";
import { ImageAiEditSave } from "./image-ai-edit-save";
import { ImageAiEditVariation } from "./image-ai-edit-variation";
import { createAiEditState, currentOf, urlOf } from "./state";
import { busyLabel, statusLine } from "./texts";

const STR_VERSIONS = "Versions";
const STR_DISCARD = "Discard copy…";
const STR_BACK = "Back to image";
const STR_SAVE = "Save as new image…";
const STR_REMOVE_TITLE = "Remove version";
const STR_REMOVE_CONTENT = "This version is removed from the copy and can't be brought back. The original image and any image already saved from it aren't affected.";
const STR_REMOVE_CONFIRM = "Yes, remove";
const STR_DISCARD_TITLE = "Discard copy";
const STR_DISCARD_CONTENT = "All the versions of this copy are removed. The original image and any images you saved from the copy are kept.";
const STR_DISCARD_CONFIRM = "Yes, discard";
const STR_KEEP = "Keep it";
const STR_BANNER = ["You're editing a ", "copy", " of '", "'. The original image, and any jig that uses it, is never changed."] as const;

const ACTION = "aiBoundary.workspaceAction";
const DIALOG = "aiBoundary.workspaceDialog";
const DIALOG_CONFIRM = "aiBoundary.workspaceDialogConfirm";

export interface ImageMetaSectionAiEditProps {
  /** All read once: another session is another workspace. */
  meta: MetaState;
  image: EditableImage;
  sessionId: ImageAiSessionId;
}

export function ImageMetaSectionAiEdit(props: ImageMetaSectionAiEditProps): JSX.Element {
  const root = hostAttrs("ImageMetaSectionAiEdit", styles["host"], () => ({ "data-testid": "aiBoundary.workspace" }));
  const state = createAiEditState(props.meta, props.image, props.sessionId);
  loadSession(state);
  const current = () => currentOf(state.session.signal());
  // A memo: the session is taken again after every answer, and writing the same address would load the picture again.
  const src = routedMemo((): string => {
    const variation = current();
    return variation === undefined ? "" : urlOf(state, variation);
  });
  const status = (): string => {
    const session = state.session.signal();
    return session === null ? "" : statusLine(session);
  };
  return (
    <span {...root}>
      <WindowLoaderBlock visible={state.loader.isLoading()} />
      <div class={styles["banner"]}>
        {STR_BANNER[0]}
        <b>{STR_BANNER[1]}</b>
        {STR_BANNER[2]}
        {state.image.name.signal()}
        {STR_BANNER[3]}
      </div>
      <div class={styles["left"]}>
        <ImageAiEditCanvas
          src={emitted(src) ?? ""}
          label={current()?.label ?? ""}
          busy={state.pending.signal() !== null}
          busyLabel={busyLabel(state.pending.signal()?.statusText.signal() ?? null)}
          onImageError={() => {
            const variation = currentOf(state.session.get());
            if (variation !== undefined) void refreshUrls(state, variation.id);
          }}
          host={{ "data-slot": "preview" }}
        />
        <div class={styles["versionsTitle"]}>{STR_VERSIONS}</div>
        <div class={styles["versions"]}>
          <span data-slot="variations" style={{ display: "contents" }}>
            {/* By its id: a version stays, with its open menu, when the session is taken again. */}
            <For each={state.session.signal()?.variations ?? []} keyed={({ id }) => id}>
              {(variation) => <ImageAiEditVariation state={state} variation={variation()} isCurrent={state.session.signal()?.current_variation_id === variation().id} />}
            </For>
          </span>
        </div>
      </div>
      <div class={styles["right"]}>
        <ImageAiEditChat state={state} />
      </div>
      <div class={styles["footer"]}>
        <div class={styles["status"]}>
          <div data-slot="status" data-testid="aiBoundary.workspaceStatus">{status()}</div>
        </div>
        <div class={styles["actions"]}>
          <ButtonRect kind="text" color="blue" testId={ACTION} host={{ "data-slot": "footer-actions", ref: onCapture("click", () => goBack(state)) }}>{STR_BACK}</ButtonRect>
          <ButtonRect kind="text" color="blue" testId={ACTION} host={{ "data-slot": "footer-actions", ref: onCapture("click", () => state.confirmDiscard.setNeq(true)) }}>{STR_DISCARD}</ButtonRect>
          <ButtonRect
            color="red"
            disabled={state.pending.signal() !== null || (current()?.is_source ?? true)}
            testId={ACTION}
            host={{
              "data-slot": "footer-actions",
              ref: onCapture("click", () => {
                if (currentOf(state.session.get())?.is_source === false) state.saveOpen.setNeq(true);
              }),
            }}
          >
            {STR_SAVE}
          </ButtonRect>
        </div>
      </div>
      <Show when={state.confirmRemove.signal()} keyed>
        {(variation) => (
          <ModalConfirm
            dangerous
            title={STR_REMOVE_TITLE}
            content={STR_REMOVE_CONTENT}
            cancelText={STR_KEEP}
            confirmText={STR_REMOVE_CONFIRM}
            confirmTestId={DIALOG_CONFIRM}
            onCancel={() => state.confirmRemove.set(null)}
            onConfirm={() => {
              state.confirmRemove.set(null);
              removeVariation(state, variation);
            }}
            host={{ "data-slot": "modal", "data-testid": DIALOG }}
          />
        )}
      </Show>
      <Show when={state.confirmDiscard.signal()}>
        <ModalConfirm
          dangerous
          title={STR_DISCARD_TITLE}
          content={STR_DISCARD_CONTENT}
          cancelText={STR_KEEP}
          confirmText={STR_DISCARD_CONFIRM}
          confirmTestId={DIALOG_CONFIRM}
          onCancel={() => state.confirmDiscard.setNeq(false)}
          onConfirm={() => {
            state.confirmDiscard.setNeq(false);
            discard(state);
          }}
          host={{ "data-slot": "modal", "data-testid": DIALOG }}
        />
      </Show>
      <Show when={state.saveOpen.signal()}>
        <ImageAiEditSave state={state} />
      </Show>
    </span>
  );
}
