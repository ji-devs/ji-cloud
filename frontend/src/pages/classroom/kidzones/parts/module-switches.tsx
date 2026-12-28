// The activities the students can create, without what an admin has hidden (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:543-576).
// Consumers: the create and Manage windows. Cases: ../windows/windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { ModuleKind } from "../../../../contract/index";
import { STUDENT_MODULES } from "../../../../lib/classmate";
import { onCapture } from "../../../../lib/listen";
import { routedEffect } from "../../../../lib/routed";
import { isFeatureVisible, isModuleVisible } from "../../../../lib/visibility";
import styles from "../kidzones.module.css";
import { moduleLabel } from "../names";

const STR_LEGEND = "What can they create?";

export interface ModuleSwitchesProps {
  modules: readonly ModuleKind[];
  onChangeModules: (modules: readonly ModuleKind[]) => void;
}

export function ModuleSwitches(props: ModuleSwitchesProps): JSX.Element {
  const switches = new Map<ModuleKind, HTMLInputElement>();
  // Boxed: a change that was refused goes back too.
  routedEffect(
    () => ({ modules: props.modules }),
    ({ modules }) => {
      for (const [kind, input] of switches) input.checked = modules.includes(kind);
    },
  );
  // What the switches show, which can be ahead of what is saved. A hidden activity stays as it is saved.
  const isChecked = (kind: ModuleKind): boolean => switches.get(kind)?.checked ?? props.modules.includes(kind);
  const change = (): void => props.onChangeModules(STUDENT_MODULES.filter(isChecked));
  // One that shows later than the others is as it is saved too.
  const add = (kind: ModuleKind, input: HTMLInputElement): void => {
    input.checked = untrack(() => props.modules).includes(kind);
    switches.set(kind, input);
  };
  return (
    <Show when={isFeatureVisible("kidsCreate")}>
      <fieldset class={styles["modules"]}>
        <legend>{STR_LEGEND}</legend>
        <div>
          <For each={STUDENT_MODULES.filter(isModuleVisible)}>
            {(kind) => (
              <label>
                <input type="checkbox" ref={[(element: HTMLInputElement) => add(kind, element), onCapture("change", change)]} />
                <span>{moduleLabel(kind)}</span>
              </label>
            )}
          </For>
        </div>
      </fieldset>
    </Show>
  );
}
