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
import { PageFailed } from "../../../ui/page-message/page-message";
import styles from "./jig-codes.module.css";
import { createJigCodesState, loadData, saveName, type JigCodesState } from "./state";

const STR_COLUMNS = ["Name", "Code", "Created", "Direction", "Scoring & Assessment"] as const;
const STR_EDIT = "Edit";
const STR_SAVE = "Save";
const STR_CANCEL = "Cancel";
const STR_NO_NAME = "No name";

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
      <Show when={state.jig.signal()} keyed>
        {(jig) => <AssetCard asset={{ jig }} />}
      </Show>
      <div class={styles["codes"]} data-slot="codes">
        <div class={styles["header"]} data-slot="header">
          <For each={STR_COLUMNS}>{(label, at) => <span class={[styles["cell"], at() === 0 ? undefined : styles["divided"]]}>{label}</span>}</For>
        </div>
        <For each={state.codes.signal() ?? []}>{(code) => <CodeRow state={state} code={code} />}</For>
      </div>
      <Show when={state.codes.signal() === null}>
        <Show when={state.hasFailed.signal()} fallback={<progress />}>
          <PageFailed onRetry={() => loadData(state)} />
        </Show>
      </Show>
    </div>
  );
}

/** The row opens the reports of the code, except its first cell, where the name is edited. */
function CodeRow(props: { state: JigCodesState; code: JigCodeResponse }): JSX.Element {
  const { state, code } = props;
  const route: Route = { Classroom: { Codes: { JigCodeSession: [state.jigId, code.index] } } };
  const direction = DIRECTION[code.settings.direction];
  const open = (event: MouseEvent): void => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    state.saveEdited.get()?.();
    goTo(route);
  };
  return (
    <a class={styles["code"]} data-slot="code" href={routeToString(route)} draggable={false} onClick={open}>
      <CodeName state={state} code={code} />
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

/** A click on the name or the pen edits it. Enter, the disk and a click on another row save it; Escape and the X do not. */
function CodeName(props: { state: JigCodesState; code: JigCodeResponse }): JSX.Element {
  const { state, code } = props;
  let savedName = code.name ?? "";
  const name = createMutable(savedName);
  const isEditing = createMutable(false);
  let input: HTMLInputElement | undefined;
  routedEffect(
    () => isEditing.signal(),
    (editing) => {
      if (editing) input?.focus();
      else input?.blur();
    },
  );
  const stop = (): void => {
    isEditing.set(false);
    state.saveEdited.set(null);
  };
  const save = (): void => {
    stop();
    const newName = name.get().trim();
    name.set(newName);
    if (newName === savedName) return;
    const oldName = savedName;
    savedName = newName;
    saveName(code.index, newName, () => {
      // Another name may have been given in the meantime.
      if (savedName !== newName) return;
      savedName = oldName;
      if (!isEditing.get()) name.set(oldName);
    });
  };
  const cancel = (): void => {
    stop();
    name.set(savedName);
  };
  const edit = (): void => {
    if (isEditing.get()) return;
    state.saveEdited.get()?.();
    isEditing.set(true);
    state.saveEdited.set(save);
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (!isEditing.get()) {
      if (event.key === "Enter" && event.target === input) edit();
    } else if (event.key === "Escape") cancel();
    else if (event.key === "Enter" && event.target === input && !event.isComposing) save();
  };
  // Not a click on the link that the row is.
  const keepInCell = (event: Event): void => {
    event.stopPropagation();
    event.preventDefault();
  };
  return (
    <div class={[styles["cell"], styles["name"]]} onClick={keepInCell} onKeyDown={onKeyDown}>
      <input
        data-shadow
        class={styles["nameInput"]}
        aria-label={STR_COLUMNS[0]}
        placeholder={STR_NO_NAME}
        ref={[
          (element: HTMLInputElement) => {
            input = element;
          },
          onCapture("input", () => name.set(input?.value ?? "")),
          onCapture("click", edit),
        ]}
        readonly={!isEditing.signal()}
        value={name.signal()}
      />
      <div class={styles["actions"]} data-slot="actions">
        <Show
          when={isEditing.signal()}
          fallback={<FaButton icon="fa-regular fa-pen-to-square" label={STR_EDIT} host={{ title: STR_EDIT, ref: onCapture("click", edit) }} />}
        >
          <FaButton icon="fa-regular fa-floppy-disk" label={STR_SAVE} host={{ title: STR_SAVE, ref: onCapture("click", save) }} />
          <FaButton icon="fa-regular fa-xmark" label={STR_CANCEL} host={{ title: STR_CANCEL, ref: onCapture("click", cancel) }} />
        </Show>
      </div>
    </div>
  );
}
