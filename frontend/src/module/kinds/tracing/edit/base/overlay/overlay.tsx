// Over the tracing editor: "Replace the items?", and the two dialogs of the languages.
//
// Owns: entry/module/tracing/edit/src/base/overlay/{dom,state}.rs. Consumers: ../../state.ts.
// Cases: overlay.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { ModalConfirm } from "../../../../../../ui/modal-confirm/modal-confirm";
import { STR_CANCEL, STR_REPLACE, STR_REPLACE_PREFIX, STR_REPLACE_SUFFIX, STR_REPLACE_TITLE } from "../../strings";
import { applySource } from "../actions";
import { addLanguage, setAlphabetHidden, uploadPictures } from "../alphabets";
import type { AddLanguageState, Base, ManageLanguagesState } from "../state";
import { TracingAddLanguage } from "./tracing-add-language";
import { TracingManageLanguages } from "./tracing-manage-languages";

export function TracingOverlay(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <span>
      <Show when={base.pending.signal()} keyed>
        {({ source, itemCount }) => (
          <ModalConfirm
            title={STR_REPLACE_TITLE}
            content={`${STR_REPLACE_PREFIX} ${itemCount} ${STR_REPLACE_SUFFIX}`}
            cancelText={STR_CANCEL}
            confirmText={STR_REPLACE}
            onCancel={() => base.pending.set(null)}
            onConfirm={() => applySource(base, source)}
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
      onAdd={(language) => void addLanguage(base, dialog, language)}
      onClose={() => base.dialog.set(null)}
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
