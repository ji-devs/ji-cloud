// What a family link opens, at /kids/family#<token>: one JIG and the first name of whoever made it. For anyone who has
// the link, with nobody signed in (frontend/apps/crates/entry/kids/src/kidzone/family.rs).
// Consumers: pages/kids/router. Cases: family-page.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { FamilyJig, FamilyToken } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { uuidTryParse } from "../../../lib/routes";
import { mascotUrl } from "../../../ui/kidzone/art";
import { StudentJigPlayer } from "../../../ui/kidzone/student-jig-player";
import { openFamilyLink } from "./api";
import { Icon } from "./icon";
import { ListenButton } from "./listen-button";
import { Logo } from "./logo";
import { spawn } from "./spawn";
import styles from "./styles.module.css";

const STR_LOADING = "Loading";
const STR_MADE = " made a JIG for you";
const STR_PLAY = "Play";
const STR_CLOSED = "This link isn’t open any more";
const STR_CLOSED_TEXT = "Ask for a new link from whoever sent it to you.";
const STR_FAILED = "That didn’t work";
const STR_FAILED_TEXT = "Check the internet and try again.";
const STR_TRY_AGAIN = "Try again";

type View =
  | { readonly kind: "Loading" }
  | { readonly kind: "Ready"; readonly jig: FamilyJig }
  /** Never worked, ran out, or closed by the teacher or student */
  | { readonly kind: "Closed" }
  | { readonly kind: "Failed" };

/**
 * The token stays in the address, so that refreshing the page and saving the link work. It comes after the hash, which
 * browsers don't send, and nothing on this page measures visits.
 */
function tokenInAddress(): FamilyToken | undefined {
  const { hash } = window.location;
  return hash.startsWith("#") ? uuidTryParse(hash.slice(1)) : undefined;
}

export function FamilyPage(): JSX.Element {
  const token = tokenInAddress();
  const view = createMutable<View>({ kind: "Loading" });
  const playing = createMutable<FamilyJig | null>(null);
  // Asks again before every play: the link may have been closed, and its pass doesn't last.
  const load = (thenPlay: boolean): void =>
    spawn(async () => {
      const answer = token === undefined ? undefined : await openFamilyLink(token);
      if (answer?.ok === true) {
        if (thenPlay) playing.set(answer.value);
        view.set({ kind: "Ready", jig: answer.value });
      } else {
        view.set({ kind: answer === undefined || answer.error === "Wrong" ? "Closed" : "Failed" });
      }
    });
  load(false);
  return (
    <div class={styles["host"]}>
      <Show when={view.signal()} keyed>
        {(shown) => (
          <main class={[styles["start"], styles["family"]]}>
            <Logo />
            <ViewContents view={shown} onLoad={load} />
          </main>
        )}
      </Show>
      <Show when={playing.signal()} keyed>
        {(jig) => <StudentJigPlayer id={jig.id} playUrl={jig.playUrl} onClose={() => playing.set(null)} />}
      </Show>
    </div>
  );
}

function ViewContents(props: { /** Read once. */ readonly view: View; readonly onLoad: (thenPlay: boolean) => void }): JSX.Element {
  const { view } = props;
  const button = (icon: string, label: string, thenPlay: boolean): JSX.Element => (
    <button class={styles["button"]} type="button" ref={onCapture("click", () => props.onLoad(thenPlay))}>
      <Icon name={icon} />
      {label}
    </button>
  );
  switch (view.kind) {
    case "Loading":
      return <progress aria-label={STR_LOADING} />;
    case "Ready":
      return (
        <>
          <img alt="" src={mascotUrl()} />
          <h1>
            <bdi>{view.jig.firstName}</bdi>
            {STR_MADE}
          </h1>
          <p class={styles["name"]} dir="auto">
            {view.jig.title}
          </p>
          {/* An empty text has its box too. */}
          {typeof view.jig.instructions?.text === "string" && (
            <p class={styles["instructions"]} dir="auto">
              {view.jig.instructions.text}
            </p>
          )}
          <Show when={view.jig.instructions?.audio} keyed>
            {(audio) => <ListenButton audio={audio} />}
          </Show>
          {button("fa-solid fa-play", STR_PLAY, true)}
        </>
      );
    case "Closed":
      return (
        <>
          <img alt="" src={mascotUrl()} />
          <h1>{STR_CLOSED}</h1>
          <p>{STR_CLOSED_TEXT}</p>
        </>
      );
    case "Failed":
      return (
        <>
          <h1>{STR_FAILED}</h1>
          <p>{STR_FAILED_TEXT}</p>
          {button("fa-solid fa-arrow-rotate-right", STR_TRY_AGAIN, false)}
        </>
      );
  }
}
