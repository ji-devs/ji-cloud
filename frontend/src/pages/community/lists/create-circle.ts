// The new circle of the popup and its requests (frontend/apps/crates/entry/community/src/circle_list/create_circle).
//
// Consumers: community-create-circle. Cases: lists.test.tsx.
import type { Circle, Client } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader, type Run } from "../../../lib/async-loader";
import { unwrapJi } from "../../../lib/crash";
import { uploadUserImage } from "../../../lib/image-upload";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { error as toastError } from "../../../ui/toasts/toasts";
import { acting, orFail } from "../request-failed";

const STR_NOT_JOINED = "Your circle was made, but we couldn’t add you to it. Open it and press Join.";

export interface CreateCircleState {
  readonly loader: AsyncLoader;
  /** null until something is typed. */
  readonly name: Mutable<string | null>;
  readonly description: Mutable<string | null>;
  readonly image: Mutable<File | undefined>;
}

export function createCreateCircleState(): CreateCircleState {
  return { loader: createAsyncLoader(), name: createMutable<string | null>(null), description: createMutable<string | null>(null), image: createMutable<File | undefined>(undefined) };
}

/**
 * Legacy behavior: a name that was typed and deleted counts (circle_list/create_circle/state.rs:32-40,
 * PB-Q-community-23).
 */
export function canSave(state: CreateCircleState): boolean {
  return !state.loader.isLoading() && state.name.signal() !== null && state.image.signal() !== undefined;
}

/** Creates and joins the circle. Undefined when it was made but couldn't be loaded; the maker can still join it then. */
async function createCircle(state: CreateCircleState, run: Run, client: Client): Promise<Circle | undefined> {
  // Legacy behavior: the picture is stored as a user's picture (create_circle/actions.rs:61-65, PB-Q-community-24).
  const image = orFail(await run(uploadUserImage("UserProfile", unwrapJi(state.image.get()), null, client)));
  const { id } = orFail(await run(client.withAuth("circle.Create", {}, { displayName: state.name.get() ?? "", description: state.description.get() ?? "", image })));
  const [circle, joined] = await run(Promise.all([client.withAuth("circle.Get", { circle_id: id }), client.withAuth("circle.JoinCircle", { circle_id: id })]));
  if (!joined.ok) toastError(STR_NOT_JOINED);
  return circle.ok ? circle.value : undefined;
}

/** Not cancelled when the popup closes: the task holds the state, so the new card still appears (PB-Q-community-26). */
export function saveCircle(state: CreateCircleState, onCreate: (circle: Circle | undefined) => void): void {
  state.loader.load(acting(async (run, client) => onCreate(await createCircle(state, run, client))));
}
