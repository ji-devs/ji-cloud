// The teacher's KidZones, with a search and the archived ones apart
// (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:154-298).
//
// Consumers: kidzones. Cases: kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import type { ClassSummary } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { mascotUrl } from "../../../ui/kidzone/art";
import { trim } from "../../../lib/trim";
import { typedText } from "../../../ui/kidzone/typed-text";
import { startCreate } from "./actions";
import { ClassCard } from "./class-card";
import styles from "./kidzones.module.css";
import { BackLink } from "./parts/back-link";
import { Icon } from "./parts/icon";
import { RefusalNote } from "./parts/refusal-note";
import type { KidZonesState, Load } from "./state";

const STR_BACK = "Back to ClassMate";
const STR_TITLE = "KidZones";
const STR_NEW = "New KidZone";
const STR_LOADING = "Loading";
const STR_FILTER = "Which KidZones to show";
const STR_CURRENT = "Current";
const STR_SEARCH = "Search";
const STR_SEARCH_LABEL = "Search KidZones";
const STR_NONE_YET = "No KidZones yet. Press New KidZone to create your first class.";
const STR_NONE_HERE = "No KidZones here.";
const STR_NO_MATCH = "No KidZone matches your search.";

export function ClassList(props: { state: KidZonesState }): JSX.Element {
  const { state } = props;
  // A click anywhere closes an open menu; the menu and its dots see to themselves.
  const closeMenu = ({ target }: Event): void => {
    if (!(target instanceof Element) || target.closest("[data-class-menu]") === null) state.menu.setNeq(undefined);
  };
  return (
    <div ref={onCapture("click", closeMenu)}>
      <div class={styles["band"]}>
        <div class={styles["wide"]}>
          <BackLink route="Home" label={STR_BACK} />
          <div class={styles["title"]}>
            <img class={styles["mascot"]} alt="" src={mascotUrl()} />
            <h1>{STR_TITLE}</h1>
            <button
              class={styles["new"]}
              type="button"
              style={{ display: state.classes.signal().kind === "Refused" ? "none" : undefined }}
              ref={onCapture("click", () => startCreate(state))}
            >
              <Icon name="fa-solid fa-plus" class={styles["newIcon"]} />
              {STR_NEW}
            </button>
          </div>
        </div>
      </div>
      <div class={styles["wide"]}>
        <Show when={state.classes.signal()} keyed>
          {(classes) => <Loaded state={state} classes={classes} />}
        </Show>
      </div>
    </div>
  );
}

function Loaded(props: { state: KidZonesState; classes: Load<readonly ClassSummary[]> }): JSX.Element {
  const { state, classes } = props;
  if (classes.kind === "Loading") return <progress aria-label={STR_LOADING} />;
  if (classes.kind === "Refused") return <RefusalNote state={state} refusal={classes.refusal} />;
  return <Classes state={state} classes={classes.value} />;
}

// Drawn again after every load; the words of the search stay.
function Classes(props: { state: KidZonesState; classes: readonly ClassSummary[] }): JSX.Element {
  const { state, classes } = props;
  const archived = classes.filter((classroom) => classroom.archivedAt !== null).length;
  // A new list for each letter: the cards are drawn again.
  const shown = routedMemo(() => {
    const search = trim(state.search.signal()).toLowerCase();
    const isArchived = state.showArchived.signal();
    return classes.filter((classroom) => (classroom.archivedAt !== null) === isArchived && classroom.name.toLowerCase().includes(search));
  });
  const emptyText = (): string => {
    if (classes.length === 0) return STR_NONE_YET;
    return trim(state.search.signal()) === "" ? STR_NONE_HERE : STR_NO_MATCH;
  };
  const filter = (value: boolean, label: string): JSX.Element => (
    <button type="button" aria-pressed={state.showArchived.signal() === value ? "true" : "false"} ref={onCapture("click", () => state.showArchived.setNeq(value))}>
      {label}
    </button>
  );
  let input: HTMLInputElement | undefined;
  return (
    <div>
      <div class={styles["tools"]}>
        <Show when={archived > 0}>
          <div class={styles["filter"]} role="group" aria-label={STR_FILTER}>
            {filter(false, STR_CURRENT)}
            {filter(true, `Archived (${archived})`)}
          </div>
        </Show>
        <label class={styles["search"]}>
          <input
            type="search"
            placeholder={STR_SEARCH}
            aria-label={STR_SEARCH_LABEL}
            ref={[
              (element: HTMLInputElement) => {
                input = element;
                element.value = state.search.get();
              },
              onCapture("input", () => state.search.setNeq(typedText(input))),
            ]}
          />
          <Icon name="fa-regular fa-magnifying-glass" />
        </label>
      </div>
      <Show when={emitted(shown)} keyed>
        {(list) => (
          <Switch>
            <Match when={list.length === 0}>
              <div class={styles["empty"]}>
                <p>{emptyText()}</p>
              </div>
            </Match>
            <Match when={list.length > 0}>
              <div class={styles["zones"]}>
                <For each={list}>{(classroom) => <ClassCard state={state} classroom={classroom} />}</For>
              </div>
            </Match>
          </Switch>
        )}
      </Show>
    </div>
  );
}
