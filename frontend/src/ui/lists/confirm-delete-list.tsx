// The warning shown before a word list is deleted.
//
// Owns: the modal-confirm of components/src/lists/{single,dual}/dom.rs and
// components/src/module/_groups/cards/edit/sidebar/step_1/dom.rs, which have the same texts.
// Consumers: ui/lists/single, ui/lists/dual, groups/cards/edit/sidebar/step-1.
import type { JSX } from "@solidjs/web";
import { ModalConfirm } from "../modal-confirm/modal-confirm";
import { OverlayHandle } from "../overlay/overlay-handle";

const STR_DELETE_TITLE = "Warning";
const STR_DELETE_CONTENT = "Are you sure you want to delete this list?";
const STR_DELETE_CONFIRM = "Yes, delete";
const STR_DELETE_CANCEL = "Don't delete";

export interface ConfirmDeleteListProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteList(props: ConfirmDeleteListProps): JSX.Element {
  return (
    <OverlayHandle>
      <ModalConfirm
        dangerous
        title={STR_DELETE_TITLE}
        content={STR_DELETE_CONTENT}
        cancelText={STR_DELETE_CANCEL}
        confirmText={STR_DELETE_CONFIRM}
        confirmIcon="core/menus/delete-white.svg"
        host={{ "data-testid": "cards.confirm" }}
        onCancel={() => props.onCancel()}
        onConfirm={() => props.onConfirm()}
      />
    </OverlayHandle>
  );
}
