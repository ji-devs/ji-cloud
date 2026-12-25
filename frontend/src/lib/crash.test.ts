// lib/crash in overlay mode, the default of the local target and of unit tests, and the seam between the modes. Trap mode:
// crash-trap.test.ts; both modes in a mounted page: ui/crash-boundary.test.tsx.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createUnwrapJi,
  expectOk,
  expectSome,
  handleCrash,
  index,
  OPTION_UNWRAP_MESSAGE,
  panic,
  PanicError,
  PANIC_MESSAGE_HTML,
  repanic,
  REPANIC_MESSAGE,
  rethrowIfCrash,
  UNWRAP_JI_MESSAGE,
  UnwrapJiError,
  unwrapOk,
  unwrapSome,
} from "./crash";

const PAGE = '<main id="page"><p>content</p></main>';

beforeEach(() => {
  document.body.innerHTML = PAGE;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  document.body.innerHTML = "";
});

describe("panic (panic!, todo!, unreachable!, unwrap, expect), overlay mode", () => {
  it("replaces the whole body with <panic-message> and stops the caller", () => {
    expect(() => panic("boom")).toThrow(PanicError);
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    expect(document.body.children).toHaveLength(1);
    expect(document.body.firstElementChild?.tagName).toBe("PANIC-MESSAGE");
  });
});

describe("unwrap_ji / expect_ji with debug_log (local and sandbox targets), overlay mode", () => {
  for (const target of ["local", "sandbox"] as const) {
    const { unwrapJi, expectJi, unwrapOkJi, expectOkJi } = createUnwrapJi(target);

    it(`${target}: a value passes through and the DOM is untouched`, () => {
      expect(unwrapJi(0)).toBe(0);
      expect(expectJi("", "m")).toBe("");
      expect(expectOkJi({ ok: true, value: false }, "m")).toBe(false);
      expect(document.body.innerHTML).toBe(PAGE);
    });

    it(`${target}: None shows the overlay and throws PanicError`, () => {
      expect(() => unwrapJi(null)).toThrow(new PanicError(UNWRAP_JI_MESSAGE));
      expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    });

    it(`${target}: Err shows the overlay; the message carries the error, as Result::expect does`, () => {
      expect(() => expectOkJi({ ok: false, error: "nope" }, "couldn't set settings!")).toThrow(
        new PanicError('couldn\'t set settings!: "nope"'),
      );
      expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
      document.body.innerHTML = PAGE;
      expect(() => unwrapOkJi({ ok: false, error: { code: 1 } })).toThrow(PanicError);
      expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    });
  }
});

describe("unwrap_ji / expect_ji without debug_log (release target, never run in a browser)", () => {
  const { unwrapJi, expectJi, unwrapOkJi, expectOkJi } = createUnwrapJi("release");

  it("None throws a plain Error with the message and leaves the DOM as it was", () => {
    let thrown: unknown;
    try {
      expectJi(undefined, "no window");
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(UnwrapJiError);
    expect(thrown).not.toBeInstanceOf(PanicError);
    expect((thrown as Error).message).toBe("no window");
    // The console shows it as throw_str's plain Error did.
    expect((thrown as Error).name).toBe("Error");
    expect(String(thrown)).toBe("Error: no window");
    expect(document.body.innerHTML).toBe(PAGE);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("Err throws the message alone (expect_throw drops the error) and leaves the DOM as it was", () => {
    expect(() => expectOkJi({ ok: false, error: "detail" }, "m")).toThrow(UnwrapJiError);
    expect(() => expectOkJi({ ok: false, error: "detail" }, "m")).toThrow(/^m$/);
    expect(() => unwrapOkJi({ ok: false, error: 1 })).toThrow(UnwrapJiError);
    expect(() => unwrapOkJi({ ok: false, error: 1 })).toThrow(UNWRAP_JI_MESSAGE);
    expect(() => unwrapJi(null)).toThrow(UnwrapJiError);
    expect(document.body.innerHTML).toBe(PAGE);
  });
});

describe("rethrowIfCrash", () => {
  it("rethrows a panic and a release unwrap failure, and returns for anything else", () => {
    const panicError = new PanicError("p");
    const unwrapError = new UnwrapJiError("u");
    expect(() => rethrowIfCrash(panicError)).toThrow(panicError);
    expect(() => rethrowIfCrash(unwrapError)).toThrow(unwrapError);
    expect(() => rethrowIfCrash(new Error("plain"))).not.toThrow();
    expect(() => rethrowIfCrash(new TypeError("Failed to fetch"))).not.toThrow();
    expect(() => rethrowIfCrash("text")).not.toThrow();
  });

  it("a catch that starts with it lets the crash through and keeps handling other errors", () => {
    const { unwrapJi } = createUnwrapJi("release");
    const guarded = (fn: () => void): string => {
      try {
        fn();
        return "ok";
      } catch (error) {
        rethrowIfCrash(error);
        return "handled";
      }
    };
    expect(guarded(() => JSON.parse("{"))).toBe("handled");
    expect(() => guarded(() => unwrapJi(null))).toThrow(UnwrapJiError);
  });
});

describe("handleCrash: the crash table, overlay mode", () => {
  let reported: unknown[] = [];
  const onWindowError = (event: ErrorEvent): void => {
    reported.push(event.error);
    event.preventDefault();
  };
  beforeEach(() => {
    reported = [];
    window.addEventListener("error", onWindowError);
  });
  afterEach(() => {
    window.removeEventListener("error", onWindowError);
  });

  it("PanicError: nothing more (no body write, no log)", () => {
    handleCrash(new PanicError("x"));
    expect(document.body.innerHTML).toBe(PAGE);
    expect(console.error).not.toHaveBeenCalled();
    expect(reported).toEqual([]);
  });

  it("UnwrapJiError: no overlay, DOM untouched, reported once as an uncaught error with the same object", () => {
    const error = new UnwrapJiError(UNWRAP_JI_MESSAGE);
    handleCrash(error);
    handleCrash(error);
    expect(document.body.innerHTML).toBe(PAGE);
    expect(reported).toEqual([error]);
  });

  it("anything else: overlay and console.error, once per error", () => {
    const error = new TypeError("broken");
    handleCrash(error);
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    expect(console.error).toHaveBeenCalledWith("panicked: broken");
    handleCrash(error);
    expect(console.error).toHaveBeenCalledTimes(1);
    handleCrash("a string");
    expect(console.error).toHaveBeenLastCalledWith("panicked: a string");
  });
});

describe("repanic, overlay mode", () => {
  it("is a plain panic with the message of a task woken after its panic", () => {
    expect(() => repanic()).toThrow(PanicError);
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    expect(console.error).toHaveBeenCalledWith(`panicked: ${REPANIC_MESSAGE}`);
  });
});

describe("unwrap, expect and index, overlay mode", () => {
  it("pass values through", () => {
    expect(unwrapSome(0)).toBe(0);
    expect(expectSome("", "m")).toBe("");
    expect(unwrapOk({ ok: true, value: false })).toBe(false);
    expect(expectOk({ ok: true, value: 1 }, "m")).toBe(1);
    expect(index(["a", "b"], 1)).toBe("b");
    expect(document.body.innerHTML).toBe(PAGE);
  });

  const panics: [string, () => unknown, string][] = [
    ["Option::unwrap", () => unwrapSome(null), OPTION_UNWRAP_MESSAGE],
    ["Option::expect", () => expectSome(undefined, "no jig"), "no jig"],
    ["Result::unwrap", () => unwrapOk({ ok: false, error: "e" }), 'called `Result::unwrap()` on an `Err` value: "e"'],
    ["Result::expect", () => expectOk({ ok: false, error: "e" }, "load"), 'load: "e"'],
    ["index past the end", () => index(["a"], 1), "index out of bounds: the len is 1 but the index is 1"],
    ["negative index", () => index(["a"], -1), "index out of bounds: the len is 1 but the index is -1"],
  ];
  for (const [name, call, message] of panics) {
    it(`${name} panics with Rust's message`, () => {
      expect(call).toThrow(PanicError);
      expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
      expect(console.error).toHaveBeenCalledExactlyOnceWith(`panicked: ${message}`);
    });
  }
});

// The overlay-or-trap choice is one function (plainPanic), the only
// caller of the overlay writer, and nothing else in the product source writes the overlay.
describe("one seam for the outcome of a plain panic", () => {
  const source = readFileSync(path.resolve(__dirname, "crash.ts"), "utf8");

  it("writePanicOverlay is private and called only by plainPanic", () => {
    expect(source).not.toMatch(/export\s+function\s+writePanicOverlay/);
    const calls = [...source.matchAll(/writePanicOverlay\(/g)].length;
    expect(calls).toBe(2);
    const seam = /\nfunction plainPanic\([\s\S]*?\n\}\n/.exec(source)?.[0] ?? "";
    expect(seam).toContain("writePanicOverlay(");
    // The mode is read there and nowhere else (the other mention is the import).
    expect([...seam.matchAll(/\bPANIC_MODE === /g)]).toHaveLength(1);
    expect([...source.replace(seam, "").matchAll(/\bPANIC_MODE\b(?=[^\n]*from "\.\/env"| ===)/g)]).toHaveLength(1);
    // panic, handleCrash and (through panic) repanic reach the outcome through the seam.
    expect([...source.matchAll(/plainPanic\((?:error|message)/g)].length).toBe(3);
  });

  // lib/overflow, for Card Quiz and Matching: a stored number of choices of 0 less 1 overflows, which only the local build
  // checks (the release build wraps).
  // The tables of admin: the same with a number of pages of 0. The AI edit of an image: the released build compares less of a session,
  // as it compiled the debug forms in its key to nothing (PB-Q-admin-media-60).
  it("no other product file reads the panic mode, but for a debug canvas, the overflows of the players and two places of admin", () => {
    const readers: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(file);
        else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
          const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
          if (/\bPANIC_MODE\b|__JI_PANIC__/.test(code)) readers.push(path.relative(path.resolve(__dirname, ".."), file));
        }
      }
    };
    walk(path.resolve(__dirname, ".."));
    expect(readers.sort()).toEqual(["lib/build-globals.d.ts", "lib/crash.ts", "lib/env.ts", "lib/overflow.ts", "module/kinds/drag-drop/play/base/game/playing/actions.ts", "pages/admin/images/meta/sections/ai-edit/actions.ts", "pages/admin/tables/less-one.ts"]);
  });

  it("no other product file writes the overlay markup", () => {
    const writers: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(file);
        else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && file !== path.resolve(__dirname, "crash.ts")) {
          const text = readFileSync(file, "utf8");
          if (/innerHTML\s*=\s*(PANIC_MESSAGE_HTML|["'`]<panic-message>)/.test(text)) writers.push(file);
        }
      }
    };
    walk(path.resolve(__dirname, ".."));
    expect(writers).toEqual([]);
  });
});
