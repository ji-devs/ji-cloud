// The stage of the editor: how the upload is doing, and what the activity plays. The activity itself runs only in the
// preview step, as students get it.
//
// Consumers: ../../state.ts. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { HTML_PACKAGE_JOINED, HTML_PACKAGE_LOOSE } from "../../../../../../ui/module-kind/html-package-icon";
import { ProgressBar } from "../../../../../../ui/progress-bar/progress-bar";
import { FolderButton } from "../folder-button";
import type { Base } from "../state";
import type { UploadState } from "../upload";
import styles from "./main.module.css";

const STR_EMPTY = "Bring your own activity";
const STR_EMPTY_HELP = "Choose a folder of web files, and students play it right inside your JIG.";
const STR_CHOOSE = "Choose a folder";
const STR_UPLOADING = "Uploading";
const STR_CHECKING = "Checking that it’s safe for students";
const STR_CHECKING_HELP = "This usually takes a minute or two. You can leave this page. The check goes on without you.";
const STR_CANCEL = "Cancel";
const STR_REFUSED = "This can’t be used yet";
const STR_REFUSED_HELP = "Fix this, then choose it again.";
const STR_UNCHECKED = "The check didn’t finish";
const STR_UNCHECKED_HELP = "That’s on our side. Your files are still here, so you can try again.";
const STR_CHECK_AGAIN = "Check again";
const STR_LOST = "The upload didn’t finish";
const STR_LOST_HELP = "Check your internet connection, then choose your files again.";
const STR_READY = "Your activity is ready";
const STR_READY_HELP = "It passed the safety check. Try it in the preview.";
const STR_LOADING = "Loading";
const STR_STILL_PLAYS = "For now, students still play";
const STR_KEEP = "Keep it";

const PERCENT = 100;

export interface MainProps {
  /** Read once. */
  readonly base: Base;
}

type StateOf<K extends UploadState["kind"]> = Extract<UploadState, { readonly kind: K }>;
const isState = <K extends UploadState["kind"]>(state: UploadState, kind: K): state is StateOf<K> => state.kind === kind;

export function Main(props: MainProps): JSX.Element {
  const base = untrack(() => props.base);
  const { upload } = base;
  const now = upload.state.signal;
  const inState = <K extends UploadState["kind"]>(kind: K): StateOf<K> | undefined => {
    const state = now();
    return isState(state, kind) ? state : undefined;
  };
  return (
    <Show when={base.step.signal() !== "Three"}>
      <div class={styles["main"]}>
        <section class={styles["card"]} role="status" data-testid="htmlPackage.status" data-state={now().kind}>
          <Switch>
            <Match when={inState("Loading")}>
              <h2 class={styles["title"]}>{STR_LOADING}</h2>
              <ProgressBar host={{ class: styles["bar"] }} progress="infinite" />
            </Match>
            <Match when={inState("Uploading")}>
              {(state) => (
                <>
                  <h2 class={styles["title"]}>{STR_UPLOADING}</h2>
                  <Name name={state().name} />
                  <ProgressBar host={{ class: styles["bar"] }} progress={Math.round((PERCENT * state().sent) / Math.max(state().total, 1))} />
                  <Cancel base={base} label={STR_CANCEL} />
                </>
              )}
            </Match>
            <Match when={inState("Checking")}>
              {(state) => (
                <>
                  <h2 class={styles["title"]}>{STR_CHECKING}</h2>
                  <Name name={state().name} />
                  <ProgressBar host={{ class: styles["bar"] }} progress="infinite" />
                  <p class={styles["text"]}>{STR_CHECKING_HELP}</p>
                  <Cancel base={base} label={STR_CANCEL} />
                </>
              )}
            </Match>
            <Match when={inState("Refused")}>
              {(state) => (
                <>
                  <h2 class={styles["title"]}>{STR_REFUSED}</h2>
                  <Show when={state().name}>{(name) => <Name name={name()} />}</Show>
                  <ul class={styles["reasons"]}>
                    <For each={state().reasons}>{(reason) => <li dir={DIR_AUTO}>{reason}</li>}</For>
                  </ul>
                  <p class={styles["text"]}>{STR_REFUSED_HELP}</p>
                  <FolderButton upload={upload} kind="filled" label={STR_CHOOSE} />
                  <StillPlays base={base} />
                </>
              )}
            </Match>
            <Match when={inState("Unchecked")}>
              {(state) => (
                <>
                  <h2 class={styles["title"]}>{STR_UNCHECKED}</h2>
                  <Name name={state().name} />
                  <p class={styles["text"]}>{STR_UNCHECKED_HELP}</p>
                  <ButtonRect color="blue" size="large" testId="htmlPackage.checkAgain" host={{ ref: onCapture("click", () => upload.checkAgain(state().id, state().name)) }}>
                    {STR_CHECK_AGAIN}
                  </ButtonRect>
                  <StillPlays base={base} />
                </>
              )}
            </Match>
            <Match when={inState("Lost")}>
              <h2 class={styles["title"]}>{STR_LOST}</h2>
              <p class={styles["text"]}>{STR_LOST_HELP}</p>
              <FolderButton upload={upload} kind="filled" label={STR_CHOOSE} />
              <StillPlays base={base} />
            </Match>
            <Match when={base.package.signal()}>
              {(ready) => (
                <>
                  <img class={styles["picture"]} src={HTML_PACKAGE_JOINED} alt="" />
                  <h2 class={styles["title"]}>{STR_READY}</h2>
                  <Name name={ready().name} />
                  <p class={styles["text"]}>{STR_READY_HELP}</p>
                </>
              )}
            </Match>
            <Match when={inState("Idle")}>
              <img class={styles["picture"]} src={HTML_PACKAGE_LOOSE} alt="" />
              <h2 class={styles["title"]}>{STR_EMPTY}</h2>
              <p class={styles["text"]}>{STR_EMPTY_HELP}</p>
              <FolderButton upload={upload} kind="filled" label={STR_CHOOSE} />
            </Match>
          </Switch>
        </section>
      </div>
    </Show>
  );
}

/** render_bg: the stage has its own color. */
export function MainBackground(): JSX.Element {
  return null;
}

function Name(props: { readonly name: string }): JSX.Element {
  return (
    <p class={styles["name"]} dir={DIR_AUTO}>
      {props.name}
    </p>
  );
}

interface CancelProps extends MainProps {
  readonly label: string;
}

function Cancel(props: CancelProps): JSX.Element {
  return (
    <ButtonRect color="blue" kind="text" testId="htmlPackage.forget" host={{ ref: onCapture("click", () => props.base.upload.forget()) }}>
      {props.label}
    </ButtonRect>
  );
}

/** A new folder that didn't make it changes nothing: the activity plays the one it had. */
function StillPlays(props: MainProps): JSX.Element {
  return (
    <Show when={props.base.package.signal()}>
      {(before) => (
        <p class={styles["before"]}>
          {`${STR_STILL_PLAYS} `}
          <bdi>{before().name}</bdi>
          {". "}
          <Cancel base={props.base} label={STR_KEEP} />
        </p>
      )}
    </Show>
  );
}
