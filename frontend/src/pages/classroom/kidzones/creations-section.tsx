// What the students made and showed: the list with its filters
// (frontend/apps/crates/entry/classroom/src/kidzones/creations.rs:38-61, 279-506).
//
// Consumers: class-page. Cases: kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Class, ClassCreation, Client } from "../../../contract/index";
import { firstName } from "../../../lib/classmate";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { FirstScreen } from "../../../ui/kidzone/first-screen";
import { playCreation, refusalMessage } from "./api";
import { approveCreation, copyFamilyLink, deleteCreation, stopSharing, watchCreation } from "./creation-actions";
import styles from "./kidzones.module.css";
import { Icon } from "./parts/icon";
import { createFeedbackForm, studentName, type Filter, type KidZonesState, type Load } from "./state";
import { openDialog, refocus } from "./window";

const STR_TITLE = "JIGs they made ";
const STR_LOADING = "Loading";
const STR_NONE = "When a student shows you a JIG, it appears here.";
const STR_FILTER = "Which JIGs to show";
const STR_EVERYONE = "Show everyone’s";
const STR_NOTHING_LEFT = "Nothing left here.";
const STR_GIVE_FEEDBACK = "Give feedback";
const STR_APPROVED = "✓ Approved to share";
const STR_COPY = "Copy link";
const STR_STOP = "Stop sharing";
const STR_RUN_OUT = "The family link has run out";
const STR_NEW_LINK = "Make a new link";
const STR_CHANGED = "Changed since you approved it, so the family link is closed";
const STR_APPROVE = "Approve to share";
const STR_PLAY_AND_APPROVE = "Play and approve";

const FILTERS: readonly { readonly filter: Filter; readonly label: string; readonly fits: (creation: ClassCreation) => boolean }[] = [
  { filter: "All", label: "All", fits: () => true },
  { filter: "ToApprove", label: "To approve", fits: (creation) => creation.state !== "approved" },
  { filter: "NoFeedback", label: "No feedback yet", fits: (creation) => creation.feedback.length === 0 },
];

export interface CreationsSectionProps {
  state: KidZonesState;
  classroom: Class;
}

export function CreationsSection(props: CreationsSectionProps): JSX.Element {
  const { state } = props;
  const count = (): string => {
    const creations = state.creations.signal();
    return creations.kind === "Ready" ? `(${creations.value.length})` : "";
  };
  return (
    <section class={styles["wide"]} aria-labelledby="creations-title">
      <div class={styles["heading"]}>
        <h2
          id="creations-title"
          tabindex={-1}
          ref={(element: HTMLElement) => {
            state.creationsHeading = element;
          }}
        >
          {STR_TITLE}
          <span>{count()}</span>
        </h2>
      </div>
      <Show when={state.creations.signal()} keyed>
        {(creations) => <Loaded {...props} creations={creations} />}
      </Show>
    </section>
  );
}

function Loaded(props: CreationsSectionProps & { creations: Load<readonly ClassCreation[]> }): JSX.Element {
  const { creations } = props;
  if (creations.kind === "Loading") return <progress aria-label={STR_LOADING} />;
  if (creations.kind === "Refused") return <p class={styles["note"]}>{refusalMessage(creations.refusal)}</p>;
  if (creations.value.length === 0) return <p class={styles["note"]}>{STR_NONE}</p>;
  return <CreationList state={props.state} classroom={props.classroom} creations={creations.value} />;
}

function CreationList(props: CreationsSectionProps & { creations: readonly ClassCreation[] }): JSX.Element {
  const { state, classroom, creations } = props;
  // A new object for every choice: buttons and list are drawn again.
  const shown = routedMemo(() => ({ filter: state.filter.signal(), student: state.onlyStudent.signal() }));
  return (
    <div>
      <Show when={emitted(shown)} keyed>
        {({ filter, student }) => {
          // The numbers are for the chosen student too.
          const theirs = creations.filter((creation) => student === undefined || creation.studentId === student);
          const list = theirs.filter((creation) => FILTERS.some((choice) => choice.filter === filter && choice.fits(creation)));
          // Legacy behavior: a student who was removed meanwhile has no name here
          // (frontend/apps/crates/entry/classroom/src/kidzones/creations.rs:373-382, PB-Q-classroom-kidzones-10).
          const emptyText = student !== undefined && theirs.length === 0 ? `${firstName(studentName(state, student))} hasn’t shown you a JIG yet.` : STR_NOTHING_LEFT;
          return (
            <div>
              <div class={styles["tools"]}>
                <div class={styles["filter"]} role="group" aria-label={STR_FILTER}>
                  <For each={FILTERS}>
                    {(choice) => (
                      <button
                        type="button"
                        aria-pressed={choice.filter === filter ? "true" : "false"}
                        ref={onCapture("click", () => {
                          state.filter.setNeq(choice.filter);
                          refocus(state.creationsHeading);
                        })}
                      >
                        {`${choice.label} (${theirs.filter(choice.fits).length})`}
                      </button>
                    )}
                  </For>
                </div>
                <Show when={student !== undefined}>
                  <button
                    class={styles["textButton"]}
                    type="button"
                    ref={onCapture("click", () => {
                      state.onlyStudent.set(undefined);
                      refocus(state.creationsHeading);
                    })}
                  >
                    {STR_EVERYONE}
                  </button>
                </Show>
              </div>
              <Show when={list.length > 0} fallback={<p class={styles["note"]}>{emptyText}</p>}>
                <ul class={styles["creations"]}>
                  <For each={list}>{(creation) => <Creation state={state} classroom={classroom} creation={creation} />}</For>
                </ul>
              </Show>
            </div>
          );
        }}
      </Show>
    </div>
  );
}

function Creation(props: CreationsSectionProps & { creation: ClassCreation }): JSX.Element {
  const { state, classroom, creation } = props;
  const { id } = classroom;
  const student = studentName(state, creation.studentId);
  const feedbackCount = creation.feedback.length;
  const button = (look: "button" | "textButton", label: string, run: () => void): JSX.Element => (
    <button class={styles[look]} type="button" aria-label={`${label}: ${creation.title} by ${student}`} disabled={state.busy.signal()} ref={onCapture("click", run)}>
      {label}
    </button>
  );
  const approve = (): void => approveCreation(state, id, creation);
  const giveFeedback = (): void => openDialog(state, { kind: "Feedback", classId: id, form: createFeedbackForm(creation, student) });
  const sharing = (): JSX.Element => {
    const token = creation.familyToken;
    if (token !== null) {
      return (
        <>
          <p class={styles["approved"]}>{STR_APPROVED}</p>
          <div class={styles["pair"]}>
            {button("textButton", STR_COPY, () => copyFamilyLink(state, token))}
            {button("textButton", STR_STOP, () => stopSharing(state, id, creation))}
          </div>
        </>
      );
    }
    if (classroom.archivedAt !== null) return undefined;
    // The link lasts a year.
    if (creation.state === "approved") {
      return (
        <>
          <p class={styles["dim"]}>{STR_RUN_OUT}</p>
          {button("textButton", STR_NEW_LINK, approve)}
        </>
      );
    }
    return (
      <>
        <Show when={creation.changed}>
          <p class={styles["changed"]}>{STR_CHANGED}</p>
        </Show>
        <ApproveButton state={state} creation={creation} draw={(label) => button("button", label, approve)} />
      </>
    );
  };
  const playUrl = async (client: Client): Promise<string | undefined> => {
    const play = await playCreation(client, id, creation.id);
    return play.ok ? play.value.url : undefined;
  };
  return (
    <li>
      <button
        class={styles["picture"]}
        type="button"
        aria-label={`Play ${creation.title} by ${student}`}
        disabled={state.busy.signal()}
        ref={onCapture("click", () => watchCreation(state, id, creation, false))}
      >
        <FirstScreen id={creation.id} kind={creation.kind} playUrl={playUrl} />
        <Icon name="fa-solid fa-play" class={styles["pictureIcon"]} />
      </button>
      <h3 dir="auto">{creation.title}</h3>
      <p class={styles["dim"]} dir="auto">
        {student}
      </p>
      {button("textButton", feedbackCount === 0 ? STR_GIVE_FEEDBACK : `Feedback (${feedbackCount})`, giveFeedback)}
      {sharing()}
      <button
        class={[styles["remove"], styles["danger"]]}
        type="button"
        aria-label={`Delete ${creation.title} by ${student}`}
        disabled={state.busy.signal()}
        ref={onCapture("click", () => deleteCreation(state, id, creation))}
      >
        <Icon name="fa-light fa-trash-can" />
      </button>
    </li>
  );
}

/** Approving starts with playing it, so the button says so. It is another button once the JIG was seen. */
function ApproveButton(props: { state: KidZonesState; creation: ClassCreation; draw: (label: string) => JSX.Element }): JSX.Element {
  const label = routedMemo(() => (props.state.seen.signal().has(props.creation.id) ? STR_APPROVE : STR_PLAY_AND_APPROVE));
  return (
    <Show when={emitted(label)} keyed>
      {(text) => props.draw(text)}
    </Show>
  );
}
