// The question before unsaved changes on an admin page are lost: by a link, by the browser's Back, or by a reload.
//
// Consumers: pages/admin/router, and every admin page with a Save button. Cases: unsaved.test.tsx.
import type { Accessor } from "solid-js";
import { onWindowCapture } from "../../lib/listen";
import { createMutable } from "../../lib/mutable";
import { routedEffect, routedOnCleanup } from "../../lib/routed";
import { goToUrl, routerUrl, routerUrlSignal } from "../../lib/routes";
import { ask } from "./ask";

const STR_LEAVE = {
  title: "Leave without saving?",
  message: "Your changes on this page will be lost.",
  confirmText: "Leave",
  cancelText: "Keep editing",
};

const checks = new Set<() => boolean>();

/** Call in a component body: as long as the component is there, `isUnsaved` says whether leaving would lose something. */
export function askBeforeLosing(isUnsaved: () => boolean): void {
  checks.add(isUnsaved);
  routedOnCleanup(() => checks.delete(isUnsaved));
}

export const hasUnsaved = (): boolean => [...checks].some((isUnsaved) => isUnsaved());

/** For "Cancel", right before it leaves: it needs no question. */
export function forgetUnsaved(): void {
  checks.clear();
}

/** The address of the page to show. A new one counts at once, or, when changes are unsaved, once the admin agrees to lose them. */
export function createGuardedUrl(): Accessor<string> {
  const shown = createMutable(routerUrl());
  let isAsking = false;
  let isStep = false;
  let cameByStep = false;
  const stay = (): void => {
    if (routerUrl() === shown.get()) return;
    // A link added a step to the history, which goes again. Where Back or Forward came from is not known, so the page gets a new one.
    if (cameByStep) goToUrl(shown.get());
    else window.history.back();
  };
  onWindowCapture("popstate", () => {
    isStep = true;
    // A step within the page changes no address, so the effect below doesn't see it
    setTimeout(() => (isStep = false));
  });
  onWindowCapture(
    "beforeunload",
    (event) => {
      if (hasUnsaved()) event.preventDefault();
    },
    { passive: false },
  );
  routedEffect(routerUrlSignal(), (url) => {
    cameByStep = isStep;
    isStep = false;
    if (isAsking || url === shown.get()) return;
    if (!hasUnsaved()) {
      shown.set(url);
      return;
    }
    isAsking = true;
    // Not in the effect itself, which may not make the question's window
    queueMicrotask(() =>
      ask(STR_LEAVE, (isSure) => {
        isAsking = false;
        if (isSure) shown.set(routerUrl());
        else stay();
      }),
    );
  });
  return shown.signal;
}
