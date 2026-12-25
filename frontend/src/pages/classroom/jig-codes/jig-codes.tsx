// The student codes of one JIG, whose names can be edited
// (frontend/apps/crates/entry/classroom/src/codes/jig_codes/dom.rs).
//
// Consumers: pages/classroom/codes. Cases: jig-codes.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { JigCodeResponse, JigId, Route } from "../../../contract/index";
import { yearMonthDay } from "../../../lib/date-formatters";
import { onCapture } from "../../../lib/listen";
import { createMutable } from "../../../lib/mutable";
import { routedEffect } from "../../../lib/routed";
import { goTo, jigCodeToString, routeToString } from "../../../lib/routes";
import { AssetCard } from "../../../ui/asset-card/asset-card";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import styles from "./jig-codes.module.css";
import { createJigCodesState, loadData, saveName } from "./state";

const STR_COLUMNS = ["Name", "Code", "Created", "Direction", "Scoring & Assessment"] as const;
const STR_EDIT = "Edit";
const STR_SAVE = "Save";
const STR_CANCEL = "Cancel";

const DIRECTION = {
  ltr: { title: "Left to right", icon: "fa-light fa-right" },
  rtl: { title: "Right to left", icon: "fa-light fa-left" },
} as const;

export interface JigCodesProps {
  /** Read once. */
  jigId: JigId;
}

export function JigCodes(props: JigCodesProps): JSX.Element {
  const state = createJigCodesState(props.jigId);
  loadData(state);
  return (
    <div class={styles["host"]} data-component="JigCodes">
      {/* Legacy behavior: this bundle does not define the element of the ages, so the card has an empty box in their place and
          still asks for the metadata (elements/src/_bundles/classroom/imports.ts:1, PB-Q-classroom-38). */}
      <Show when={state.jig.signal()} keyed>
        {(jig) => <AssetCard asset={{ jig }} emptyAges />}
      </Show>
      <div class={styles["codes"]} data-slot="codes">
        <div class={styles["header"]} data-slot="header">
          <For each={STR_COLUMNS}>{(label, at) => <span class={[styles["cell"], at() === 0 ? undefined : styles["divided"]]}>{label}</span>}</For>
        </div>
        <For each={state.codes.signal()}>{(code) => <CodeRow jigId={state.jigId} code={code} />}</For>
      </div>
    </div>
  );
}

// Legacy behavior: the whole row is a link, except while its name is edited (codes/jig_codes/dom.rs:71-83,
// PB-Q-classroom-08), and no key saves or cancels (PB-Q-classroom-09).
function CodeRow(props: { jigId: JigId; code: JigCodeResponse }): JSX.Element {
  const { jigId, code } = props;
  const route: Route = { Classroom: { Codes: { JigCodeSession: [jigId, code.index] } } };
  const direction = DIRECTION[code.settings.direction];
  const editing = createMutable(false);
  const open = (event: Event): void => {
    event.preventDefault();
    if (!editing.get()) goTo(route);
  };
  return (
    <a class={styles["code"]} data-slot="code" href={routeToString(route)} onClick={open}>
      <CodeName code={code} editing={editing} />
      <span class={[styles["cell"], styles["divided"]]}>{jigCodeToString(code.index)}</span>
      <span class={[styles["cell"], styles["divided"], styles["createdAt"]]}>{yearMonthDay(code.created_at)}</span>
      <span class={[styles["cell"], styles["divided"]]} title={direction.title}>
        <FaIcon icon={direction.icon} />
      </span>
      <span class={[styles["cell"], styles["divided"]]}>
        <Show when={code.settings.scoring}>
          <FaIcon icon="fa-solid fa-check" />
        </Show>
      </span>
    </a>
  );
}

function CodeName(props: { code: JigCodeResponse; editing: ReturnType<typeof createMutable<boolean>> }): JSX.Element {
  const { code, editing } = props;
  let savedName = code.name ?? "";
  const name = createMutable(savedName);
  let input: HTMLInputElement | undefined;
  routedEffect(
    () => editing.signal(),
    (isEditing) => {
      if (isEditing) input?.focus();
      else input?.blur();
    },
  );
  // Legacy behavior: the new name stays when it could not be saved (codes/jig_codes/dom.rs:110-114, PB-Q-classroom-07).
  const save = (): void => {
    editing.set(false);
    savedName = name.get();
    saveName(code.index, savedName);
  };
  const cancel = (): void => {
    editing.set(false);
    name.set(savedName);
  };
  const keepInActions = (event: Event): void => {
    event.stopPropagation();
    event.preventDefault();
  };
  return (
    <div class={[styles["cell"], styles["name"]]}>
      <input
        data-shadow
        class={styles["nameInput"]}
        ref={[
          (element: HTMLInputElement) => {
            input = element;
          },
          onCapture("input", () => name.set(input?.value ?? "")),
        ]}
        readonly={!editing.signal()}
        value={name.signal()}
      />
      <div class={styles["actions"]} data-slot="actions" onClick={keepInActions}>
        <Show
          when={editing.signal()}
          fallback={<FaButton icon="fa-regular fa-pen-to-square" host={{ title: STR_EDIT, ref: onCapture("click", () => editing.set(true)) }} />}
        >
          <FaButton icon="fa-regular fa-floppy-disk" host={{ title: STR_SAVE, ref: onCapture("click", save) }} />
          <FaButton icon="fa-regular fa-xmark" host={{ title: STR_CANCEL, ref: onCapture("click", cancel) }} />
        </Show>
      </div>
    </div>
  );
}
