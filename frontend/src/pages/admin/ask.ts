// Asks a question about one user or school, then acts on the answer. Closing it any other way is a no.
//
// Consumers: upgrade-select, tier-select, actions-select, the schools. Cases: users/users.test.tsx.
import { handleCrash } from "../../lib/crash";
import { confirm, type ConfirmOptions } from "../../ui/confirm/confirm";

export function ask(question: ConfirmOptions, onAnswer: (isConfirmed: boolean) => void): void {
  confirm(question).then(onAnswer).then(undefined, handleCrash);
}
