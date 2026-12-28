// The state of the page where a person lets an AI app into their account.
import type { ConnectedAppRequest, ConnectedAppRequestResponse } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

export type Step =
  | { readonly kind: "Loading" }
  /** No answer. */
  | { readonly kind: "Lost" }
  /** The request isn't in order, and why. The person can't be sent back to the app. */
  | { readonly kind: "Refused"; readonly reason: string | undefined }
  | { readonly kind: "Asking"; readonly app: ConnectedAppRequestResponse }
  /** An app on the computer opens beside this page. */
  | { readonly kind: "Done"; readonly name: string };

export interface ConnectAppState {
  readonly request: ConnectedAppRequest;
  readonly step: Mutable<Step>;
  readonly loader: AsyncLoader;
}

export function createConnectAppState(request: ConnectedAppRequest): ConnectAppState {
  return { request, step: createMutable<Step>({ kind: "Loading" }), loader: createAsyncLoader() };
}
