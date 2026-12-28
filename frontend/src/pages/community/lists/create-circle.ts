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
  readonly name: Mutable<string>;
  readonly description: Mutable<string>;
  readonly image: Mutable<File | undefined>;
}

export function createCreateCircleState(): CreateCircleState {
  return { loader: createAsyncLoader(), name: createMutable(""), description: createMutable(""), image: createMutable<File | undefined>(undefined) };
}

/** A circle needs a name and a picture. */
export function canSave(state: CreateCircleState): boolean {
  return !state.loader.isLoading() && state.name.signal().trim() !== "" && state.image.signal() !== undefined;
}

/** Creates and joins the circle. Undefined when it was made but couldn't be loaded; the maker can still join it then. */
async function createCircle(state: CreateCircleState, run: Run, client: Client): Promise<Circle | undefined> {
  const image = orFail(await run(uploadUserImage("UserProfile", unwrapJi(state.image.get()), null, client)));
  const { id } = orFail(await run(client.withAuth("circle.Create", {}, { displayName: state.name.get().trim(), description: state.description.get(), image })));
  // One after the other: the circle that is shown has its maker in it.
  const joined = await run(client.withAuth("circle.JoinCircle", { circle_id: id }));
  const circle = await run(client.withAuth("circle.Get", { circle_id: id }));
  if (!joined.ok) toastError(STR_NOT_JOINED);
  return circle.ok ? circle.value : undefined;
}

export function saveCircle(state: CreateCircleState, onCreate: (circle: Circle | undefined) => void): void {
  state.loader.load(acting(async (run, client) => onCreate(await createCircle(state, run, client))));
}
