// The JIGs the student made (frontend/apps/crates/entry/kids/src/kidzone/home.rs:283-440).
// Consumers: home-screen. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For, Show } from "solid-js";
import type { Client, StudentJigState, StudentJigSummary } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { ActivityPicture } from "../../../ui/kidzone/activity-picture";
import { feedbackWords } from "../../../ui/kidzone/feedback";
import { FeedbackContents } from "../../../ui/kidzone/feedback-contents";
import { FirstScreen } from "../../../ui/kidzone/first-screen";
import { playJig } from "./api";
import { Icon } from "./icon";
import { Said } from "./said";
import styles from "./styles.module.css";
import { Swap } from "./swap";
import { changeMine, loadMade, makeNew, playMine, showTeacher } from "./home-actions";
import type { HomeScreenProps } from "./home-screen";
import { LoadFailed } from "./load-failed";

const STR_TITLE = "My JIGs";
const STR_SPOKEN_NONE = "You haven’t made a JIG yet. Tap Make a JIG to start.";
const STR_SPOKEN = "Here are the JIGs you made. Tap Make a JIG to make a new one.";
const STR_MAKE = "Make a JIG";
const STR_LOADING = "Loading";
const STR_NONE = "You haven’t made a JIG yet.";
const STR_NOT_FINISHED = "Not finished yet";
const STR_STATUS: Readonly<Record<StudentJigState, string>> = {
  draft: "Working on it",
  submitted: "Waiting for my teacher to approve",
  approved: "✓ Approved",
};
const STR_TEACHER_SAID = "What my teacher said";
const STR_GET_LINK = "Get my link";
const STR_PLAY = "Play";
const STR_CHANGE = "Change it";
const STR_FINISH = "Finish it";
const STR_SHOW_TEACHER = "Show my teacher";

export function MyJigs(props: HomeScreenProps): JSX.Element {
  const { zone, home } = props;
  const titleId = createUniqueId();
  const words = (): string => {
    const made = home.made.get();
    return made?.ok === true && made.value.jigs.length === 0 ? STR_SPOKEN_NONE : STR_SPOKEN;
  };
  const retry = (): void => {
    home.made.set(null);
    loadMade(zone, home);
  };
  return (
    <section class={styles["wide"]} aria-labelledby={titleId}>
      <div class={styles["section"]}>
        <Said words={words}>
          <h2 id={titleId}>{STR_TITLE}</h2>
        </Said>
        <Show when={home.made.signal()} keyed>
          {(made) =>
            made.ok && (
              <button class={styles["button"]} type="button" ref={onCapture("click", () => makeNew(zone, home, made.value))}>
                <Icon name="fa-solid fa-plus" />
                {STR_MAKE}
              </button>
            )
          }
        </Show>
      </div>
      <Swap value={home.made.signal()} fallback={<progress aria-label={STR_LOADING} />}>
        {(made) => {
          if (!made.ok) return <LoadFailed onRetry={retry} />;
          if (made.value.jigs.length === 0) return <p class={styles["message"]}>{STR_NONE}</p>;
          return (
            <ul class={styles["jigs"]}>
              <For each={made.value.jigs}>{(jig) => <MyJig zone={zone} home={home} jig={jig} />}</For>
            </ul>
          );
        }}
      </Swap>
    </section>
  );
}

/** The card in words, for reading aloud. */
function spoken(jig: StudentJigSummary, status: string): string {
  let words = `${jig.title}. ${status.replace(/^(✓ )+/, "")}.`;
  if (jig.feedback.length > 0) words += ` Your teacher said: ${jig.feedback.map(feedbackWords).join(". ")}.`;
  if (jig.familyToken !== null) words += " Tap Get my link to show it to your family.";
  return words;
}

function MyJig(props: HomeScreenProps & { readonly jig: StudentJigSummary }): JSX.Element {
  const { zone, home, jig } = props;
  const { id, familyToken } = jig;
  const status = jig.state === "draft" && !jig.complete ? STR_NOT_FINISHED : STR_STATUS[jig.state];
  const button = (label: string, isMain: boolean, run: () => void): JSX.Element => (
    <button class={styles[isMain ? "button" : "textButton"]} type="button" aria-label={`${label}: ${jig.title}`} disabled={zone.busy.signal()} ref={onCapture("click", run)}>
      {label}
    </button>
  );
  const change = (): void => changeMine(zone, home, id);
  const playUrl = async (client: Client): Promise<string | undefined> => {
    const play = await playJig(id, client);
    return play.ok ? play.value.url : undefined;
  };
  return (
    <li>
      <div class={[styles["picture"], styles["activity"]]}>
        {/* One that isn't finished has nothing to show, or not enough to open. */}
        {jig.complete ? <FirstScreen id={id} kind={jig.kind} playUrl={playUrl} /> : <ActivityPicture kind={jig.kind} />}
      </div>
      <h3 dir="auto">{jig.title}</h3>
      <Said words={() => spoken(jig, status)}>
        <p class={[styles["status"], jig.state === "approved" ? undefined : styles["new"]]}>{status}</p>
      </Said>
      <Show when={jig.feedback.length > 0}>
        <ul class={styles["feedback"]} aria-label={STR_TEACHER_SAID}>
          <For each={jig.feedback}>
            {(feedback) => (
              <li>
                <FeedbackContents feedback={feedback} />
              </li>
            )}
          </For>
        </ul>
      </Show>
      <Show when={familyToken} keyed>
        {(token) =>
          button(STR_GET_LINK, false, () => {
            home.copied.setNeq(false);
            home.window.set({ kind: "Link", token });
          })
        }
      </Show>
      <Show when={jig.complete} fallback={button(STR_FINISH, true, change)}>
        {button(STR_PLAY, true, () => playMine(zone, home, id))}
        {button(STR_CHANGE, false, change)}
      </Show>
      <Show when={jig.complete && jig.state === "draft"}>{button(STR_SHOW_TEACHER, false, () => showTeacher(zone, home, id))}</Show>
      <button class={styles["remove"]} type="button" aria-label={`Delete ${jig.title}`} ref={onCapture("click", () => home.window.set({ kind: "Delete", jig }))}>
        <Icon name="fa-regular fa-trash-can" />
      </button>
    </li>
  );
}
