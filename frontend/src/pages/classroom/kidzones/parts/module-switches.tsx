// The activities the students can create (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:543-576).
// Consumers: the create and Manage windows. Cases: ../windows/windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { ModuleKind } from "../../../../contract/index";
import { STUDENT_MODULES } from "../../../../lib/classmate";
import { onCapture } from "../../../../lib/listen";
import { routedEffect } from "../../../../lib/routed";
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
  // What the switches show, which can be ahead of what is saved.
  const change = (): void => props.onChangeModules(STUDENT_MODULES.filter((kind) => switches.get(kind)?.checked === true));
  return (
    <fieldset class={styles["modules"]}>
      <legend>{STR_LEGEND}</legend>
      <div>
        <For each={STUDENT_MODULES}>
          {(kind) => (
            <label>
              <input type="checkbox" ref={[(element: HTMLInputElement) => { switches.set(kind, element); }, onCapture("change", change)]} />
              <span>{moduleLabel(kind)}</span>
            </label>
          )}
        </For>
      </div>
    </fieldset>
  );
}
