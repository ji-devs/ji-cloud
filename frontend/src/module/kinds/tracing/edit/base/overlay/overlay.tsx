// Over the tracing editor: "Replace the items?", and the two dialogs of the languages.
//
// Owns: entry/module/tracing/edit/src/base/overlay/{dom,state}.rs. Consumers: ../../state.ts.
// Cases: overlay.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { ModalConfirm } from "../../../../../../ui/modal-confirm/modal-confirm";
import { STR_CANCEL, STR_KEEP_ONE, STR_KEEP_ONE_ITEM, STR_KEEP_ONE_ITEMS, STR_KEEP_ONE_PREFIX, STR_KEEP_ONE_SUFFIX, STR_KEEP_ONE_TITLE, STR_REPLACE, STR_REPLACE_PREFIX, STR_REPLACE_SUFFIX, STR_REPLACE_TITLE } from "../../strings";
import { applyPending } from "../actions";
import { addLanguage, removePicture, setAlphabetHidden, uploadPictures } from "../alphabets";
import type { AddLanguageState, Base, ManageLanguagesState, PendingChange } from "../state";
import { TracingAddLanguage } from "./tracing-add-language";
import { TracingManageLanguages } from "./tracing-manage-languages";

function questionOf(change: PendingChange): { readonly title: string; readonly content: string; readonly confirmText: string } {
  const { itemCount } = change;
  if ("source" in change) return { title: STR_REPLACE_TITLE, content: `${STR_REPLACE_PREFIX} ${itemCount} ${STR_REPLACE_SUFFIX}`, confirmText: STR_REPLACE };
  const items = itemCount === 1 ? STR_KEEP_ONE_ITEM : `${itemCount} ${STR_KEEP_ONE_ITEMS}`;
  return { title: STR_KEEP_ONE_TITLE, content: `${STR_KEEP_ONE_PREFIX} ${items} ${STR_KEEP_ONE_SUFFIX}`, confirmText: STR_KEEP_ONE };
}

export function TracingOverlay(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <span>
      <Show when={base.pending.signal()} keyed>
        {(change) => (
          <ModalConfirm
            {...questionOf(change)}
            cancelText={STR_CANCEL}
            onCancel={() => base.pending.set(null)}
            onConfirm={() => applyPending(base, change)}
          />
        )}
      </Show>
      <Show when={base.dialog.signal()} keyed>
        {(dialog) => (dialog.kind === "add" ? <AddLanguage base={base} dialog={dialog.add} /> : <ManageLanguages base={base} manage={dialog.manage} />)}
      </Show>
    </span>
  );
}

function AddLanguage(props: { readonly base: Base; readonly dialog: AddLanguageState }): JSX.Element {
  const { base, dialog } = untrack(() => ({ ...props }));
  return (
    <TracingAddLanguage
      pictures={dialog.pictures.signal()}
      uploading={dialog.uploading.signal()}
      saving={dialog.saving.signal()}
      error={dialog.error.signal() ?? ""}
      onPictures={(files) => void uploadPictures(dialog, files)}
      onRemovePicture={(index) => removePicture(dialog, index)}
      onAdd={(language) => void addLanguage(base, dialog, language)}
      onClose={() => {
        // While it is saved, its answer is still to come.
        if (!dialog.saving.get()) base.dialog.set(null);
      }}
    />
  );
}

function ManageLanguages(props: { readonly base: Base; readonly manage: ManageLanguagesState }): JSX.Element {
  const { base, manage } = untrack(() => ({ ...props }));
  return (
    <TracingManageLanguages
      alphabets={manage.list.signal()}
      error={manage.error.signal() ?? ""}
      onHide={(id, isHidden) => void setAlphabetHidden(base, manage, id, isHidden)}
      onClose={() => base.dialog.set(null)}
    />
  );
}
