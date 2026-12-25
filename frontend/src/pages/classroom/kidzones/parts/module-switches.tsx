// The activities the students can create (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:543-576).
// Consumers: the create and Manage windows. Cases: ../windows/windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { ModuleKind } from "../../../../contract/index";
import { STUDENT_MODULES } from "../../../../lib/classmate";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import styles from "../kidzones.module.css";
import { moduleLabel } from "../names";

const STR_LEGEND = "What can they create?";

export interface ModuleSwitchesProps {
  modules: readonly ModuleKind[];
  onChangeModules: (modules: readonly ModuleKind[]) => void;
}

export function ModuleSwitches(props: ModuleSwitchesProps): JSX.Element {
  // The switches are drawn again for every change, also of one of them.
  const shown = routedMemo(() => ({ modules: props.modules }));
  return (
    <fieldset class={styles["modules"]}>
      <legend>{STR_LEGEND}</legend>
      <Show when={emitted(shown)} keyed>
        {({ modules }) => (
          <div>
            <For each={STUDENT_MODULES}>{(kind) => <ModuleSwitch kind={kind} modules={modules} onChangeModules={props.onChangeModules} />}</For>
          </div>
        )}
      </Show>
    </fieldset>
  );
}

function ModuleSwitch(props: ModuleSwitchesProps & { kind: ModuleKind }): JSX.Element {
  const { kind, modules } = props;
  let input: HTMLInputElement | undefined;
  const change = (): void => {
    const isOn = input?.checked === true;
    props.onChangeModules(STUDENT_MODULES.filter((other) => (other === kind ? isOn : modules.includes(other))));
  };
  return (
    <label>
      <input
        type="checkbox"
        ref={[
          (element: HTMLInputElement) => {
            input = element;
            element.checked = modules.includes(kind);
          },
          onCapture("change", change),
        ]}
      />
      <span>{moduleLabel(kind)}</span>
    </label>
  );
}
