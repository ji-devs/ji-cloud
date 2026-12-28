// The introduction for a teacher without a KidZone: three slides
// (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:28-45, 128-175, 578-619).
//
// Consumers: window-frame. Cases: windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Class } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import type { Mutable } from "../../../../lib/mutable";
import { emitted, routedMemo } from "../../../../lib/routed";
import { imageUrl } from "../../../../ui/kidzone/art";
import { cardsDocument } from "../../../../ui/kidzone/cards";
import { startCreate } from "../actions";
import classPicture from "../art/class.jpg?inline";
import createPicture from "../art/create.jpg?inline";
import styles from "../kidzones.module.css";
import { Icon } from "../parts/icon";
import type { KidZonesState } from "../state";

const STR_PREVIOUS = "Previous";
const STR_NEXT = "Next";
const STR_CREATE = "Create new KidZone";
const STR_SAMPLE_CARD = "A sample student card";

const STR_SLIDES = [
  {
    title: "Learning Through Creation",
    text: "Students learn best when they explore, make things and are fully engaged. KidZone is their own place to do that, and it takes your passion for Jewish teaching to a whole new dimension.",
  },
  {
    title: "A card for every student",
    text: "Add your students’ names and each one gets a card with a class code, a password and a QR code. Print the cards, cut them out and hand them round.",
  },
  {
    title: "See, play and give feedback",
    text: "The JIGs your students create appear in your KidZone. Play them, then leave a sticker and a comment.",
  },
];

const NIL_ID = "00000000-0000-0000-0000-000000000000";

/** Made up, for the introduction only. */
const SAMPLE_CLASS: Class = {
  id: NIL_ID,
  name: "Second grade Hebrew",
  code: 998855,
  ageRange: "sevenToNine",
  studentCount: 1,
  archivedAt: null,
  createdAt: "1970-01-01T00:00:00Z",
  modules: [],
  students: [{ id: NIL_ID, name: "Noa Barzilay", character: 2, password: "4821", cardToken: "sample" }],
};

export function TourWindow(props: { state: KidZonesState; slide: Mutable<number> }): JSX.Element {
  const { state, slide } = props;
  // Boxed: the first slide is 0.
  const shown = routedMemo(() => ({ at: slide.signal() }));
  const turn = (label: string, icon: string, by: number): JSX.Element => (
    <button class={styles["turn"]} type="button" aria-label={label} ref={onCapture("click", () => slide.set((slide.get() + by) % STR_SLIDES.length))}>
      <Icon name={icon} />
    </button>
  );
  return (
    <div class={styles["tour"]}>
      <div class={styles["slide"]}>
        {turn(STR_PREVIOUS, "fa-solid fa-angle-left", STR_SLIDES.length - 1)}
        <Show when={emitted(shown)} keyed>
          {({ at }) => <SlidePicture at={at} />}
        </Show>
        {turn(STR_NEXT, "fa-solid fa-angle-right", 1)}
      </div>
      <div class={styles["words"]} aria-live="polite">
        {/* All of them are there, so that the window is always as tall as the longest needs. */}
        <For each={STR_SLIDES}>
          {({ title, text }, at) => (
            <div style={{ visibility: slide.signal() === at() ? undefined : "hidden" }}>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          )}
        </For>
      </div>
      <small>{`${slide.signal() + 1} of ${STR_SLIDES.length}`}</small>
      <div class={styles["actions"]}>
        <button class={styles["button"]} type="button" ref={onCapture("click", () => startCreate(state))}>
          {STR_CREATE}
        </button>
      </div>
    </div>
  );
}

function SlidePicture(props: { at: number }): JSX.Element {
  if (props.at === 1) return <iframe class={styles["sampleCard"]} title={STR_SAMPLE_CARD} tabindex={-1} scrolling="no" srcdoc={cardsDocument(SAMPLE_CLASS, false)} />;
  return <img alt="" src={imageUrl(props.at === 0 ? createPicture : classPicture)} />;
}
