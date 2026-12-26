// Asking the API about the app, and the person's yes.
// Cases: connect-app.test.tsx.
import type { FetchError, EmptyError } from "../../../contract/index";
import { redirectToNoAuth } from "../../../lib/return-page";
import { error as errorToast } from "../../../ui/toasts/toasts";
import type { ConnectAppState } from "./state";

const STR_NOT_CONNECTED = "We couldn’t connect the app. Please check your connection and try again.";

/** Unlike most messages of the API, these are for the person. */
function reasonOf(failure: FetchError<EmptyError>): string | undefined {
  if (failure.kind !== "Response") return undefined;
  const { error } = failure;
  const message: unknown = typeof error === "object" ? Reflect.get(error, "message") : undefined;
  return typeof message === "string" ? message : undefined;
}

export function loadApp(state: ConnectAppState): void {
  state.step.set({ kind: "Loading" });
  state.loader.load(async (run, client) => {
    const { result, status } = await run(client.withAuthStatus("connected_app.Request", {}, state.request));
    if (result.ok) state.step.set({ kind: "Asking", app: result.value });
    else if (status === 401) redirectToNoAuth(status);
    else if (status === 400) state.step.set({ kind: "Refused", reason: reasonOf(result.error) });
    else state.step.set({ kind: "Lost" });
  });
}

export function approve(state: ConnectAppState, name: string, goTo: (href: string) => void): void {
  if (state.loader.isLoading()) return;
  state.loader.load(async (run, client) => {
    const { result, status } = await run(client.withAuthStatus("connected_app.Approve", {}, state.request));
    if (result.ok) {
      state.step.set({ kind: "Done", name });
      goTo(result.value.url);
    } else if (status === 401) redirectToNoAuth(status);
    else if (status === 400) state.step.set({ kind: "Refused", reason: reasonOf(result.error) });
    else errorToast(STR_NOT_CONNECTED);
  });
}
