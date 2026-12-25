// The new circle of the popup and its requests (frontend/apps/crates/entry/community/src/circle_list/create_circle).
//
// Consumers: community-create-circle. Cases: lists.test.tsx.
import type { Circle, Client } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader, type Run } from "../../../lib/async-loader";
import { unwrapJi } from "../../../lib/crash";
import { uploadUserImage } from "../../../lib/image-upload";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { orTodo } from "../or-todo";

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

/**
 * Creates and joins the circle. Legacy behavior: when only the last two requests fail the circle exists, and the page
 * crashes (circle_list/create_circle/actions.rs:36-58, PB-Q-community-27).
 */
async function createCircle(state: CreateCircleState, run: Run, client: Client): Promise<Circle> {
  // Legacy behavior: the picture is stored as a user's picture (create_circle/actions.rs:61-65, PB-Q-community-24).
  const image = orTodo(await run(uploadUserImage("UserProfile", unwrapJi(state.image.get()), null, client)));
  const { id } = orTodo(await run(client.withAuth("circle.Create", {}, { displayName: state.name.get() ?? "", description: state.description.get() ?? "", image })));
  const [circle, joined] = await run(Promise.all([client.withAuth("circle.Get", { circle_id: id }), client.withAuth("circle.JoinCircle", { circle_id: id })]));
  orTodo(joined);
  return orTodo(circle);
}

/** Not cancelled when the popup closes: the task holds the state, so the new card still appears (PB-Q-community-26). */
export function saveCircle(state: CreateCircleState, onCreate: (circle: Circle) => void): void {
  state.loader.load(async (run, client) => onCreate(await createCircle(state, run, client)));
}
