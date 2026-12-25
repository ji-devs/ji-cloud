// The page's top-level crash boundary and backstop: the only module besides lib/routed that creates a Solid
// computation directly, and the only one that uses <Errored> (check-source).
//
// Owns: errors that escape a computation the lib/routed wrappers cannot wrap, which are the compiler-made JSX
// expressions (`<p>{a().b}</p>`), plus a direct JSX read of a routed memo that never produced a value
// (NoValueError; JSX reads a routed memo through lib/routed emitted()).
// Every memo and effect of product code is a lib/routed wrapper, which routes its own throw through lib/crash
// handleCrash and keeps the rest of the page running, as every other Rust task kept running after a panic.
// Reaching this backstop is a porting defect: a JSX expression that can throw reads a routed memo instead of
// computing inline. It increments the porting-defect counter of lib/crash, which the unit-test teardown
// (ui/testing.ts) asserts is zero; only this module's own cases reach it on purpose.
// On reaching it the error goes through the same crash table (lib/crash handleCrash, each error once), and
// <Errored> then holds every computation under the boundary until the failing expression recomputes without
// throwing. That hold is a defect state, not a ruled behaviour: nothing is disposed and no cleanup runs, but
// effects and render updates of the whole page stop, where the Rust apps kept other tasks running.
// Errors thrown by event handlers and after an await never reach a boundary: they are uncaught, which in trap mode
// (lib/crash plainPanic) is the whole outcome of a panic. In overlay mode they show the overlay only when the code
// calls a lib/crash helper (panic, unwrapSome, expectSome, index, the unwrap_ji family, repanic); a TypeError from a
// missing key or a non-null access does not, whereas the Rust unwrap or index it stands for ran the panic hook
// (frontend/apps/crates/utils/src/panic_hook.rs:13-16). check-source forbids the non-null assertion
// for that reason.
// No window `error` or `unhandledrejection` listener renders the overlay: the hook ran only for Rust panics,
// never for exceptions of the Lit and JS code.
// Consumers: the entries, each wrapping its page in <CrashBoundary> (none yet). Cases: ui/crash-boundary.test.tsx.
import type { JSX } from "@solidjs/web";
import { children, createMemo, Errored } from "solid-js";
import { countPortingDefect, handleCrash } from "../lib/crash";
import { NoValueError } from "../lib/routed";
import { definePanicMessage } from "./panic-message";

/**
 * One error caught by the backstop: a porting defect (lib/crash countPortingDefect), then routed like any crash. A
 * NoValueError was routed when the memo failed, and was counted already when it was read outside a compute.
 */
function backstop(error: unknown): void {
  if (error instanceof NoValueError) {
    if (!error.counted) countPortingDefect();
    return;
  }
  countPortingDefect();
  handleCrash(error);
}

export interface CrashBoundaryProps {
  children: JSX.Element;
  /** False only for module/legacy/edit, whose elements bundle never defined <panic-message> (see definePanicMessage). */
  definePanicMessage?: boolean;
}

export function CrashBoundary(props: CrashBoundaryProps): JSX.Element {
  if (props.definePanicMessage !== false) definePanicMessage();
  // What the children last rendered. The fallback returns it, so the DOM stays as it was (trap mode, and
  // UnwrapJiError) or is already detached from the replaced body (overlay mode): Errored itself never changes the page.
  let shown: JSX.Element;
  const Remember = (inner: { children: JSX.Element }): JSX.Element => {
    const resolved = children(() => inner.children);
    const remembered = createMemo(() => {
      const view = resolved();
      shown = view;
      return view;
    });
    return <>{remembered()}</>;
  };
  return (
    <Errored
      fallback={(error) => {
        backstop(error());
        return shown;
      }}
    >
      <Remember>{props.children}</Remember>
    </Errored>
  );
}
