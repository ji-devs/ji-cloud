// Choosing an activity (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:95-127,333-347).
//
// Consumer: studio.tsx. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { ModuleKind } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { ActivityPicture } from "../../../ui/kidzone/activity-picture";
import { Heading } from "../kidzone/heading";
import { Said } from "../kidzone/said";
import styles from "../kidzone/styles.module.css";
import { choose, displayName } from "./actions";
import { ErrorLine } from "./error-line";
import type { Studio } from "./state";

const STR_TITLE = "What do you want to make?";

const STR_WHAT_IT_IS: Readonly<Partial<Record<ModuleKind, string>>> = {
  Flashcards: "Turn a card to see the other side",
  Matching: "Put pairs together",
  Memory: "Find two cards that go together",
  CardQuiz: "Pick the right answer",
  Poster: "A picture that talks",
  TappingBoard: "Tap the picture and listen",
  FindAnswer: "Ask a question about a picture",
  DragDrop: "Move things to the right place",
  WordPuzzles: "Word search and crossword",
  Tracing: "Trace letters and shapes",
};

const whatItIs = (kind: ModuleKind): string => STR_WHAT_IT_IS[kind] ?? "";

export function ChooseStep(props: { studio: Studio }): JSX.Element {
  const { studio } = props;
  const spoken = (): string => `${STR_TITLE} ${studio.modules.map((kind) => `${displayName(kind)}: ${whatItIs(kind)}.`).join(" ")}`;
  return (
    <section class={styles["wide"]}>
      <Said words={spoken}>
        <Heading>{STR_TITLE}</Heading>
      </Said>
      <ErrorLine studio={studio} />
      <ul class={styles["activities"]}>
        <For each={studio.modules}>
          {(kind) => (
            <li>
              <button type="button" ref={onCapture("click", () => choose(studio, kind))}>
                <ActivityPicture kind={kind} />
                <strong>{displayName(kind)}</strong>
                <span>{whatItIs(kind)}</span>
              </button>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
