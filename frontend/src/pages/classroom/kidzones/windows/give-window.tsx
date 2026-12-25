// Finds a JIG and gives it to the class (frontend/apps/crates/entry/classroom/src/kidzones/give.rs:359-502).
//
// Consumers: window-frame. Cases: windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { JigResponse } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { trim } from "../../../../lib/trim";
import { typedText } from "../../../../ui/kidzone/typed-text";
import { refusalMessage, type Source } from "../api";
import { giveJig, searchJigs } from "../give-actions";
import styles from "../kidzones.module.css";
import { Icon } from "../parts/icon";
import { JigPicture } from "../parts/jig-picture";
import type { KidZonesState, Load, Picker } from "../state";
import { closeDialog } from "../window";

const STR_INTRO = "It appears on every student’s page straight away.";
const STR_WHERE = "Where to look";
const STR_MINE = "My JIGs";
const STR_JIGZI = "All of Jigzi";
const STR_SEARCH = "Search";
const STR_SEARCH_LABEL = "Search JIGs";
const STR_LOADING = "Loading";
const STR_NO_MATCH = "No JIG matches your search.";
const STR_NONE = "You haven’t published any JIGs yet. Look through all of Jigzi instead.";
const STR_MORE = "See more";
const STR_DONE = "Done";
const STR_BY = "by ";
const STR_GIVE = "Give";
const STR_GIVEN = "✓ Given";

interface GiveWindowProps {
  state: KidZonesState;
  picker: Picker;
}

export function GiveWindow(props: GiveWindowProps): JSX.Element {
  const { state, picker } = props;
  let input: HTMLInputElement | undefined;
  const submit = (event: Event): void => {
    event.preventDefault();
    searchJigs(state, picker, false);
  };
  /** Typing asks nothing, but emptying the box shows everything again. */
  const type = (): void => {
    const query = trim(typedText(input));
    if (picker.query.replace(query) !== "" && query === "") searchJigs(state, picker, false);
  };
  const choose = (source: Source): void => {
    if (picker.source.replace(source) !== source) searchJigs(state, picker, false);
  };
  const sourceButton = (source: Source, label: string): JSX.Element => (
    <button type="button" aria-pressed={picker.source.signal() === source ? "true" : "false"} ref={onCapture("click", () => choose(source))}>
      {label}
    </button>
  );
  return (
    <div class={styles["give"]}>
      <p>{STR_INTRO}</p>
      <div class={styles["tools"]}>
        <div class={styles["filter"]} role="group" aria-label={STR_WHERE}>
          {sourceButton("Mine", STR_MINE)}
          {sourceButton("Jigzi", STR_JIGZI)}
        </div>
        <form class={styles["search"]} role="search" ref={onCapture("submit", submit, { passive: false })}>
          <input
            type="search"
            dir="auto"
            placeholder={STR_SEARCH}
            aria-label={STR_SEARCH_LABEL}
            ref={[
              (element: HTMLInputElement) => {
                input = element;
              },
              onCapture("input", type),
            ]}
          />
          <button aria-label={STR_SEARCH}>
            <Icon name="fa-regular fa-magnifying-glass" />
          </button>
        </form>
      </div>
      <Show when={picker.found.signal()} keyed>
        {(found) => <Found state={state} picker={picker} found={found} />}
      </Show>
      <div class={styles["actions"]}>
        <button
          class={styles["textButton"]}
          type="button"
          style={{ display: picker.more.signal() ? undefined : "none" }}
          ref={onCapture("click", () => searchJigs(state, picker, true))}
        >
          {STR_MORE}
        </button>
        <button class={styles["button"]} type="button" ref={onCapture("click", () => closeDialog(state))}>
          {STR_DONE}
        </button>
      </div>
    </div>
  );
}

function Found(props: GiveWindowProps & { found: Load<readonly JigResponse[]> }): JSX.Element {
  const { state, picker, found } = props;
  if (found.kind === "Loading") return <progress aria-label={STR_LOADING} />;
  if (found.kind === "Refused") {
    return (
      <p class={styles["note"]} role="alert">
        {refusalMessage(found.refusal)}
      </p>
    );
  }
  if (found.value.length === 0) {
    // Legacy behavior: "your JIGs" also where all of Jigzi has none
    // (frontend/apps/crates/entry/classroom/src/kidzones/give.rs:424-432, PB-Q-classroom-kidzones-16).
    return (
      <p class={styles["note"]} role="status">
        {picker.query.get() === "" ? STR_NONE : STR_NO_MATCH}
      </p>
    );
  }
  return (
    <ul>
      <For each={found.value}>{(jig) => <Choice state={state} picker={picker} jig={jig} />}</For>
    </ul>
  );
}

function Choice(props: GiveWindowProps & { jig: JigResponse }): JSX.Element {
  const { state, picker, jig } = props;
  const { displayName: title, modules } = jig.jigData;
  const isGiven = (): boolean => {
    const given = state.given.signal();
    return given.kind === "Ready" && given.value.some((other) => other.jig?.id === jig.id);
  };
  return (
    <li>
      <JigPicture state={state} id={jig.id} module={modules[0]} title={title} />
      <div>
        <h3 dir="auto">{title}</h3>
        <Show when={jig.authorName !== null}>
          <p class={styles["dim"]}>
            {STR_BY}
            <bdi>{jig.authorName ?? ""}</bdi>
          </p>
        </Show>
      </div>
      <button
        class={styles["button"]}
        type="button"
        aria-label={isGiven() ? `${title} is given` : `Give ${title}`}
        disabled={state.busy.signal() || isGiven()}
        ref={onCapture("click", () => giveJig(state, picker.classId, jig))}
      >
        {isGiven() ? STR_GIVEN : STR_GIVE}
      </button>
    </li>
  );
}
