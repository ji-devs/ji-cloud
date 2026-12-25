// "Find your name": the students of a class (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:137-220).
// Consumers: kid-zone-page. Cases: kidzone.test.tsx.
//
// Legacy behavior: the search stays with the class although its box is drawn empty
// (frontend/apps/crates/entry/kids/src/kidzone/dom.rs:160-176, PB-Q-kids-kidzone-04).
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { trim } from "../../../lib/trim";
import { typedText } from "../../../ui/kidzone/typed-text";
import { Heading } from "./heading";
import { Icon } from "./icon";
import { Said } from "./said";
import styles from "./styles.module.css";
import { choose, show } from "./actions";
import { Portrait } from "./portrait";
import type { Door, KidZone } from "./state";
import { TopBar } from "./top-bar";

const STR_DIFFERENT_CODE = "Different code";
const STR_WELCOME = "Welcome!";
const STR_FIND = "Find your name";
const STR_SPOKEN = "Find your name and tap it.";
const STR_SEARCH = "Search";
const STR_NO_NAMES = "There are no names here yet. Ask your teacher.";
const STR_NOBODY = "No name like that. Try again or ask your teacher.";

/** Classes with more students than this get a search box. */
const SEARCH_FROM = 8;

export interface NamesScreenProps {
  /** Both read once. */
  zone: KidZone;
  door: Door;
}

export function NamesScreen(props: NamesScreenProps): JSX.Element {
  const { zone, door } = props;
  return (
    <main class={styles["zone"]}>
      <TopBar className={door.class.name}>
        <button class={styles["pill"]} type="button" ref={onCapture("click", () => show(zone, { kind: "Code" }))}>
          <Icon name="fa-solid fa-angle-left" />
          {STR_DIFFERENT_CODE}
        </button>
      </TopBar>
      <div class={styles["wide"]}>
        <div class={styles["welcome"]}>
          <Heading>{STR_WELCOME}</Heading>
          <Said words={() => STR_SPOKEN}>
            <p>{STR_FIND}</p>
          </Said>
          <Show when={door.class.students.length > SEARCH_FROM}>
            <label class={styles["search"]}>
              <input
                type="search"
                dir="auto"
                placeholder={STR_SEARCH}
                aria-label={STR_FIND}
                ref={(input) => onCapture("input", () => door.search.set(trim(typedText(input)).toLowerCase()))(input)}
              />
              <Icon name="fa-regular fa-magnifying-glass" />
            </label>
          </Show>
        </div>
        <NameList zone={zone} door={door} />
      </div>
    </main>
  );
}

function NameList(props: NamesScreenProps): JSX.Element {
  const { zone, door } = props;
  const { students } = door.class;
  const found = () => students.map((student, place) => ({ student, place })).filter(({ student }) => student.name.toLowerCase().includes(door.search.signal()));
  return (
    <Show
      when={found().length > 0}
      fallback={
        <p class={styles["nobody"]} role="status">
          {students.length === 0 ? STR_NO_NAMES : STR_NOBODY}
        </p>
      }
    >
      <ul class={styles["names"]}>
        <For each={found()}>
          {({ student, place }) => (
            <li>
              <button class={styles["student"]} type="button" ref={onCapture("click", () => choose(zone, door, student))}>
                <Portrait place={place} student={student} />
                <bdi>{student.name}</bdi>
              </button>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}
