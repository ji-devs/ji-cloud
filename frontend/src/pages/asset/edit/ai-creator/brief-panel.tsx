// The brief beside the chat: what is known, what is missing, and the button that has the questions written
// (elements/src/entry/asset/ai-creator/brief.ts and frontend/apps/crates/entry/asset/edit/src/ai_creator/dom.rs:606-673).
// Consumer: chat-view.tsx. Cases: brief-panel.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, For, Show } from "solid-js";
import { emitted, routedMemo } from "../../../../lib/routed";
import { hostAttrs } from "../../../../ui/host";
import vars from "../edit/assess-review/ai-creator.module.css";
import { editBrief } from "./brief-edits";
import styles from "./brief-panel.module.css";
import { BriefRow } from "./brief-row";
import { briefRows, briefView } from "./brief-rows";
import { startBuild } from "./build";
import type { AiCreatorState, RowField } from "./state";

const STR_HINT = "Tap to edit";
const STR_CHECK = "✓ ";

export function BriefPanel(props: { readonly state: AiCreatorState }): JSX.Element {
  const { state } = props;
  const [editing, setEditing] = createSignal<RowField | undefined>(undefined);
  const view = routedMemo(() => briefView(state));
  const rows = routedMemo(() => briefRows(state.brief.signal(), state.tags.signal(), state.ages.signal()));
  // No row opens and none is saved while a turn is out: its answer would overwrite the edit.
  const isBusy = () => state.building.signal() || state.pending.signal();
  const save = (field: RowField, values: readonly string[]): void => {
    setEditing(undefined);
    editBrief(state, field, values);
  };
  const root = hostAttrs("AiCreatorBrief", styles["host"], () => ({ class: vars["vars"], "data-slot": "brief" }));
  return (
    <span {...root}>
      <header class={styles["header"]}>
        <h2 class={styles["heading"]}>{emitted(view)?.heading}</h2>
        <span class={styles["hint"]}>{STR_HINT}</span>
      </header>
      <div>
        <Show when={emitted(view)?.banner}>
          {(banner) => (
            <div data-testid="aiBoundary.briefBanner" class={[styles["banner"], banner().isComplete ? styles["ok"] : undefined]}>
              {banner().isComplete ? STR_CHECK : ""}
              {banner().text}
            </div>
          )}
        </Show>
        <Show when={emitted(view)?.note !== ""}>
          <div class={styles["note"]}>{emitted(view)?.note}</div>
        </Show>
      </div>
      <div data-shadow class={styles["rows"]}>
        <For each={emitted(rows)} keyed={false}>
          {(row) => (
            <BriefRow
              row={row()}
              isOpen={editing() === row().field}
              isBusy={isBusy()}
              onOpen={() => {
                if (!isBusy()) setEditing(row().field);
              }}
              onCancel={() => setEditing(undefined)}
              onSave={(values) => save(row().field, values)}
            />
          )}
        </For>
      </div>
      <footer class={styles["footer"]}>
        <button
          data-testid="aiBoundary.build"
          type="button"
          class={[styles["build"], emitted(view)?.isReady === true ? styles["ready"] : undefined]}
          disabled={emitted(view)?.isReady !== true || isBusy()}
          onClick={() => void startBuild(state)}
        >
          {emitted(view)?.buttonLabel}
        </button>
      </footer>
    </span>
  );
}
