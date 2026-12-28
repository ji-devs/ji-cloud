// The source of the activity: what it was made from, how its upload is doing, and what can be done with it.
//
// Consumers: ./folder-help.tsx. Cases: ../../source.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch, untrack } from "solid-js";
import { formatSize } from "../../../../../../lib/format-size";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { confirm } from "../../../../../../ui/confirm/confirm";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { ProgressBar } from "../../../../../../ui/progress-bar/progress-bar";
import { FolderButton } from "../folder-button";
import type { KeptSource, Source } from "../source";
import type { UploadState } from "../upload";
import help from "./folder-help.module.css";
import styles from "./source-section.module.css";

const STR_HEADING = "Source folder";
const STR_OPTIONAL = "Optional";
const STR_HELP = "Keep what the activity was made from: code, prompts, guidelines, anything. Whoever can edit this JIG, or their AI, can use it to change the activity later. Students never get it.";
const STR_ADD = "Add a folder";
const STR_REPLACE = "Replace";
const STR_DOWNLOAD = "Download";
const STR_REMOVE = "Remove";
const STR_REMOVE_TITLE = "Remove the source?";
const STR_REMOVE_HELP = "The activity keeps working. If you don’t have the source anywhere else, download it first.";
const STR_OLDER = "You changed the activity after adding this, so it may be out of date.";
const STR_DISABLED = "Jigzi has switched this source off, so it can’t be downloaded.";
const STR_UPLOADING = "Uploading";
const STR_CHECKING = "Checking that it’s safe. You can go on working.";
const STR_LOADING = "Loading";
const STR_CANCEL = "Cancel";
const STR_REFUSED = "This source can’t be used yet. Your activity isn’t affected.";
const STR_UNCHECKED = "The check didn’t finish. That’s on our side.";
const STR_CHECK_AGAIN = "Check again";
const STR_LOST = "The upload didn’t finish. Check your internet connection, then try again.";
const STR_NEVER_MIND = "Never mind";

const PERCENT = 100;

type StateOf<K extends UploadState["kind"]> = Extract<UploadState, { readonly kind: K }>;
const isState = <K extends UploadState["kind"]>(state: UploadState, kind: K): state is StateOf<K> => state.kind === kind;

export interface SourceSectionProps {
  /** Read once. */
  readonly source: Source;
}

export function SourceSection(props: SourceSectionProps): JSX.Element {
  const source = untrack(() => props.source);
  const { upload } = source;
  const now = upload.state.signal;
  const inState = <K extends UploadState["kind"]>(kind: K): StateOf<K> | undefined => {
    const state = now();
    return isState(state, kind) ? state : undefined;
  };
  const choose = (label: string): JSX.Element => <FolderButton upload={upload} kind="outline" label={label} isSource />;
  const giveUp = (label: string): JSX.Element => (
    <ButtonRect color="blue" kind="text" testId="htmlPackage.source.forget" host={{ ref: onCapture("click", () => upload.forget()) }}>
      {label}
    </ButtonRect>
  );
  return (
    <section class={styles["source"]} data-testid="htmlPackage.source" data-state={now().kind}>
      <h3 class={help["heading"]}>
        {STR_HEADING}
        <Show when={source.kept.signal() === null}>
          <span class={styles["optional"]}>{STR_OPTIONAL}</span>
        </Show>
      </h3>
      <Show when={source.kept.signal()} fallback={<p class={help["text"]}>{STR_HELP}</p>}>
        {(kept) => <Kept source={source} kept={kept()} />}
      </Show>
      <div class={styles["upload"]} role="status">
        <Switch>
          <Match when={inState("Idle")}>{choose(source.kept.signal() === null ? STR_ADD : STR_REPLACE)}</Match>
          <Match when={inState("Loading")}>
            <p class={styles["line"]}>{STR_LOADING}</p>
            <ProgressBar host={{ class: styles["bar"] }} progress="infinite" />
          </Match>
          <Match when={inState("Uploading")}>
            {(state) => (
              <>
                <p class={styles["line"]}>{STR_UPLOADING}</p>
                <ProgressBar host={{ class: styles["bar"] }} progress={Math.round((PERCENT * state().sent) / Math.max(state().total, 1))} />
                {giveUp(STR_CANCEL)}
              </>
            )}
          </Match>
          <Match when={inState("Checking")}>
            <p class={styles["line"]}>{STR_CHECKING}</p>
            <ProgressBar host={{ class: styles["bar"] }} progress="infinite" />
            {giveUp(STR_CANCEL)}
          </Match>
          <Match when={inState("Refused")}>
            {(state) => (
              <>
                <p class={styles["line"]}>{STR_REFUSED}</p>
                <ul class={styles["reasons"]}>
                  <For each={state().reasons}>{(reason) => <li dir={DIR_AUTO}>{reason}</li>}</For>
                </ul>
                {choose(STR_ADD)}
                {giveUp(STR_NEVER_MIND)}
              </>
            )}
          </Match>
          <Match when={inState("Unchecked")}>
            {(state) => (
              <>
                <p class={styles["line"]}>{STR_UNCHECKED}</p>
                <ButtonRect color="blue" kind="outline" testId="htmlPackage.source.checkAgain" host={{ ref: onCapture("click", () => upload.checkAgain(state().id, state().name)) }}>
                  {STR_CHECK_AGAIN}
                </ButtonRect>
                {giveUp(STR_NEVER_MIND)}
              </>
            )}
          </Match>
          <Match when={inState("Lost")}>
            <p class={styles["line"]}>{STR_LOST}</p>
            {choose(STR_ADD)}
            {giveUp(STR_NEVER_MIND)}
          </Match>
        </Switch>
      </div>
    </section>
  );
}

function Kept(props: { readonly source: Source; readonly kept: KeptSource }): JSX.Element {
  const facts = (): string => `${props.kept.fileCount === 1 ? "1 file" : `${props.kept.fileCount} files`} · ${formatSize(props.kept.totalBytes)}`;
  const remove = async (): Promise<void> => {
    if (await confirm({ title: STR_REMOVE_TITLE, message: STR_REMOVE_HELP, confirmText: STR_REMOVE })) props.source.remove();
  };
  return (
    <div class={styles["kept"]} data-testid="htmlPackage.source.kept">
      <FaIcon icon="fa-regular fa-box-archive" host={{ class: help["icon"], "aria-hidden": "true" }} />
      <div class={styles["facts"]}>
        <strong class={styles["name"]} dir={DIR_AUTO}>
          {props.kept.name}
        </strong>
        <span>{facts()}</span>
      </div>
      <Show when={props.kept.isDisabled}>
        <p class={styles["note"]}>{STR_DISABLED}</p>
      </Show>
      <Show when={!props.kept.isDisabled && props.source.isOlder(props.kept)}>
        <p class={styles["note"]}>{STR_OLDER}</p>
      </Show>
      <div class={styles["actions"]}>
        <Show when={!props.kept.isDisabled}>
          <ButtonRect color="blue" kind="text" testId="htmlPackage.source.download" host={{ ref: onCapture("click", () => props.source.download()) }}>
            <FaIcon icon="fa-regular fa-download" />
            {STR_DOWNLOAD}
          </ButtonRect>
        </Show>
        <ButtonRect color="blue" kind="text" testId="htmlPackage.source.remove" host={{ ref: onCapture("click", () => void remove()) }}>
          <FaIcon icon="fa-regular fa-trash-can" />
          {STR_REMOVE}
        </ButtonRect>
      </div>
    </div>
  );
}
