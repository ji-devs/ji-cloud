// Undo, redo and Preview at the top right of a module editor, and the undo and redo keys.
//
// Owns: components/src/module/_common/edit/header/controller/dom.rs and elements/src/module/_common/edit/widgets/header-controller.ts.
// The keys work in the whole window while the controller is on the page, but not in a text field, where the browser undoes
// the typing. Control or Command counts on every platform, and so do both ways to redo.
// Consumers: entry/base/regular.tsx. Cases: controller.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { onWindowCapture } from "../../../../../lib/listen";
import { keyEventFromDom } from "../../../../../lib/keyboard";
import { ButtonEmpty } from "../../../../../ui/button-empty/button-empty";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import type { HistoryState } from "../../history/state";
import styles from "./controller.module.css";

const STR_PREVIEW = "Preview";

const ICONS = "module/_common/edit/header";

const TEXTLESS_INPUTS: ReadonlySet<string> = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]);

function isTextField(target: EventTarget | undefined): boolean {
  if (target instanceof HTMLInputElement) return !TEXTLESS_INPUTS.has(target.type);
  return target instanceof HTMLTextAreaElement || (target instanceof HTMLElement && target.isContentEditable);
}

export interface ControllerProps<T> {
  /** Read once. */
  readonly history: HistoryState<T>;
  readonly onPreview: () => void;
  readonly host?: HostProps | undefined;
}

export function Controller<T>(props: ControllerProps<T>): JSX.Element {
  const history = untrack(() => props.history);

  onWindowCapture("keydown", (event) => {
    const { key, ctrl_cmd: ctrl, shift } = keyEventFromDom(event);
    if (typeof key === "string" || !ctrl || isTextField(event.composedPath()[0])) return;
    const letter = key.Other.toUpperCase();
    if (!shift && letter === "Z") history.undo();
    else if (letter === "Z" || letter === "Y") history.redo();
  });

  const root = hostAttrs("ModuleHeaderController", styles["host"], () => props.host);
  return (
    <span {...root}>
      <section class={styles["section"]}>
        <div class={styles["arrows"]}>
          <ButtonEmpty
            host={{
              class: styles["arrow"],
              "data-testid": "moduleEditor.undo",
              onClick: () => {
                if (history.undoable()) history.undo();
              },
            }}
          >
            <ImgUi path={`${ICONS}/${history.undoable() ? "undo" : "undo-disabled"}.svg`} />
          </ButtonEmpty>
          <ButtonEmpty
            host={{
              class: styles["arrow"],
              "data-testid": "moduleEditor.redo",
              onClick: () => {
                if (history.redoable()) history.redo();
              },
            }}
          >
            <ImgUi path={`${ICONS}/${history.redoable() ? "redo" : "redo-disabled"}.svg`} />
          </ButtonEmpty>
        </div>
        <div class={styles["divider"]} />
        <div class={styles["preview"]} data-testid="moduleEditor.preview" onClick={() => props.onPreview()}>
          <ImgUi path={`${ICONS}/play.svg`} />
          <div class={styles["previewLabel"]}>{STR_PREVIEW}</div>
        </div>
      </section>
    </span>
  );
}
