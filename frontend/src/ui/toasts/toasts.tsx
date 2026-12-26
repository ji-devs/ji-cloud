// Short messages in the bottom right corner that go away by themselves.
//
// Owns: utils/src/toasts.rs and ErrorExt::toast_on_err (utils/src/error_ext.rs). Consumers: every request a user starts,
// the paywall, the settings pages. Cases: toasts.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { createSignal, For } from "solid-js";
import type { ConfigError, EmptyError, FetchError, MetadataNotFound, Result } from "../../contract/index";
import { withoutOwner } from "../../lib/routed";
import { FaIcon } from "../fa-icon/fa-icon";

type ToastKind = "Success" | "Error" | "Notice";

interface Toast {
  readonly msg: string;
  readonly kind: ToastKind;
}

/** How long a toast stays (toasts.rs:91). */
export const TOAST_MS = 6_000;

const LOOK: { readonly [kind in ToastKind]: { icon: string; background: string; circle: string } } = {
  Success: { icon: "fa-solid fa-check", background: "var(--green-3)", circle: "var(--dark-green-1)" },
  Error: { icon: "fa-solid fa-xmark", background: "var(--light-red-1)", circle: "var(--red-alert)" },
  Notice: { icon: "fa-solid fa-exclamation", background: "var(--light-blue-3)", circle: "var(--main-blue)" },
};

let mounted: { readonly container: HTMLElement; readonly dispose: () => void } | undefined;
const [toasts, setToasts] = createSignal<readonly Toast[]>([], { ownedWrite: true });

/** toasts::success and success_string. */
export function success(msg: string): void {
  enqueue({ msg, kind: "Success" });
}

/** toasts::error and error_string. */
export function error(msg: string): void {
  enqueue({ msg, kind: "Error" });
}

/** toasts::notice and notice_string. */
export function notice(msg: string): void {
  enqueue({ msg, kind: "Notice" });
}

function enqueue(toast: Toast): void {
  // A crash can replace the content of the body, with the list in it.
  if (mounted?.container.isConnected !== true) {
    mounted?.dispose();
    const container = document.createElement("div");
    Object.assign(container.style, { position: "fixed", zIndex: "10000", bottom: "16px", right: "10px", display: "grid", justifyItems: "end", gap: "16px" });
    document.body.appendChild(container);
    withoutOwner(() => {
      mounted = { container, dispose: render(() => <For each={toasts()}>{(item) => <ToastView toast={item} />}</For>, container) };
    });
  }
  // The same message again takes the place of the one that is still there.
  setToasts((list) => [...list.filter(({ msg, kind }) => msg !== toast.msg || kind !== toast.kind), toast]);
  setTimeout(() => setToasts((list) => list.filter((item) => item !== toast)), TOAST_MS);
}

function ToastView(props: { toast: Toast }): JSX.Element {
  const look = () => LOOK[props.toast.kind];
  return (
    <div
      data-testid="toast.item"
      data-kind={props.toast.kind.toLowerCase()}
      style={{
        "padding-inline": "16px",
        height: "64px",
        display: "grid",
        "grid-template-columns": "32px 1fr",
        gap: "8px",
        "border-radius": "16px",
        "place-content": "center",
        "align-items": "center",
        "box-shadow": "2px 2px 6px 0 rgba(0, 0, 0, 0.16)",
        "background-color": look().background,
        "font-size": "16px",
        color: "var(--dark-gray-6)",
      }}
    >
      <FaIcon
        icon={look().icon}
        host={{
          style: {
            height: "32px",
            display: "grid",
            "place-content": "center",
            "border-radius": "50%",
            "background-color": look().circle,
            color: look().background,
          },
        }}
      />
      {props.toast.msg}
    </div>
  );
}

const STR_REFUSED = "The server couldn’t do that. Please try again.";
const STR_CONFIG_ERROR: readonly (readonly [string, string])[] = [
  ["JsonPayloadError", "Invalid JSON body"],
  ["QueryPayloadError", "Invalid query"],
  ["PathError", "Invalid path parameters"],
];

/** The error types whose text is written here; the account and billing errors come with their pages. */
export type ToastableError = EmptyError | MetadataNotFound;

/** Display of FetchError (utils/src/fetch.rs:51-62) over the errors of shared/rust/src/error.rs and error/config.rs. */
export function fetchErrorMessage(failure: FetchError<ToastableError>): string {
  switch (failure.kind) {
    case "Connection":
      return "Error when communicating with server";
    case "Parse":
      return "Error parsing server response";
    case "Response":
      return responseErrorMessage(failure.error);
  }
}

function responseErrorMessage(body: ToastableError | ConfigError): string {
  for (const [name, message] of STR_CONFIG_ERROR) if (name in body) return `Error: ${message}`;
  return "kind" in body && "media_group_kind" in body ? "Error: Metadata not found" : STR_REFUSED;
}

/** ErrorExt::toast_on_err: shows the error of a failed answer and hands the answer back. */
export function toastOnErr<T, E extends ToastableError>(answer: Result<T, FetchError<E>>): Result<T, FetchError<E>> {
  if (!answer.ok) error(fetchErrorMessage(answer.error));
  return answer;
}
