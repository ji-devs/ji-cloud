// Where students make their JIGs, in three steps: choose an activity, make it, and tell people what to do. A JIG has
// one activity, saved the same way as in the full studio (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:35-96).
//
// Owns: the frame around the steps, and the windows over them. Consumer: the student's page, for a studio of open-studio.ts.
// Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import { onCapture, onWindowCapture } from "../../../lib/listen";
import { routedOnCleanup } from "../../../lib/routed";
import { StudentJigPlayer } from "../../../ui/kidzone/student-jig-player";
import { Icon } from "../kidzone/icon";
import styles from "../kidzone/styles.module.css";
import { TopBar } from "../kidzone/top-bar";
import { back } from "./actions";
import { ChooseStep } from "./choose-step";
import { LeaveWindow } from "./leave-window";
import { MakeStep } from "./make-step";
import { PictureWindow } from "./pictures/picture-window";
import { SayStep } from "./say-step";
import { isBusy, leaveStudio, type Step, type Studio, type StudioWindow } from "./state";

const STR_MY_JIGS = "My JIGs";
const STR_BACK = "Back";
const STR_STEPS = "Steps";
const STR_CHOOSE = "Choose";
const STR_MAKE = "Make";
const STR_SAY = "Say it";

const STEPS: readonly (readonly [step: Step, label: string])[] = [
  ["Choose", STR_CHOOSE],
  ["Make", STR_MAKE],
  ["Say", STR_SAY],
];

export interface StudioPageProps {
  /** Read once: another studio is another page. */
  studio: Studio;
}

export function StudioPage(props: StudioPageProps): JSX.Element {
  const { studio } = props;
  // The browser asks before a refresh or a closed tab loses anything
  onWindowCapture(
    "beforeunload",
    (event) => {
      if (studio.changed.get()) event.preventDefault();
    },
    { passive: false },
  );
  routedOnCleanup(() => leaveStudio(studio));
  return (
    <main class={[styles["zone"], styles["studio"]]}>
      <TopBar>
        <button class={styles["pill"]} type="button" disabled={isBusy(studio)} ref={onCapture("click", () => back(studio))}>
          <Icon name="fa-solid fa-angle-left" />
          {studio.step.signal() === "Choose" ? STR_MY_JIGS : STR_BACK}
        </button>
        <ol class={styles["steps"]} aria-label={STR_STEPS}>
          <For each={STEPS}>
            {([step, label], index) => (
              <li aria-current={studio.step.signal() === step ? "step" : undefined}>
                <b>{index() + 1}</b>
                {label}
              </li>
            )}
          </For>
        </ol>
      </TopBar>
      <Switch>
        <Match when={studio.step.signal() === "Choose"}>
          <ChooseStep studio={studio} />
        </Match>
        <Match when={studio.step.signal() === "Make"}>
          <MakeStep studio={studio} />
        </Match>
        <Match when={studio.step.signal() === "Say"}>
          <SayStep studio={studio} />
        </Match>
      </Switch>
      <Show when={studio.window.signal()} keyed>
        {(shown) => windowOf(studio, shown)}
      </Show>
    </main>
  );
}

// Legacy behavior: a window is taken away without being closed, so the focus is lost
// (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:74, PB-Q-kids-studio-23).
function windowOf(studio: Studio, shown: StudioWindow): JSX.Element {
  switch (shown.type) {
    case "Leave":
      return <LeaveWindow studio={studio} />;
    case "Picture":
      return <PictureWindow studio={studio} picker={shown.picker} />;
    case "Play":
      return <StudentJigPlayer id={shown.id} playUrl={shown.play.url} onClose={() => studio.window.set(null)} />;
  }
}
