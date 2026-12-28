// The Safety Prompt: its text, and the ones before it. Nothing is lost: each save adds a version.
//
// Consumers: custom-activities.tsx. Cases: custom-activities.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { HtmlPackagePromptResponse } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { DIR_AUTO } from "../../../ui/direction";
import { fetchErrorMessage, success } from "../../../ui/toasts/toasts";
import { formatDay } from "../day";
import page from "../search-settings/search-settings.module.css";
import { askBeforeLosing } from "../unsaved";
import { whole } from "../whole-answer";
import styles from "./custom-activities.module.css";

const STR_HEADING = "Safety Prompt";
const STR_HINT = "What the AI looks for when it judges a folder. A change counts from the next check. Activities that already passed stay as they are.";
const STR_SAVE = "Save";
const STR_SAVING = "Saving…";
const STR_LOADING = "Loading…";
const STR_SAVED = "Safety Prompt saved";
const STR_STANDARD = "Go back to the original";
const STR_VERSIONS = "Earlier versions";
const STR_USE = "Put in the box";
const STR_UNKNOWN = "Deleted user";
const STR_LOAD_FAILED = "Couldn't load the Safety Prompt: ";
const STR_SAVE_FAILED = "Couldn't save the Safety Prompt: ";

const isPrompt = ({ text, defaultText, versions }: Partial<HtmlPackagePromptResponse>): boolean => typeof text === "string" && typeof defaultText === "string" && Array.isArray(versions);

export function SafetyPrompt(): JSX.Element {
  const saved = createMutable<HtmlPackagePromptResponse | null>(null);
  const text = createMutable("");
  const error = createMutable<string | null>(null);
  const isSaving = createMutable(false);

  askBeforeLosing(() => text.get() !== (saved.get()?.text ?? ""));

  const show = (answer: HtmlPackagePromptResponse): void => {
    saved.set(answer);
    text.set(answer.text);
  };
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("html_package.GetPrompt", {})), isPrompt);
    if (answer.ok) show(answer.value);
    else error.set(STR_LOAD_FAILED + fetchErrorMessage(answer.error));
  });
  const save = (): void => {
    if (isSaving.replace(true)) return;
    error.set(null);
    createAsyncLoader().load(async (run, client) => {
      const answer = whole(await run(client.withAuth("html_package.UpdatePrompt", {}, { text: text.get() })), isPrompt);
      if (answer.ok) {
        show(answer.value);
        success(STR_SAVED);
      } else {
        error.set(STR_SAVE_FAILED + fetchErrorMessage(answer.error));
      }
      isSaving.set(false);
    });
  };

  return (
    <section class={page["section"]}>
      <h2 class={page["heading"]}>{STR_HEADING}</h2>
      <p class={[page["text"], page["hint"]]}>{STR_HINT}</p>
      <Show when={saved.signal()} fallback={<Show when={error.signal() === null}><p class={page["text"]}>{STR_LOADING}</p></Show>}>
        {(prompt) => (
          <>
            <textarea class={styles["prompt"]} aria-label={STR_HEADING} dir={DIR_AUTO} rows={18} value={text.signal()} ref={(element) => onCapture("input", () => text.set(element.value))(element)} />
            <div class={page["actions"]}>
              <ButtonRect color="blue" disabled={isSaving.signal() || text.signal().trim() === "" || text.signal() === prompt().text} host={{ ref: onCapture("click", save) }}>
                {isSaving.signal() ? STR_SAVING : STR_SAVE}
              </ButtonRect>
              <Show when={text.signal() !== prompt().defaultText}>
                <ButtonRect color="blue" kind="text" host={{ ref: onCapture("click", () => text.set(prompt().defaultText)) }}>
                  {STR_STANDARD}
                </ButtonRect>
              </Show>
            </div>
            <Show when={prompt().versions.length > 1}>
              <details class={styles["details"]}>
                <summary>{STR_VERSIONS}</summary>
                <ul class={styles["versions"]}>
                  <For each={prompt().versions.slice(1)}>
                    {(version) => (
                      <li>
                        <details>
                          <summary>
                            {formatDay(version.createdAt)}, <bdi>{version.authorName ?? STR_UNKNOWN}</bdi>
                          </summary>
                          <p class={styles["old"]} dir={DIR_AUTO}>{version.text}</p>
                          <ButtonRect color="blue" kind="text" host={{ ref: onCapture("click", () => text.set(version.text)) }}>
                            {STR_USE}
                          </ButtonRect>
                        </details>
                      </li>
                    )}
                  </For>
                </ul>
              </details>
            </Show>
          </>
        )}
      </Show>
      <Show when={error.signal()}>
        {(message) => (
          <p class={[page["text"], page["error"]]} role="alert">
            {message()}
          </p>
        )}
      </Show>
    </section>
  );
}
