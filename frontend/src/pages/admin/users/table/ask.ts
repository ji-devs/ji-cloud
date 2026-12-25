// Asks a question about one user, then acts on the answer (the spawn_local around confirm::Confirm in users/table/dom.rs).
//
// Consumers: upgrade-select, tier-select, actions-select. Cases: ../users.test.tsx.
import { handleCrash } from "../../../../lib/crash";
import { confirm, type ConfirmOptions } from "../../../../ui/confirm/confirm";

/** Legacy behavior: Escape closes the question without an answer, so nothing more happens (components/src/confirm/mod.rs:51-103, PB-Q-admin-people-26). */
export function ask(question: ConfirmOptions, onAnswer: (isConfirmed: boolean) => void): void {
  Promise.resolve()
    .then(() => confirm(question))
    .then(onAnswer)
    .then(undefined, handleCrash);
}
