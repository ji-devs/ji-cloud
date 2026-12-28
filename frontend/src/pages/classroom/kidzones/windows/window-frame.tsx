// The one window of ClassMate, with its title, its X and what is in it
// (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:48-98).
//
// Consumers: kidzones. Cases: windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { routedOnSettled } from "../../../../lib/routed";
import { PlayerPopup } from "../../../../ui/player-popup/player-popup";
import styles from "../kidzones.module.css";
import { Icon } from "../parts/icon";
import { Toast } from "../parts/toast";
import type { KidZonesDialog, KidZonesState } from "../state";
import { closeDialog } from "../window";
import { CardsWindow } from "./cards-window";
import { CreateWindow } from "./create-window";
import { FeedbackWindow } from "./feedback-window";
import { GiveWindow } from "./give-window";
import { InstructionsWindow } from "./instructions-window";
import { LiveWindow } from "./live-window";
import { ManageWindow } from "./manage-window";
import { TourWindow } from "./tour-window";

const STR_CLOSE = "Close";

const TITLES: Readonly<Record<KidZonesDialog["kind"], string>> = {
  Tour: "Welcome to KidZone",
  Create: "Create a new KidZone",
  Live: "Your new KidZone is live",
  Cards: "Student cards",
  Manage: "Manage KidZone",
  Give: "Give a JIG to the class",
  Instructions: "Instructions for this JIG",
  Feedback: "Your feedback",
};

const isWide = (dialog: KidZonesDialog): boolean => dialog.kind === "Cards" || dialog.kind === "Give";

export interface WindowFrameProps {
  state: KidZonesState;
  /** Read once: another window is another frame. */
  dialog: KidZonesDialog;
}

export function WindowFrame(props: WindowFrameProps): JSX.Element {
  const { state, dialog } = props;
  let element: HTMLDialogElement | undefined;
  // Unlike lib/dialog openDialog: the X is a plain button of the dialog, and gets the focus.
  routedOnSettled(() => element?.showModal());
  const cancel = (event: Event): void => {
    event.preventDefault();
    // The player lies over the window.
    if (state.playing.get() !== undefined) state.playing.set(undefined);
    else closeDialog(state);
  };
  return (
    <dialog
      class={isWide(dialog) ? styles["wideDialog"] : undefined}
      aria-labelledby="dialog-title"
      ref={[
        (node: HTMLDialogElement) => {
          element = node;
        },
        // Escape
        onCapture("cancel", cancel, { passive: false }),
      ]}
    >
      <header>
        <h2 id="dialog-title">{TITLES[dialog.kind]}</h2>
        <button class={styles["close"]} type="button" aria-label={STR_CLOSE} ref={onCapture("click", () => closeDialog(state))}>
          <Icon name="fa-regular fa-xmark" />
        </button>
      </header>
      {contentOf(state, dialog)}
      <Show when={state.playing.signal()} keyed>
        {(jigId) => <PlayerPopup assetId={{ jigId }} onClose={() => state.playing.set(undefined)} />}
      </Show>
      <Toast state={state} />
    </dialog>
  );
}

function contentOf(state: KidZonesState, dialog: KidZonesDialog): JSX.Element {
  switch (dialog.kind) {
    case "Tour":
      return <TourWindow state={state} slide={dialog.slide} />;
    case "Create":
      return <CreateWindow state={state} form={dialog.form} />;
    case "Live":
      return <LiveWindow state={state} classroom={dialog.class} />;
    case "Cards":
      return <CardsWindow state={state} classroom={dialog.class} />;
    case "Manage":
      return <ManageWindow state={state} manage={dialog.manage} />;
    case "Give":
      return <GiveWindow state={state} picker={dialog.picker} />;
    case "Instructions":
      return <InstructionsWindow state={state} classId={dialog.classId} given={dialog.given} />;
    case "Feedback":
      return <FeedbackWindow state={state} classId={dialog.classId} form={dialog.form} />;
  }
}
