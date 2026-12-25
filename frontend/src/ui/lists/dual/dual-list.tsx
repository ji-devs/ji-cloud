// The two-column word list of the cards editor: cells of text, "Clear" and "Generate".
//
// Owns: components/src/lists/dual/dom.rs.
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
import { SidebarWidgetDualList } from "../sidebar-widget-dual-list";
import { SidebarWidgetDualListColumn } from "../sidebar-widget-dual-list-column";
import { SidebarWidgetDualListInput } from "../sidebar-widget-dual-list-input";
import { UploadButton } from "../upload/upload-button";
import { pasteList, uploadFile } from "./actions";
import { clearDualList, deriveDualList, isDualListValid, STR_CLEAR, STR_DONE, STR_NUM_WORDS, type ColumnSide, type DualListState } from "./state";

/** The row of the right column the error tooltip points at. */
const ERROR_ROW = 2;

export function DualList(props: { state: DualListState }): JSX.Element {
  const state = props.state;
  const valid = routedMemo(() => isDualListValid(state));

  // Legacy behavior: components/src/lists/dual/dom.rs:43-78 (PB-Q-_shared-chrome-51): the button is disabled exactly when
  // deriveDualList gives null, so the tooltip branch needs the disabled button to be bypassed.
  const done = (): void => {
    const list = deriveDualList(state);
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
    <>
      <SidebarWidgetDualList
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
        left={<Column state={state} side="left" />}
        right={<Column state={state} side="right" />}
      />
      <Show when={state.confirmClear.signal()}>
        <ConfirmDeleteList
          onCancel={() => state.confirmClear.setNeq(false)}
          onConfirm={() => {
            state.confirmClear.setNeq(false);
            clearDualList(state);
          }}
        />
      </Show>
    </>
  );
}

function Column(props: { state: DualListState; side: ColumnSide }): JSX.Element {
  const { state, side } = props;
  const column = side === "left" ? 0 : 1;
  const cells = side === "left" ? state.left : state.right;
  return (
    <SidebarWidgetDualListColumn side={side} header={state.callbacks.getHeader(side)} host={{ "data-slot": side }}>
      <For each={cells}>
        {(value, row) => (
          <SidebarWidgetDualListInput
            testId="cards.dualListInput"
            rows={state.opts.cellRows}
            value={state.isPlaceholder.signal() ? (state.callbacks.getPlaceholder(row(), column) ?? "") : value.signal()}
            constrain={state.callbacks.constrain}
            placeholder={state.isPlaceholder.signal()}
            onInput={(detail) => value.setNeq(detail.value)}
            host={{
              "data-last-child": row() === cells.length - 1 ? "" : undefined,
              ref: [onCapture("focus", () => state.isPlaceholder.setNeq(false)), onCapture("paste", (event) => pasteList(state, event, side, row()), { passive: false }), (element: HTMLElement) => {
                if (side === "right" && cells.indexOf(value) === ERROR_ROW) state.errorElement = element;
              }],
            }}
          />
        )}
      </For>
    </SidebarWidgetDualListColumn>
  );
}
