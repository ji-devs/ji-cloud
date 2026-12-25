// What the community pages do when a request fails: a page that can't load offers to try again, and anything one does on a
// page says that it didn't work.
//
// Owns: orFail, loading, acting, pageFailure. Consumers: every loader of the community pages; the router shows the
// failure. Cases: router.test.tsx, paged-list.test.ts.
import type { Result } from "../../contract/index";
import type { LoaderTask } from "../../lib/async-loader";
import { rethrowIfCrash } from "../../lib/crash";
import { createMutable, type Mutable } from "../../lib/mutable";
import { error as toastError } from "../../ui/toasts/toasts";

const STR_FAILED = "That didn’t work. Please check your connection and try again.";

class RequestFailed extends Error {}

/** Whether the page on screen could not load. */
export const pageFailure: Mutable<boolean> = createMutable(false);

/** The value of an answer. A failed request ends the task, inside `loading` or `acting`. */
export function orFail<T>(answer: Result<T, unknown>): T {
  if (answer.ok) return answer.value;
  throw new RequestFailed();
}

/** Says that something the user did has not worked. */
export function sayFailed(): void {
  toastError(STR_FAILED);
}

function catching(task: LoaderTask, onFailed: () => void): LoaderTask {
  return async (run, client, signal) => {
    try {
      await task(run, client, signal);
    } catch (error) {
      rethrowIfCrash(error);
      if (!(error instanceof RequestFailed)) throw error;
      onFailed();
    }
  };
}

/** A task that loads what the page shows. While `isEditing`, the page stays, with what is typed on it. */
export function loading(task: LoaderTask, isEditing: () => boolean = () => false): LoaderTask {
  const page = window.location.href;
  // The task goes on when another page is opened.
  return catching(task, () => {
    if (window.location.href !== page) return;
    if (isEditing()) sayFailed();
    else pageFailure.set(true);
  });
}

/** A task the user started on a page that is there already. */
export function acting(task: LoaderTask, onFailed: () => void = () => undefined): LoaderTask {
  return catching(task, () => {
    sayFailed();
    onFailed();
  });
}
