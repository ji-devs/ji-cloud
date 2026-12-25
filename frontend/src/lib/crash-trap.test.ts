// lib/crash in trap mode (sandbox and release builds, and the harness's release-mode build): a plain panic changes
// nothing on the page, writes no console line of its own and ends as one uncaught error, as the served old
// build did. Overlay mode: crash.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createUnwrapJi, expectOk, expectSome, handleCrash, index, panic, PanicError, repanic, REPANIC_MESSAGE, UnwrapJiError, unwrapOk, unwrapSome } from "./crash";

vi.mock("./env", async (importOriginal) => ({ ...(await importOriginal<typeof import("./env")>()), PANIC_MODE: "trap" }));

const PAGE = '<main id="page"><p>content</p></main>';

let reported: unknown[] = [];
const onWindowError = (event: ErrorEvent): void => {
  reported.push(event.error);
  event.preventDefault();
};

beforeEach(() => {
  document.body.innerHTML = PAGE;
  reported = [];
  window.addEventListener("error", onWindowError);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  window.removeEventListener("error", onWindowError);
  document.body.innerHTML = "";
});

/** What fn throws. */
function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error("nothing was thrown");
}

const expectPageUntouched = (): void => {
  expect(document.body.innerHTML).toBe(PAGE);
  expect(console.error).not.toHaveBeenCalled();
};

describe("a panic on its way up", () => {
  const debugLog = createUnwrapJi("sandbox");
  const sites: [string, () => unknown][] = [
    ["panic", () => panic("boom")],
    ["repanic", () => repanic()],
    ["Option::unwrap", () => unwrapSome(null)],
    ["Option::expect", () => expectSome(undefined, "no jig")],
    ["Result::unwrap", () => unwrapOk({ ok: false, error: "e" })],
    ["Result::expect", () => expectOk({ ok: false, error: "e" }, "load")],
    ["index", () => index([], 0)],
    ["unwrap_ji with debug_log", () => debugLog.unwrapJi(null)],
    ["expect_ji on Err with debug_log", () => debugLog.expectOkJi({ ok: false, error: "e" }, "m")],
  ];
  it.each(sites)("%s stops the caller and is not reported here, because the throw itself is", (_name, call) => {
    expect(thrownBy(call)).toBeInstanceOf(PanicError);
    expect(reported).toEqual([]);
    expectPageUntouched();
  });

  it("without debug_log unwrap_ji is a thrown exception, not a panic", () => {
    expect(thrownBy(() => createUnwrapJi("release").unwrapJi(null))).toBeInstanceOf(UnwrapJiError);
    expect(reported).toEqual([]);
    expectPageUntouched();
  });

  it("thrown in a native event handler it is one uncaught error", () => {
    const button = document.createElement("button");
    button.addEventListener("click", () => panic("handler"));
    button.click();
    expect(reported).toEqual([new PanicError("handler")]);
    expectPageUntouched();
  });
});

describe("handleCrash: a caught error goes no further, so it is reported once, as the same object", () => {
  it.each<[string, () => unknown]>([
    ["PanicError", () => thrownBy(() => panic("caught"))],
    ["the re-panic of a failed task", () => thrownBy(repanic)],
    ["TypeError", () => new TypeError("broken")],
    ["UnwrapJiError", () => new UnwrapJiError("u")],
  ])("%s", (_name, make) => {
    const error = make();
    handleCrash(error);
    handleCrash(error);
    expect(reported).toHaveLength(1);
    expect(reported[0]).toBe(error);
    expectPageUntouched();
  });

  it("a failure and its re-panic are two errors", () => {
    handleCrash(thrownBy(() => panic("first")));
    handleCrash(thrownBy(repanic));
    expect(reported).toEqual([new PanicError("first"), new PanicError(REPANIC_MESSAGE)]);
  });
});
