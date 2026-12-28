// The JIGs given to the class (frontend/apps/crates/entry/classroom/src/kidzones/give.rs:185-321).
//
// Consumers: class-page. Cases: kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { ClassId, GivenJig } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { jigCodeToString } from "../../../lib/routes";
import { refusalMessage } from "./api";
import { newGivenCode, startGiving, takeBack } from "./give-actions";
import styles from "./kidzones.module.css";
import { Icon } from "./parts/icon";
import { JigPicture } from "./parts/jig-picture";
import type { KidZonesState, Load } from "./state";
import { openDialog } from "./window";

const STR_TITLE = "JIGs for the class ";
const STR_GIVE = "Give a JIG";
const STR_LOADING = "Loading";
const STR_NONE_ARCHIVED = "No JIGs were given to this class.";
const STR_NONE = "Give a JIG and it appears on every student’s page.";
const STR_GONE = "No longer available. Students can’t see it.";
const STR_NEW_CODE = "Get a new code";
const STR_ADD_INSTRUCTIONS = "Add instructions";
const STR_INSTRUCTIONS = "✓ Instructions";

export interface GivenSectionProps {
  state: KidZonesState;
  classId: ClassId;
  isArchived: boolean;
}

export function GivenSection(props: GivenSectionProps): JSX.Element {
  const { state, classId } = props;
  const count = (): string => {
    const given = state.given.signal();
    return given.kind === "Ready" ? `(${given.value.length})` : "";
  };
  return (
    <section class={styles["wide"]} aria-labelledby="given-title">
      <div class={styles["heading"]}>
        <h2
          id="given-title"
          tabindex={-1}
          ref={(element: HTMLElement) => {
            state.givenHeading = element;
          }}
        >
          {STR_TITLE}
          <span>{count()}</span>
        </h2>
        <Show when={!props.isArchived}>
          <button class={styles["textButton"]} type="button" ref={onCapture("click", () => startGiving(state, classId))}>
            {STR_GIVE}
          </button>
        </Show>
      </div>
      <Show when={state.given.signal()} keyed>
        {(given) => <Loaded {...props} given={given} />}
      </Show>
    </section>
  );
}

function Loaded(props: GivenSectionProps & { given: Load<readonly GivenJig[]> }): JSX.Element {
  const { state, classId, isArchived, given } = props;
  if (given.kind === "Loading") return <progress aria-label={STR_LOADING} />;
  if (given.kind === "Refused") return <p class={styles["note"]}>{refusalMessage(given.refusal)}</p>;
  if (given.value.length === 0) return <p class={styles["note"]}>{isArchived ? STR_NONE_ARCHIVED : STR_NONE}</p>;
  return (
    <ul class={styles["given"]}>
      <For each={given.value}>{(jig) => <Given state={state} classId={classId} isArchived={isArchived} given={jig} />}</For>
    </ul>
  );
}

function Given(props: GivenSectionProps & { given: GivenJig }): JSX.Element {
  const { state, classId, isArchived, given } = props;
  const { jig, code, title } = given;
  const loaded = state.class.get();
  const students = loaded.kind === "Ready" ? loaded.value.students.length : 0;
  const isExpired = given.codeExpiresAt !== null && Date.parse(given.codeExpiresAt) < Date.now();
  const hasInstructions = given.instructions !== "" || given.instructionsAudio !== null;
  const codeText = (): string | undefined => {
    if (jig === null) return STR_GONE;
    if (code === null) return undefined;
    return isExpired ? `JIG code ${jigCodeToString(code)} has run out` : `JIG code ${jigCodeToString(code)}`;
  };
  return (
    <li>
      <Show
        when={jig}
        fallback={
          <span class={styles["thumbnail"]}>
            <Icon name="fa-light fa-ban" />
          </span>
        }
      >
        {(preview) => <JigPicture state={state} id={preview().id} module={preview().module} title={title} />}
      </Show>
      <div>
        <h3 dir="auto">{title}</h3>
        <p>{`${given.playedCount} of ${students} played`}</p>
        <Show when={codeText()}>{(text) => <p class={styles["dim"]}>{text()}</p>}</Show>
        <Show when={!isArchived && jig !== null}>
          <Show when={isExpired}>
            <button class={styles["textButton"]} type="button" disabled={state.busy.signal()} ref={onCapture("click", () => newGivenCode(state, classId, given))}>
              {STR_NEW_CODE}
            </button>
          </Show>
          <button
            class={styles["textButton"]}
            type="button"
            aria-label={`Instructions for ${title}`}
            ref={onCapture("click", () => openDialog(state, { kind: "Instructions", classId, given }))}
          >
            {hasInstructions ? STR_INSTRUCTIONS : STR_ADD_INSTRUCTIONS}
          </button>
        </Show>
      </div>
      <Show when={!isArchived}>
        <button
          class={[styles["remove"], styles["danger"]]}
          type="button"
          aria-label={`Take back ${title}`}
          disabled={state.busy.signal()}
          ref={onCapture("click", () => takeBack(state, classId, given))}
        >
          <Icon name="fa-light fa-trash-can" />
        </button>
      </Show>
    </li>
  );
}
