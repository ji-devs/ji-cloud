// What people who aren't admins see: a switch for every activity and for the other parts of the site that can be hidden
// (shared/rust/src/domain/visibility.rs).
//
// Consumers: pages/admin/router. Cases: visibility.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { AdminVisibilityItem, VisibilityItem } from "../../../contract/index";
import { MODULE_KIND_STR } from "../../../lib/module-kind";
import { InputSwitch } from "../../../ui/input-switch/input-switch";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../ui/module-kind/module-kind";
import { STR_FEATURES, type FeatureText } from "./names";
import { change, createVisibilityState, load, type VisibilityState } from "./state";
import styles from "./visibility.module.css";

const STR_TITLE = "Visibility";
const STR_INTRO = "Choose what teachers, students and visitors see. Admins always see everything, so you can try something before you show it.";
const STR_KEPT = "Hiding something only stops new uses of it. JIGs that already have it keep working. People see a change the next time they open or reload a page.";
const STR_LOADING = "Loading…";
const STR_ACTIVITIES = "Activities";
const STR_ACTIVITIES_ABOUT = "A hidden activity can’t be added to a JIG by teachers, students or the AI Creator.";
const STR_FEATURES_HEADING = "Features";
const STR_SHOWN = "Shown";
const STR_HIDDEN = "Hidden";
const STR_UNAVAILABLE = "Not set up on this site yet";

const textOf = (item: VisibilityItem): FeatureText | { readonly name: string; readonly about?: undefined } =>
  "module" in item ? { name: moduleKindText(STR_MODULE_DISPLAY_NAME, MODULE_KIND_STR[item.module]) ?? item.module } : STR_FEATURES[item.feature];

export function VisibilityPage(): JSX.Element {
  const state = createVisibilityState();
  load(state);
  const items = (kind: "module" | "feature"): readonly AdminVisibilityItem[] => (state.items.signal() ?? []).filter(({ item }) => kind in item);
  return (
    <div data-component="VisibilityPage" class={styles["main"]}>
      <header class={styles["header"]}>
        <h1 class={styles["title"]}>{STR_TITLE}</h1>
        <p class={styles["text"]}>{STR_INTRO}</p>
        <p class={styles["text"]}>{STR_KEPT}</p>
      </header>
      <Show
        when={state.items.signal() !== undefined}
        fallback={<p class={[styles["text"], state.loadError.signal() === undefined ? undefined : styles["error"]]}>{state.loadError.signal() ?? STR_LOADING}</p>}
      >
        <section class={styles["section"]}>
          <h2 class={styles["heading"]}>{STR_FEATURES_HEADING}</h2>
          <Items state={state} items={items("feature")} />
        </section>
        <section class={styles["section"]}>
          <h2 class={styles["heading"]}>{STR_ACTIVITIES}</h2>
          <p class={styles["text"]}>{STR_ACTIVITIES_ABOUT}</p>
          <Items state={state} items={items("module")} />
        </section>
      </Show>
    </div>
  );
}

function Items(props: { readonly state: VisibilityState; readonly items: readonly AdminVisibilityItem[] }): JSX.Element {
  return (
    <ul class={styles["list"]}>
      <For each={props.items} keyed={({ item }) => JSON.stringify(item)}>
        {(row) => {
          const text = (): ReturnType<typeof textOf> => textOf(row().item);
          const status = (): string => (row().isVisible ? STR_SHOWN : STR_HIDDEN);
          return (
            <li class={styles["row"]}>
              <div>
                <span class={styles["name"]}>{text().name}</span>
                <Show when={text().about}>
                  <p class={styles["about"]}>{text().about}</p>
                </Show>
              </div>
              <span class={[styles["status"], row().isVisible ? styles["shown"] : undefined]}>{row().isAvailable ? status() : STR_UNAVAILABLE}</span>
              <InputSwitch
                label={text().name}
                enabled={row().isVisible}
                disabled={!row().isAvailable || props.state.saving.signal()}
                onToggle={({ value }) => change(props.state, row().item, text().name, value)}
              />
            </li>
          );
        }}
      </For>
    </ul>
  );
}
