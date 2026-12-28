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

interface Change {
  readonly item: VisibilityItem;
  /** What the message calls it. */
  readonly name: string;
  readonly isVisible: boolean;
}

export interface VisibilityState {
  /** As the server last said; undefined until loaded. */
  readonly items: Mutable<readonly AdminVisibilityItem[] | undefined>;
  readonly loadError: Mutable<string | undefined>;
  /** The changes that are saved one after the other, the first of them now. */
  readonly queue: Change[];
}

export function createVisibilityState(): VisibilityState {
  return {
    items: createMutable<readonly AdminVisibilityItem[] | undefined>(undefined),
    loadError: createMutable<string | undefined>(undefined),
    queue: [],
  };
}

export function load(state: VisibilityState): void {
  createAsyncLoader().load(async (run, client) => {
    const answer = whole(await run(client.withAuth("visibility.AdminGet", {})), isVisibility);
    if (answer.ok) state.items.set(answer.value.items);
    else state.loadError.set(STR_LOAD_FAILED + fetchErrorMessage(answer.error));
  });
}

/** The row of `item` as saved: a new object, so that its switch shows it. The other rows can be ahead, and stay so. */
function setRow(state: VisibilityState, item: VisibilityItem, isVisible?: boolean): void {
  const key = JSON.stringify(item);
  state.items.update((items) => items?.map((row) => (JSON.stringify(row.item) === key ? { ...row, isVisible: isVisible ?? row.isVisible } : row)));
}

/** Shows or hides something for everybody but admins. */
export function change(state: VisibilityState, next: Change): void {
  const { queue } = state;
  queue.push(next);
  if (queue.length > 1) return;
  createAsyncLoader().load(async (run, client) => {
    for (let now = queue[0]; now !== undefined; now = queue[0]) {
      const { item, name, isVisible } = now;
      const answer = await run(client.withAuth("visibility.AdminUpdate", {}, { item, isVisible }));
      if (answer.ok) {
        setRow(state, item, isVisible);
        success(name + (isVisible ? STR_SHOWN : STR_HIDDEN));
      } else {
        setRow(state, item);
        error(STR_SAVE_FAILED + fetchErrorMessage(answer.error));
      }
      queue.shift();
    }
  });
}
