// The one-column word list of the cards editor: rows of text, "Clear" and "Generate".
//
// Owns: components/src/lists/single/dom.rs.
// Consumers: groups/cards/edit/sidebar/step-1.
// Cases: lists.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { unwrapJi } from "../../../lib/crash";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { ButtonRect } from "../../button-rect/button-rect";
import { HebrewButtons } from "../../hebrew-buttons/hebrew-buttons";
import { ConfirmDeleteList } from "../confirm-delete-list";
import { SidebarWidgetSingleList } from "../sidebar-widget-single-list";
import { SidebarWidgetSingleListInput } from "../sidebar-widget-single-list-input";
import { UploadButton } from "../upload/upload-button";
import { pasteWords, uploadFile } from "./actions";
import { clearSingleList, deriveSingleList, isSingleListValid, STR_CLEAR, STR_DONE, STR_NUM_WORDS, type SingleListState } from "./state";

/** The row the error tooltip points at. */
const ERROR_ROW = 2;

export function SingleList(props: { state: SingleListState }): JSX.Element {
  // The state object is the same for the life of the component.
  const state = props.state;
  const valid = routedMemo(() => isSingleListValid(state));

  // Legacy behavior: components/src/lists/single/dom.rs:38-73 (PB-Q-_shared-chrome-51): the button is disabled exactly
  // when deriveSingleList gives null, so the tooltip branch needs the disabled button to be bypassed.
  const done = (): void => {
    const list = deriveSingleList(state);
    if (list !== null) {
      state.callbacks.replaceList(list);
      return;
    }
    state.callbacks.setTooltipError({
      target: unwrapJi(state.errorElement),
      body: STR_NUM_WORDS,
      onClose: () => state.callbacks.setTooltipError(null),
    });
  };

  return (
    <SidebarWidgetSingleList
      hebrewButtons={<HebrewButtons kind="full" host={{ "data-slot": "hebrew-buttons" }} />}
      upload={<UploadButton onFile={(file) => void uploadFile(state, file)} />}
      clear={
        <ButtonRect
          kind="text"
          color="blue"
          testId="cards.clearList"
          host={{ "data-slot": "clear", ref: onCapture("click", () => state.confirmClear.setNeq(true)) }}
        >
          {STR_CLEAR}
        </ButtonRect>
      }
      doneBtn={
        <ButtonRect
          disabled={emitted(valid) !== true}
          size="regular"
          testId="cards.generate"
          host={{ "data-slot": "done-btn", ref: onCapture("click", done) }}
        >
          {STR_DONE}
        </ButtonRect>
      }
    >
      <For each={state.list}>
        {(value, row) => (
          <SidebarWidgetSingleListInput
            testId="cards.singleListInput"
            value={state.isPlaceholder.signal() ? (state.callbacks.getPlaceholder(row()) ?? "") : value.signal()}
            constrain={state.callbacks.constrain}
            placeholder={state.isPlaceholder.signal()}
            onInput={(detail) => value.setNeq(detail.value)}
            host={{
              // The confirm dialog's holder is a further child, so the last row has a line under it while it is open.
              "data-last-child": row() === state.list.length - 1 && !state.confirmClear.signal() ? "" : undefined,
              ref: [onCapture("focus", () => state.isPlaceholder.setNeq(false)), onCapture("paste", (event) => pasteWords(state, event), { passive: false }), (element: HTMLElement) => {
                if (state.list.indexOf(value) === ERROR_ROW) state.errorElement = element;
              }],
            }}
          />
        )}
      </For>
      <Show when={state.confirmClear.signal()}>
        <ConfirmDeleteList
          onCancel={() => state.confirmClear.setNeq(false)}
          onConfirm={() => {
            state.confirmClear.setNeq(false);
            clearSingleList(state);
          }}
        />
      </Show>
    </SidebarWidgetSingleList>
  );
}
