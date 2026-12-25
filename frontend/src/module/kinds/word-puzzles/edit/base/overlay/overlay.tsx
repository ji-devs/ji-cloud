// The prompt before suggestions for a new topic, age or language replace the words.
//
// Owns: entry/module/word-puzzles/edit/src/base/overlay/{state,dom}.rs. Consumers: ../init.ts.
// Cases: ../sidebar/sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { ModalConfirm } from "../../../../../../ui/modal-confirm/modal-confirm";
import { STR_KEEP, STR_REPLACE, STR_REPLACE_CONTENT, STR_REPLACE_TITLE } from "../../strings";
import type { Base } from "../state";
import { resolvePending } from "../suggest";

export function Overlay(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <Show when={base.pending.signal() !== undefined}>
      <ModalConfirm
        title={STR_REPLACE_TITLE}
        content={STR_REPLACE_CONTENT}
        cancelText={STR_KEEP}
        confirmText={STR_REPLACE}
        onCancel={() => resolvePending(base, false)}
        onConfirm={() => resolvePending(base, true)}
      />
    </Show>
  );
}
