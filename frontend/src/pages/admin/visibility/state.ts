// What people who aren't admins see: loading it, and showing or hiding one thing, which is saved at once.
// Consumer: visibility.tsx. Cases: visibility.test.tsx.
import type { AdminVisibilityItem, VisibilityItem } from "../../../contract/index";
import { createAsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { error, fetchErrorMessage, success } from "../../../ui/toasts/toasts";
import { isVisibility, whole } from "../whole-answer";

const STR_LOAD_FAILED = "Couldn't load what is shown: ";
const STR_SAVE_FAILED = "Couldn't save that: ";
const STR_SHOWN = " is now shown";
const STR_HIDDEN = " is now hidden";

export interface VisibilityState {
  /** As the server last said; undefined until loaded. */
  readonly items: Mutable<readonly AdminVisibilityItem[] | undefined>;
  readonly loadError: Mutable<string | undefined>;
  /** A change is being saved; the next one waits, so that an older answer never covers a newer one. */
  readonly saving: Mutable<boolean>;
}

export function createVisibilityState(): VisibilityState {
  return {
    items: createMutable<readonly AdminVisibilityItem[] | undefined>(undefined),
    loadError: createMutable<string | undefined>(undefined),
    saving: createMutable(false),
  };
}

export function load(state: VisibilityState): void {
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("visibility.AdminGet", {})), isVisibility);
    if (answer.ok) state.items.set(answer.value.items);
    else state.loadError.set(STR_LOAD_FAILED + fetchErrorMessage(answer.error));
  });
}

/** Shows or hides `item` for everybody but admins. `name` is what the message calls it. */
export function change(state: VisibilityState, item: VisibilityItem, name: string, isVisible: boolean): void {
  state.saving.set(true);
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("visibility.AdminUpdate", {}, { item, isVisible })), isVisibility);
    if (answer.ok) {
      state.items.set(answer.value.items);
      success(name + (isVisible ? STR_SHOWN : STR_HIDDEN));
    } else {
      // The switch has moved already: the items as they were put it back.
      state.items.update((items) => items?.map((each) => ({ ...each })));
      error(STR_SAVE_FAILED + fetchErrorMessage(answer.error));
    }
    state.saving.set(false);
  });
}
