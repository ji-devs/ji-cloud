// The card to add material with: a file, picked or dropped, or a link, and the list of what was added
// (elements/src/entry/asset/ai-creator/widgets.ts:337-528 and frontend/apps/crates/entry/asset/edit/src/ai_creator/
// dom.rs:189-238). Consumer: widget.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, For, Show } from "solid-js";
import { limit } from "../../../../lib/limits";
import { onCapture } from "../../../../lib/listen";
import { routedEffect } from "../../../../lib/routed";
import { hostAttrs } from "../../../../ui/host";
import card from "./card.module.css";
import { addFile, addLink, finishSources, pickDocument, removeSource } from "./sources";
import type { AiCreatorState, Source, SourceView } from "./state";
import styles from "./upload.module.css";

const STR_DROP = "Drop a lesson or worksheet here";
const STR_DOCUMENT = "Document";
const STR_DOCUMENT_HINT = (mb: number): string => `PDF or text · up to ${mb} MB`;
const STR_LINK = "Link";
const STR_LINK_HINT = "Web page";
const STR_LINK_PLACEHOLDER = "https://";
const STR_ADD = "Add";
const STR_SKIP = "I don't have anything — write it all for me";
const STR_USE = "Use these ";
const STR_REMOVE = "Remove";
const STR_REMOVE_ICON = "✕";
const STR_READING = "Reading…";
const STR_READ = "✓ Read";
const STR_CANNOT_READ = "Can't read";

function statusText({ status, error }: SourceView): string {
  if (status === "error") return error === "" ? STR_CANNOT_READ : error;
  return status === "read" ? STR_READ : STR_READING;
}

export function Upload(props: { readonly state: AiCreatorState }): JSX.Element {
  const { state } = props;
  const [isLinkOpen, setLinkOpen] = createSignal(false);
  let link: HTMLInputElement | undefined;
  // The field takes the keyboard when it opens.
  routedEffect(isLinkOpen, (isOpen) => {
    if (isOpen) link?.focus();
  });
  const submitLink = (event: SubmitEvent): void => {
    event.preventDefault();
    const url = link?.value.trim() ?? "";
    if (link === undefined || url === "") return;
    link.value = "";
    setLinkOpen(false);
    addLink(state, url);
  };
  const readCount = () => state.sources.signal().filter(({ view }) => view.signal().status === "read").length;
  const useLabel = () => `${STR_USE}${readCount()}`;
  const root = hostAttrs("AiCreatorUpload", styles["host"], () => ({
    "data-testid": "aiBoundary.upload",
    ref: [
      onCapture(
        "dragover",
        (event) => {
          event.preventDefault();
          state.dragging.setNeq(true);
        },
        { passive: false },
      ),
      onCapture("dragleave", ({ currentTarget, relatedTarget }) => {
        // Not when it only goes to another part of the card.
        if (currentTarget instanceof Node && relatedTarget instanceof Node && currentTarget.contains(relatedTarget)) return;
        state.dragging.setNeq(false);
      }),
      onCapture(
        "drop",
        (event) => {
          event.preventDefault();
          state.dragging.setNeq(false);
          const file = event.dataTransfer?.files[0];
          if (file !== undefined) addFile(state, file);
        },
        { passive: false },
      ),
    ],
  }));
  return (
    <span {...root} data-dragging={state.dragging.signal() ? "" : undefined}>
      <div class={[card["card"], styles["card"]]}>
        <div class={styles["drop"]}>
          <strong>{STR_DROP}</strong>
          <div class={styles["buttons"]}>
            <button data-testid="aiBoundary.uploadDocument" type="button" class={styles["option"]} onClick={() => pickDocument(state)}>
              <strong class={styles["optionTitle"]}>{STR_DOCUMENT}</strong>
              <span class={styles["optionHint"]}>{STR_DOCUMENT_HINT(limit("creatorSourceMb"))}</span>
            </button>
            <button data-testid="aiBoundary.uploadLink" type="button" class={styles["option"]} onClick={() => setLinkOpen((isOpen) => !isOpen)}>
              <strong class={styles["optionTitle"]}>{STR_LINK}</strong>
              <span class={styles["optionHint"]}>{STR_LINK_HINT}</span>
            </button>
          </div>
          <Show when={isLinkOpen()}>
            <form data-shadow class={styles["form"]} onSubmit={submitLink}>
              <input
                data-shadow
                data-testid="aiBoundary.linkInput"
                class={styles["linkInput"]}
                type="url"
                placeholder={STR_LINK_PLACEHOLDER}
                autofocus
                ref={(element) => (link = element)}
              />
              <button data-testid="aiBoundary.linkAdd" class={[card["pill"], card["navy"]]} type="submit">
                {STR_ADD}
              </button>
            </form>
          </Show>
        </div>
        <Show when={state.sources.signal().length > 0}>
          <ul class={styles["list"]}>
            <For each={state.sources.signal()}>{(source) => <SourceRow source={source} onRemove={() => removeSource(state, source)} />}</For>
          </ul>
        </Show>
        <footer class={styles["footer"]}>
          <button data-testid="aiBoundary.skipSources" type="button" class={styles["link"]} onClick={() => finishSources(state, STR_SKIP, false)}>
            {STR_SKIP}
          </button>
          <Show when={readCount() > 0}>
            <button
              data-testid="aiBoundary.useSources"
              type="button"
              class={[card["pill"], card["navy"]]}
              onClick={() => finishSources(state, useLabel(), true)}
            >
              {STR_USE}
              {readCount()}
            </button>
          </Show>
        </footer>
      </div>
    </span>
  );
}

function SourceRow(props: { readonly source: Source; readonly onRemove: () => void }): JSX.Element {
  const view = () => props.source.view.signal();
  return (
    <li data-testid="aiBoundary.source" class={styles["row"]}>
      <div>
        <div class={styles["name"]} dir="auto">
          {view().name}
        </div>
        <div class={styles["meta"]}>{view().meta}</div>
      </div>
      <span class={[styles["status"], view().status === "reading" ? undefined : styles[view().status]]}>{statusText(view())}</span>
      <button
        data-testid="aiBoundary.removeSource"
        type="button"
        class={styles["remove"]}
        aria-label={`${STR_REMOVE} ${view().name}`}
        title={STR_REMOVE}
        onClick={() => props.onRemove()}
      >
        {STR_REMOVE_ICON}
      </button>
    </li>
  );
}
