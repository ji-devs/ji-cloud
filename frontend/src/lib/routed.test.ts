// Cases of the routed computations: a throw is routed once, the computation re-panics once on its next run and then never runs again,
// a memo keeps its last value, readers of a memo that never produced a value do not run, and no cleanup runs.
import { createRoot, createSignal, flush, onCleanup, untrack } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createUnwrapJi,
  handleCrash,
  panic,
  PanicError,
  PANIC_MESSAGE_HTML,
  portingDefects,
  REPANIC_MESSAGE,
  resetPortingDefects,
  UNWRAP_JI_MESSAGE,
  UnwrapJiError,
} from "./crash";
import { emitted, NoValueError, routedEffect, routedMemo, routedOnCleanup, routedOnSettled, routedRenderEffect, type RoutedAccessor } from "./routed";

// The panic mode of the build under test (lib/env PANIC_MODE); a release build, and so its unwrap_ji, always traps.
const build = vi.hoisted((): { panic: "overlay" | "trap" } => ({ panic: "overlay" }));
vi.mock("./env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./env")>()),
  get PANIC_MODE() {
    return build.panic;
  },
}));

vi.mock("./crash", async (importOriginal) => {
  const real = await importOriginal<typeof import("./crash")>();
  return { ...real, handleCrash: vi.fn(real.handleCrash) };
});

const PAGE = '<main id="page"><p>content</p></main>';
const STR_OK = "ok";

let dispose: (() => void) | undefined;
let reported: unknown[] = [];
let bodyWrites = 0;
let observer: MutationObserver | undefined;
const onWindowError = (event: ErrorEvent): void => {
  reported.push(event.error);
  event.preventDefault();
};

beforeEach(() => {
  build.panic = "overlay";
  document.body.innerHTML = PAGE;
  reported = [];
  bodyWrites = 0;
  observer = new MutationObserver((records) => {
    bodyWrites += records.length;
  });
  observer.observe(document.body, { childList: true });
  window.addEventListener("error", onWindowError);
  vi.mocked(handleCrash).mockClear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  observer?.disconnect();
  window.removeEventListener("error", onWindowError);
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

/** Runs `setup` under a root that the test disposes. */
function inRoot(setup: () => void): void {
  createRoot((d) => {
    dispose = d;
    setup();
  });
  flush();
}

/** Mutation records are delivered in a microtask. */
const settled = (): Promise<void> => Promise.resolve();

const { unwrapJi } = createUnwrapJi("release");

type Failing = "plain" | "panic" | "trap" | "release";
function fail(kind: Failing): never {
  build.panic = kind === "trap" || kind === "release" ? "trap" : "overlay";
  if (kind === "plain") throw new TypeError("bad index");
  if (kind === "panic" || kind === "trap") return panic("todo");
  return unwrapJi<never>(null);
}

describe("re-panic once (item 2)", () => {
  it("fail, then change the dependency once: handleCrash twice, the body ran once, two body writes", async () => {
    const [dep, setDep] = createSignal(0);
    let bodyRuns = 0;
    inRoot(() => {
      routedEffect(
        () => {
          const value = dep();
          if (value === 0) return value;
          bodyRuns += 1;
          throw new TypeError("bad index");
        },
        () => undefined,
      );
    });
    setDep(1);
    flush();
    expect(bodyRuns).toBe(1);
    expect(handleCrash).toHaveBeenCalledTimes(1);
    setDep(2);
    flush();
    expect(bodyRuns).toBe(1);
    expect(handleCrash).toHaveBeenCalledTimes(2);
    await settled();
    expect(bodyWrites).toBe(2);
    expect(console.error).toHaveBeenNthCalledWith(1, "panicked: bad index");
    expect(console.error).toHaveBeenNthCalledWith(2, `panicked: ${REPANIC_MESSAGE}`);

    // Nothing more: the re-panic read no signal, so the computation never runs again.
    setDep(3);
    flush();
    expect(bodyRuns).toBe(1);
    expect(handleCrash).toHaveBeenCalledTimes(2);
    await settled();
    expect(bodyWrites).toBe(2);
  });

  it("after a PanicError, the later run writes the overlay once more", async () => {
    const [dep, setDep] = createSignal(0);
    inRoot(() => {
      routedMemo(() => (dep() === 1 ? panic("todo") : dep()));
    });
    setDep(1);
    flush();
    await settled();
    expect(bodyWrites).toBe(1);
    setDep(2);
    flush();
    await settled();
    expect(bodyWrites).toBe(2);
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    expect(vi.mocked(handleCrash).mock.calls.map(([error]) => error instanceof PanicError)).toEqual([true, true]);
  });

  it("trap mode: the failure and the one re-panic are an uncaught error each, and the page stays", async () => {
    build.panic = "trap";
    const [dep, setDep] = createSignal(0);
    let bodyRuns = 0;
    inRoot(() => {
      routedMemo(() => {
        const value = dep();
        if (value === 0) return value;
        bodyRuns += 1;
        return panic("todo");
      });
    });
    const errors = (): string[] => reported.map((error) => (error instanceof PanicError ? error.message : `not a panic: ${String(error)}`));
    setDep(1);
    flush();
    expect(errors()).toEqual(["todo"]);
    setDep(2);
    flush();
    expect(errors()).toEqual(["todo", REPANIC_MESSAGE]);
    setDep(3);
    flush();
    await settled();
    expect(errors()).toEqual(["todo", REPANIC_MESSAGE]);
    expect(bodyRuns).toBe(1);
    expect(bodyWrites).toBe(0);
    expect(document.body.innerHTML).toBe(PAGE);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("trap mode: a TypeError in a body is reported as itself, once, and the page stays", () => {
    build.panic = "trap";
    const error = new TypeError("bad index");
    inRoot(() => {
      routedEffect(
        () => 0,
        () => {
          throw error;
        },
      );
    });
    expect(reported).toEqual([error]);
    expect(reported[0]).toBe(error);
    expect(document.body.innerHTML).toBe(PAGE);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("release: unwrap_ji throws and the re-panic traps; both leave the page", async () => {
    build.panic = "trap";
    const [dep, setDep] = createSignal(0);
    inRoot(() => {
      routedEffect(
        () => (dep() === 1 ? unwrapJi<number>(null) : dep()),
        () => undefined,
      );
    });
    setDep(1);
    flush();
    expect(document.body.innerHTML).toBe(PAGE);
    expect(reported).toHaveLength(1);
    setDep(2);
    flush();
    await settled();
    expect(document.body.innerHTML).toBe(PAGE);
    expect(console.error).not.toHaveBeenCalled();
    expect(reported).toHaveLength(2);
    expect(reported[0]).toBeInstanceOf(UnwrapJiError);
    expect(reported[1]).toEqual(new PanicError(REPANIC_MESSAGE));
  });
});

describe("a failed computation", () => {
  for (const kind of ["plain", "panic", "trap", "release"] as const) {
    it(`${kind}: a memo keeps its last value and its readers are not woken`, () => {
      const [dep, setDep] = createSignal(0);
      const seen: number[] = [];
      let read: () => number = () => -1;
      inRoot(() => {
        const value = routedMemo(() => (dep() === 1 ? fail(kind) : dep()));
        read = value;
        routedEffect(value, (v) => {
          seen.push(v);
        });
      });
      setDep(1);
      flush();
      setDep(2);
      flush();
      expect(read()).toBe(0);
      expect(seen).toEqual([0]);
    });
  }

  it("runs no cleanup when it fails, on its re-panic or at disposal", () => {
    const [dep, setDep] = createSignal(0);
    const cleanups: number[] = [];
    inRoot(() => {
      routedRenderEffect(
        () => (dep() === 1 ? fail("plain") : dep()),
        (v) => () => {
          cleanups.push(v);
        },
      );
    });
    setDep(1);
    flush();
    setDep(2);
    flush();
    dispose?.();
    dispose = undefined;
    expect(cleanups).toEqual([]);
  });

  it("an apply that throws fails the effect: no further apply, a re-panic on the next run", () => {
    const [dep, setDep] = createSignal(0);
    const applied: number[] = [];
    inRoot(() => {
      routedEffect(dep, (v) => {
        applied.push(v);
        if (v === 1) throw new TypeError("apply");
      });
    });
    setDep(1);
    flush();
    setDep(2);
    flush();
    setDep(3);
    flush();
    expect(applied).toEqual([0, 1]);
    expect(console.error).toHaveBeenNthCalledWith(1, "panicked: apply");
    expect(console.error).toHaveBeenNthCalledWith(2, `panicked: ${REPANIC_MESSAGE}`);
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it("a healthy computation keeps running beside it", () => {
    const [dep, setDep] = createSignal(0);
    const [tick, setTick] = createSignal(0);
    const ran: number[] = [];
    inRoot(() => {
      routedMemo(() => (dep() === 1 ? fail("plain") : dep()));
      routedEffect(tick, (t) => {
        ran.push(t);
      });
    });
    setDep(1);
    flush();
    setTick(1);
    flush();
    setTick(2);
    flush();
    expect(ran).toEqual([0, 1, 2]);
  });
});

describe("a memo whose first run fails", () => {
  it("has no value: its routed readers do not run, and they never see undefined", () => {
    const [dep, setDep] = createSignal(0);
    const applied: string[] = [];
    let derivedRuns = 0;
    let read: () => string = () => STR_OK;
    inRoot(() => {
      const broken = routedMemo<string>(() => {
        dep();
        throw new TypeError("first");
      });
      read = broken;
      const derived = routedMemo(() => {
        derivedRuns += 1;
        return broken().length;
      });
      routedEffect(broken, (v) => {
        applied.push(v);
      });
      routedEffect(derived, (n) => {
        applied.push(String(n));
      });
    });
    expect(applied).toEqual([]);
    // A direct read outside a compute is a porting defect; emitted() is the read.
    expect(() => read()).toThrow(NoValueError);
    expect(portingDefects()).toBe(1);
    resetPortingDefects();
    // The failure is routed once; reading the empty memo is not another crash.
    expect(handleCrash).toHaveBeenCalledTimes(1);
    setDep(1);
    flush();
    expect(applied).toEqual([]);
    expect(derivedRuns).toBe(1);
    expect(console.error).toHaveBeenLastCalledWith(`panicked: ${REPANIC_MESSAGE}`);
    expect(handleCrash).toHaveBeenCalledTimes(2);
  });
});

describe("routing", () => {
  it("passes values through and keeps equal values from waking readers", () => {
    const [dep, setDep] = createSignal(1);
    const seen: string[] = [];
    inRoot(() => {
      const parity = routedMemo(() => (dep() % 2 === 0 ? "even" : "odd"));
      routedEffect(parity, (p, prev) => {
        seen.push(`${p}<-${String(prev)}`);
      });
    });
    setDep(3);
    flush();
    setDep(4);
    flush();
    expect(seen).toEqual(["odd<-undefined", "even<-odd"]);
    expect(handleCrash).not.toHaveBeenCalled();
  });

  it("a custom equality applies to produced values", () => {
    const [dep, setDep] = createSignal({ id: 1, n: 0 });
    let woken = 0;
    inRoot(() => {
      const item = routedMemo(dep, { equals: (a, b) => a.id === b.id });
      routedEffect(item, () => {
        woken += 1;
      });
    });
    setDep({ id: 1, n: 1 });
    flush();
    expect(woken).toBe(1);
    setDep({ id: 2, n: 1 });
    flush();
    expect(woken).toBe(2);
  });

  it("an async memo that rejects is routed like a throw and keeps its last value", async () => {
    const [dep, setDep] = createSignal(0);
    let read: () => number = () => -1;
    inRoot(() => {
      read = routedMemo(async () => {
        const value = dep();
        await Promise.resolve();
        if (value === 1) throw new TypeError("async");
        return value;
      });
      routedEffect(read, () => undefined);
    });
    await vi.waitFor(() => expect(read()).toBe(0));
    setDep(1);
    flush();
    await vi.waitFor(() => expect(console.error).toHaveBeenCalledWith("panicked: async"));
    expect(read()).toBe(0);
  });

  it("release: one error event with the thrown UnwrapJiError, no unhandledrejection, body unchanged", async () => {
    const rejections: unknown[] = [];
    const onRejection = (event: PromiseRejectionEvent): void => {
      rejections.push(event.reason);
    };
    window.addEventListener("unhandledrejection", onRejection);
    let thrown: unknown;
    const [dep, setDep] = createSignal(0);
    inRoot(() => {
      const value = routedMemo(() => {
        if (dep() === 0) return 0;
        try {
          return unwrapJi<number>(null);
        } catch (error) {
          thrown = error;
          throw error;
        }
      });
      routedEffect(value, () => undefined);
      routedEffect(value, () => undefined);
    });
    setDep(1);
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
    window.removeEventListener("unhandledrejection", onRejection);
    expect(thrown).toBeInstanceOf(UnwrapJiError);
    expect(reported).toEqual([thrown]);
    expect(reported[0]).toMatchObject({ name: "Error", message: UNWRAP_JI_MESSAGE });
    expect(rejections).toEqual([]);
    expect(document.body.innerHTML).toBe(PAGE);
  });
});

// A pending async value is not a crash.
describe("NotReadyError passes through", () => {
  it("routed readers of a pending async memo wait for it, are never failed, and see each settled value", async () => {
    const [dep, setDep] = createSignal(0);
    const seen: number[] = [];
    let resolve: (value: number) => void = () => undefined;
    inRoot(() => {
      const a = routedMemo(() => {
        dep();
        return new Promise<number>((r) => {
          resolve = r;
        });
      });
      const b = routedMemo(() => a() * 2);
      routedEffect(b, (v) => {
        seen.push(v);
      });
    });
    resolve(21);
    await vi.waitFor(() => expect(seen).toEqual([42]));
    setDep(1);
    flush();
    resolve(5);
    await vi.waitFor(() => expect(seen).toEqual([42, 10]));
    expect(console.error).not.toHaveBeenCalled();
    expect(handleCrash).not.toHaveBeenCalled();
    expect(document.body.innerHTML).toBe(PAGE);
  });
});

// Review F6: a reader that meets a never-valued memo is not failed; it runs again when its other sources change.
describe("a reader of a never-valued memo", () => {
  it("is not marked failed", () => {
    const [flag, setFlag] = createSignal(false);
    const [other, setOther] = createSignal(0);
    const seen: number[] = [];
    inRoot(() => {
      const broken = routedMemo<number>(() => {
        throw new TypeError("first");
      });
      const derived = routedMemo(() => (flag() ? broken() : 0) + other());
      routedEffect(derived, (v) => {
        seen.push(v);
      });
    });
    setFlag(true);
    flush();
    setFlag(false);
    flush();
    setOther(3);
    flush();
    expect(seen).toEqual([0, 3]);
    expect(console.error).toHaveBeenCalledExactlyOnceWith("panicked: first");
  });

  it("with a custom equality: its first value after none is compared only with values", () => {
    const [ready, setReady] = createSignal(false);
    const compared: unknown[] = [];
    const seen: number[] = [];
    inRoot(() => {
      const broken = routedMemo<number>(() => {
        throw new TypeError("first");
      });
      const derived = routedMemo(() => (ready() ? 1 : broken()), {
        equals: (a, b) => {
          compared.push(a, b);
          return a === b;
        },
      });
      routedEffect(derived, (v) => {
        seen.push(v);
      });
    });
    setReady(true);
    flush();
    expect(seen).toEqual([1]);
    expect(compared).toEqual([]);
  });
});

describe("routedOnSettled", () => {
  it("routes a throw: the rest keeps running, nothing reaches a boundary", () => {
    const [tick, setTick] = createSignal(0);
    const ran: number[] = [];
    inRoot(() => {
      routedOnSettled(() => {
        throw new TypeError("settled");
      });
      routedEffect(tick, (t) => {
        ran.push(t);
      });
    });
    setTick(1);
    flush();
    expect(ran).toEqual([0, 1]);
    expect(console.error).toHaveBeenCalledExactlyOnceWith("panicked: settled");
    expect(handleCrash).toHaveBeenCalledTimes(1);
  });

  it("runs the returned cleanup at disposal, and routes a throw from it", () => {
    const cleaned: string[] = [];
    inRoot(() => {
      routedOnSettled(() => () => {
        cleaned.push("a");
      });
      routedOnSettled(() => () => {
        throw new TypeError("cleanup");
      });
    });
    dispose?.();
    dispose = undefined;
    expect(cleaned).toEqual(["a"]);
    expect(console.error).toHaveBeenCalledExactlyOnceWith("panicked: cleanup");
  });
});

// Why a routed body owns nothing: Solid disposes what a computation's last run owned
// (onCleanup handlers, child computations) when the computation re-runs, before the wrapper's body is called. A
// body that owned work would lose it on the failing run and again on the re-panic run.
describe("why a routed body owns nothing", () => {
  it("a body that registers a cleanup and owns a child loses both on the failing run (each child is a porting defect)", () => {
    const [dep, setDep] = createSignal(0);
    const [tick, setTick] = createSignal(0);
    const log: string[] = [];
    inRoot(() => {
      routedMemo(() => {
        const run = dep();
        onCleanup(() => log.push(`cleanup ${run}`));
        routedEffect(tick, (t) => {
          log.push(`child ${run} tick ${t}`);
        });
        if (run === 1) throw new TypeError("fail");
        return run;
      });
    });
    setDep(1);
    flush();
    log.push("after fail");
    setTick(1);
    flush();
    log.push("repanic run");
    setDep(2);
    flush();
    setTick(2);
    flush();
    expect(log).toEqual(["child 0 tick 0", "cleanup 0", "child 1 tick 0", "after fail", "child 1 tick 1", "repanic run", "cleanup 1"]);
    expect(portingDefects()).toBe(2);
    resetPortingDefects();
  });
});

// A routed* call inside a routed body is a porting defect, counted once, and then proceeds.
describe("the depth guard", () => {
  const calls: [string, () => void][] = [
    ["routedOnCleanup", () => routedOnCleanup(() => undefined)],
    ["routedMemo", () => void routedMemo(() => 1)],
    ["routedEffect", () => routedEffect(() => 1, () => undefined)],
    ["routedRenderEffect", () => routedRenderEffect(() => 1, () => undefined)],
    ["routedOnSettled", () => routedOnSettled(() => undefined)],
  ];
  for (const [name, call] of calls) {
    it(`${name} inside a routed body counts one porting defect`, () => {
      inRoot(() => {
        routedMemo(() => {
          call();
          return 0;
        });
      });
      expect(portingDefects()).toBe(1);
      resetPortingDefects();
    });

    it(`${name} through a helper called from a routed apply counts one porting defect`, () => {
      const helper = (): void => call();
      inRoot(() => {
        routedEffect(
          () => 0,
          () => {
            helper();
          },
        );
      });
      expect(portingDefects()).toBe(1);
      resetPortingDefects();
    });

    it(`${name} in a component body is not a defect`, () => {
      inRoot(call);
      expect(portingDefects()).toBe(0);
    });

    // The guard also covers an apply-returned cleanup, a settled callback and a routedOnCleanup fn.
    it(`${name} inside an effect's returned cleanup counts one porting defect`, () => {
      const [dep, setDep] = createSignal(0);
      inRoot(() => {
        routedEffect(dep, (v) => (v === 0 ? () => call() : undefined));
      });
      setDep(1);
      flush();
      expect(portingDefects()).toBe(1);
      resetPortingDefects();
    });

    it(`${name} inside a routedOnSettled callback counts one porting defect`, () => {
      inRoot(() => {
        routedOnSettled(() => {
          call();
        });
      });
      expect(portingDefects()).toBe(1);
      resetPortingDefects();
    });

    it(`${name} inside a routedOnCleanup fn counts one porting defect`, () => {
      inRoot(() => {
        routedOnCleanup(() => call());
      });
      dispose?.();
      dispose = undefined;
      expect(portingDefects()).toBe(1);
      resetPortingDefects();
    });
  }
});

// A settled callback that reads a memo with no value directly ends quietly
// (no crash outcome) and counts one porting defect; one that meets a pending value runs again once it lands.
describe("routedOnSettled reads", () => {
  it("a direct read of a never-valued memo: no overlay, the callback ends, one porting defect", () => {
    const seen: string[] = [];
    inRoot(() => {
      const broken = routedMemo<string>(() => unwrapJi<string>(null));
      routedOnSettled(() => {
        seen.push(broken());
      });
    });
    expect(seen).toEqual([]);
    expect(handleCrash).toHaveBeenCalledTimes(1);
    expect(document.body.innerHTML).toBe(PAGE);
    expect(console.error).not.toHaveBeenCalled();
    expect(portingDefects()).toBe(1);
    resetPortingDefects();
  });

  it("a pending async memo: no crash; the callback sees the value once it lands", async () => {
    const seen: number[] = [];
    let resolve: (value: number) => void = () => undefined;
    inRoot(() => {
      const pending = routedMemo(
        () =>
          new Promise<number>((r) => {
            resolve = r;
          }),
      );
      routedOnSettled(() => {
        seen.push(pending());
      });
    });
    resolve(7);
    await vi.waitFor(() => {
      flush();
      expect(seen).toEqual([7]);
    });
    expect(handleCrash).not.toHaveBeenCalled();
    expect(document.body.innerHTML).toBe(PAGE);
  });
});

describe("routedOnCleanup", () => {
  it("runs at disposal; a throw goes to handleCrash once and reaches no boundary", () => {
    const ran: string[] = [];
    inRoot(() => {
      routedOnCleanup(() => {
        ran.push("a");
      });
      routedOnCleanup(() => {
        throw new TypeError("drop");
      });
    });
    dispose?.();
    dispose = undefined;
    expect(ran).toEqual(["a"]);
    expect(handleCrash).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledExactlyOnceWith("panicked: drop");
    expect(portingDefects()).toBe(0);
  });
});

// Solid runs the previous apply-returned cleanup before the next apply, so when a
// compute succeeds and the new apply throws, the previous cleanup has already run.
describe("cleanup order around a failing apply", () => {
  it("the previous cleanup runs before the apply that throws; the failed apply's own cleanup never runs", () => {
    const [dep, setDep] = createSignal(0);
    const log: string[] = [];
    inRoot(() => {
      routedEffect(dep, (v) => {
        log.push(`apply ${v}`);
        if (v === 1) throw new TypeError("apply");
        return () => log.push(`cleanup ${v}`);
      });
    });
    setDep(1);
    flush();
    setDep(2);
    flush();
    dispose?.();
    dispose = undefined;
    expect(log).toEqual(["apply 0", "cleanup 0", "apply 1"]);
  });
});

describe("emitted() on an accessor it does not know", () => {
  it("reads the accessor itself (the brand makes this unreachable from typed code)", () => {
    const plain = (() => 5) as RoutedAccessor<number>;
    expect(emitted(plain)).toBe(5);
  });
});

// The guard compares owners per frame, and counts a creation with no owner.
describe("the owner guard", () => {
  it("a routedEffect created after an await in an async memo body: one porting defect", async () => {
    let done: () => void = () => undefined;
    const finished = new Promise<void>((r) => {
      done = r;
    });
    inRoot(() => {
      routedMemo(async () => {
        await Promise.resolve();
        routedEffect(() => 1, () => undefined);
        done();
        return 1;
      });
    });
    await finished;
    expect(portingDefects()).toBe(1);
    resetPortingDefects();
  });

  it("a routedEffect created in a click handler: one porting defect", () => {
    const button = document.createElement("button");
    button.addEventListener("click", () => routedEffect(() => 1, () => undefined));
    document.body.append(button);
    button.click();
    expect(portingDefects()).toBe(1);
    resetPortingDefects();
  });

  it("a routed compute that pulls another routed memo (first read, and a recompute on pull) is not a defect", () => {
    const [dep, setDep] = createSignal(1);
    const seen: number[] = [];
    inRoot(() => {
      const a = routedMemo(() => dep() * 2);
      const b = routedMemo(() => a() + 1);
      routedEffect(b, (v) => {
        seen.push(v);
      });
    });
    setDep(2);
    flush();
    expect(seen).toEqual([3, 5]);
    expect(portingDefects()).toBe(0);
  });
});

// Only a compute reads a routed memo directly; a cleanup never shows the overlay.
describe("reads outside a compute", () => {
  it("P1: routedOnCleanup reads a never-valued memo directly: no overlay, no console line, one porting defect", () => {
    inRoot(() => {
      const broken = routedMemo<string>(() => unwrapJi<string>(null));
      routedOnCleanup(() => {
        broken();
      });
    });
    dispose?.();
    dispose = undefined;
    expect(document.body.innerHTML).toBe(PAGE);
    expect(console.error).not.toHaveBeenCalled();
    expect(portingDefects()).toBe(1);
    resetPortingDefects();
  });

  it("P1 through emitted(): no defect, and the cleanup runs to its end", () => {
    const ran: string[] = [];
    inRoot(() => {
      const broken = routedMemo<string>(() => unwrapJi<string>(null));
      routedOnCleanup(() => {
        ran.push(String(emitted(broken)));
        ran.push("end");
      });
    });
    dispose?.();
    dispose = undefined;
    expect(ran).toEqual(["undefined", "end"]);
    expect(portingDefects()).toBe(0);
  });

  it("P1b: routedOnCleanup reads a pending memo: no overlay, one porting defect, disposal completes", () => {
    const ran: string[] = [];
    inRoot(() => {
      const pending = routedMemo(() => new Promise<number>(() => undefined));
      routedOnCleanup(() => {
        ran.push(String(pending()));
      });
      routedOnCleanup(() => {
        ran.push("sibling");
      });
    });
    dispose?.();
    dispose = undefined;
    expect(ran).toEqual(["sibling"]);
    expect(handleCrash).not.toHaveBeenCalled();
    expect(document.body.innerHTML).toBe(PAGE);
    expect(portingDefects()).toBe(1);
    resetPortingDefects();
  });

  it("P3: an apply dispatches a click whose handler reads a never-valued memo directly: one porting defect", () => {
    const button = document.createElement("button");
    document.body.append(button);
    inRoot(() => {
      const broken = routedMemo<string>(() => unwrapJi<string>(null));
      button.addEventListener("click", () => {
        try {
          broken();
        } catch (error) {
          if (!(error instanceof NoValueError)) throw error;
        }
      });
      routedEffect(
        () => 0,
        () => {
          button.click();
        },
      );
    });
    expect(portingDefects()).toBe(1);
    resetPortingDefects();
  });

  it("an apply reads a never-valued memo directly: one defect, no overlay, the effect is not failed", () => {
    const [dep, setDep] = createSignal(0);
    const applied: number[] = [];
    inRoot(() => {
      const broken = routedMemo<string>(() => unwrapJi<string>(null));
      routedEffect(dep, (v) => {
        if (v === 0) broken();
        applied.push(v);
      });
    });
    expect(portingDefects()).toBe(1);
    resetPortingDefects();
    setDep(1);
    flush();
    expect(applied).toEqual([1]);
    expect(console.error).not.toHaveBeenCalled();
    expect(document.body.innerHTML).toBe(PAGE);
  });
});

// An effect whose compute meets "no value" keeps its last computed value.
describe("an effect that meets no value keeps its last computed value", () => {
  type Value = number | { n: number };
  function setup(zero: Value, other: Value) {
    const [flag, setFlag] = createSignal(false);
    const [dep, setDep] = createSignal<Value>(zero);
    const log: string[] = [];
    inRoot(() => {
      const broken = routedMemo<Value>(() => {
        throw new TypeError("first");
      });
      routedEffect(
        () => (flag() ? broken() : dep()),
        (v) => {
          log.push(`apply ${String(v === other ? "other" : "zero")}`);
          return () => log.push(`cleanup ${String(v === other ? "other" : "zero")}`);
        },
      );
    });
    return { log, setFlag, setDep };
  }

  it("P6: no value, then the same value again: apply once; a real change then gives cleanup and apply", () => {
    const { log, setFlag, setDep } = setup(0, 5);
    setFlag(true);
    flush();
    setFlag(false);
    flush();
    expect(log).toEqual(["apply zero"]);
    setDep(5);
    flush();
    expect(log).toEqual(["apply zero", "cleanup zero", "apply other"]);
  });

  it("an object value (same reference) behaves the same", () => {
    const zero = { n: 0 };
    const other = { n: 5 };
    const { log, setFlag, setDep } = setup(zero, other);
    setFlag(true);
    flush();
    setFlag(false);
    flush();
    expect(log).toEqual(["apply zero"]);
    setDep(other);
    flush();
    expect(log).toEqual(["apply zero", "cleanup zero", "apply other"]);
  });

  it("a failed effect's re-panic run: no cleanup, no apply, one re-panic", () => {
    const [dep, setDep] = createSignal(0);
    const log: string[] = [];
    inRoot(() => {
      routedEffect(
        () => {
          if (dep() === 1) throw new TypeError("fail");
          return dep();
        },
        (v) => {
          log.push(`apply ${v}`);
          return () => log.push(`cleanup ${v}`);
        },
      );
    });
    setDep(1);
    flush();
    setDep(2);
    flush();
    expect(log).toEqual(["apply 0"]);
    expect(console.error).toHaveBeenNthCalledWith(2, `panicked: ${REPANIC_MESSAGE}`);
    expect(console.error).toHaveBeenCalledTimes(2);
  });
});

describe("cleanups and values around a crash", () => {
  it("R1 (probe C4): disposed between a kept-value compute and its apply, the effect still runs its owed cleanup", () => {
    const [flag, setFlag] = createSignal(false);
    const log: string[] = [];
    let disposeInner: () => void = () => undefined;
    inRoot(() => {
      const broken = routedMemo<number>(() => {
        throw new TypeError("x");
      });
      createRoot((d) => {
        disposeInner = d;
        routedEffect(
          () => (flag() ? broken() : 0),
          (v) => {
            log.push(`apply ${v}`);
            return () => log.push(`cleanup ${v}`);
          },
        );
      });
      routedRenderEffect(flag, (f) => {
        if (f) {
          log.push("dispose");
          disposeInner();
        }
      });
    });
    setFlag(true);
    flush();
    expect(log).toEqual(["apply 0", "dispose", "cleanup 0"]);
    expect(portingDefects()).toBe(0);
  });

  it("R5: after a no-value episode and a real change, an identical value from another source re-applies", () => {
    const [flag, setFlag] = createSignal(false);
    const [dep, setDep] = createSignal(0);
    const [other, setOther] = createSignal(0);
    const log: string[] = [];
    inRoot(() => {
      const broken = routedMemo<number>(() => {
        throw new TypeError("x");
      });
      routedEffect(
        () => (flag() ? broken() : dep() + other() * 0),
        (v) => {
          log.push(`apply ${v}`);
          return () => log.push(`cleanup ${v}`);
        },
      );
    });
    setFlag(true);
    flush();
    setFlag(false);
    flush();
    setDep(1);
    flush();
    setOther(1);
    flush();
    expect(log).toEqual(["apply 0", "cleanup 0", "apply 1", "cleanup 1", "apply 1"]);
  });

  it("R9: a compute that reads a never-valued memo inside untrack() counts one defect (no later wake)", () => {
    inRoot(() => {
      const broken = routedMemo<number>(() => {
        throw new TypeError("x");
      });
      routedMemo(() => untrack(() => broken()));
    });
    expect(portingDefects()).toBe(1);
    resetPortingDefects();
  });

  // R4: the cleanup an effect's apply or a settled callback returns routes reads like routedOnCleanup.
  const cleanupKinds: [string, (read: () => void) => void][] = [
    ["effect cleanup", (read) => routedEffect(() => 0, () => () => read())],
    ["settled cleanup", (read) => routedOnSettled(() => () => read())],
  ];
  for (const [kind, register] of cleanupKinds) {
    it(`${kind}: a direct read of a never-valued memo is one defect, no overlay`, () => {
      inRoot(() => {
        const broken = routedMemo<string>(() => unwrapJi<string>(null));
        register(() => void broken());
      });
      dispose?.();
      dispose = undefined;
      expect(document.body.innerHTML).toBe(PAGE);
      expect(console.error).not.toHaveBeenCalled();
      expect(portingDefects()).toBe(1);
      resetPortingDefects();
    });

    it(`${kind}: a pending read is one defect and never reaches handleCrash`, () => {
      inRoot(() => {
        const pending = routedMemo(() => new Promise<number>(() => undefined));
        register(() => void pending());
      });
      dispose?.();
      dispose = undefined;
      expect(handleCrash).not.toHaveBeenCalled();
      expect(document.body.innerHTML).toBe(PAGE);
      expect(portingDefects()).toBe(1);
      resetPortingDefects();
    });
  }
});
