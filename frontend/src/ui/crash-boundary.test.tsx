// Cases of the top-level crash boundary: routed computations keep the page running after a crash, the
// backstop and its counter, and the three-site release test.
import { render, type JSX } from "@solidjs/web";
import { children, createMemo, createSignal, flush, Loading, onSettled, Show } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createUnwrapJi,
  panic,
  PanicError,
  PANIC_MESSAGE_HTML,
  PORTING_DEFECT_COUNT_PROPERTY,
  portingDefects,
  resetPortingDefects,
  UNWRAP_JI_MESSAGE,
  UnwrapJiError,
} from "../lib/crash";
import { emitted, NoValueError, routedEffect, routedMemo, routedOnCleanup, routedOnSettled } from "../lib/routed";
import { CrashBoundary } from "./crash-boundary";

// The panic mode of the build under test (lib/env PANIC_MODE); a release build, and so its unwrap_ji, always traps.
const build = vi.hoisted((): { panic: "overlay" | "trap" } => ({ panic: "overlay" }));
vi.mock("../lib/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/env")>()),
  get PANIC_MODE() {
    return build.panic;
  },
}));

const STR_VALUE = "value";
const STR_GO = "go";

let dispose: (() => void) | undefined;
let reported: unknown[] = [];
const onWindowError = (event: ErrorEvent): void => {
  reported.push(event.error);
  // Keeps jsdom from printing the uncaught error; the browser would print it.
  event.preventDefault();
};

beforeEach(() => {
  build.panic = "overlay";
  reported = [];
  window.addEventListener("error", onWindowError);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  // These cases reach the backstop on purpose; ui/testing.ts asserts the counter is zero after every other test.
  resetPortingDefects();
  window.removeEventListener("error", onWindowError);
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

/** Mounts a page under the boundary into a container that is the whole page, as an entry does. */
function mountPage(view: () => ReturnType<typeof CrashBoundary>): HTMLElement {
  document.body.innerHTML = '<div id="root"></div>';
  const root = document.getElementById("root");
  if (root === null) throw new Error("no root");
  dispose = render(view, root);
  flush();
  return root;
}

type Failing = "plain" | "panic" | "trap" | "release";
const releaseFamily = createUnwrapJi("release");
function fail(kind: Failing): string {
  build.panic = kind === "trap" || kind === "release" ? "trap" : "overlay";
  if (kind === "plain") throw new TypeError("x");
  if (kind === "panic" || kind === "trap") return panic("p");
  return releaseFamily.unwrapJi<string>(null);
}

// After a crash the rest of the page keeps running,
// as every other Rust task did.
describe("CrashBoundary with routed computations: the rest of the page after a crash", () => {
  for (const kind of ["plain", "panic", "trap", "release"] as const) {
    it(`${kind}: sibling effects keep running`, () => {
      const [bad, setBad] = createSignal(false);
      const [tick, setTick] = createSignal(0);
      const ran: number[] = [];
      function Crashy() {
        const value = routedMemo(() => (bad() ? fail(kind) : STR_VALUE));
        return <p>{value()}</p>;
      }
      function Other() {
        routedEffect(tick, (t) => {
          ran.push(t);
        });
        const t10 = routedMemo(() => tick() * 10);
        routedEffect(t10, (t) => {
          ran.push(t);
        });
        return <span>{tick()}</span>;
      }
      mountPage(() => (
        <CrashBoundary>
          <Other />
          <Crashy />
        </CrashBoundary>
      ));
      setBad(true);
      flush();
      setTick(1);
      flush();
      setTick(2);
      flush();
      expect(ran).toEqual([0, 0, 1, 10, 2, 20]);
      expect(portingDefects()).toBe(0);
    });
  }

  it("release: the page keeps updating after the crash", () => {
    const [bad, setBad] = createSignal(false);
    const [other, setOther] = createSignal("a");
    function Page() {
      const value = routedMemo(() => (bad() ? fail("release") : STR_VALUE));
      return (
        <main>
          <p id="v">{value()}</p>
          <p id="o">{other()}</p>
        </main>
      );
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    setBad(true);
    flush();
    setOther("b");
    flush();
    expect(document.getElementById("o")?.textContent).toBe("b");
    expect(document.getElementById("v")?.textContent).toBe(STR_VALUE);
    expect(reported).toHaveLength(1);
    expect(document.querySelector("panic-message")).toBeNull();
    expect(portingDefects()).toBe(0);
  });
});

describe("CrashBoundary with routed computations: pending values and settled callbacks", () => {
  it("a pending async memo read in JSX under <Loading> is not a crash", async () => {
    let resolve: (value: string) => void = () => undefined;
    function Page() {
      const value = routedMemo(
        () =>
          new Promise<string>((r) => {
            resolve = r;
          }),
      );
      return (
        <Loading fallback="">
          <p id="v">{value()}</p>
        </Loading>
      );
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    resolve(STR_VALUE);
    await vi.waitFor(() => {
      flush();
      expect(document.getElementById("v")?.textContent).toBe(STR_VALUE);
    });
    expect(console.error).not.toHaveBeenCalled();
    expect(portingDefects()).toBe(0);
  });

  it("a throw in routedOnSettled: overlay once, the rest of the page keeps running, no backstop", () => {
    const [tick, setTick] = createSignal(0);
    const ran: number[] = [];
    function Page() {
      routedOnSettled(() => {
        throw new TypeError("settled");
      });
      routedEffect(tick, (t) => {
        ran.push(t);
      });
      return <span>{tick()}</span>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    setTick(1);
    flush();
    setTick(2);
    flush();
    expect(ran).toEqual([0, 1, 2]);
    expect(console.error).toHaveBeenCalledExactlyOnceWith("panicked: settled");
    expect(portingDefects()).toBe(0);
  });
});

// A routed memo returns data; the subtree that depends on it belongs to the control flow
// that reads it, so it stays live when the memo fails, as a dominator child did.
describe("a subtree under a control flow reading a failing memo (Q1 parity)", () => {
  it("stays live, keeps its cleanup unrun and its DOM unchanged, on the failure and after the re-panic", () => {
    const [dep, setDep] = createSignal(0);
    const [tick, setTick] = createSignal(0);
    const ticks: number[] = [];
    const cleaned: string[] = [];
    function Child(props: { value: number }) {
      routedEffect(tick, (t) => {
        ticks.push(t);
      });
      routedOnCleanup(() => cleaned.push("child"));
      return (
        <p id="c">
          {props.value}:{tick()}
        </p>
      );
    }
    function Page() {
      const data = routedMemo<number>(() => (dep() === 1 ? fail("plain").length : 10 + dep()));
      return <Show when={emitted(data)}>{(value) => <Child value={value()} />}</Show>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    const child = document.getElementById("c");
    setDep(1);
    flush();
    setTick(1);
    flush();
    expect(ticks).toEqual([0, 1]);
    expect(cleaned).toEqual([]);
    expect(child?.isConnected).toBe(false); // the overlay replaced the body; the node itself is untouched
    expect(child?.textContent).toBe("10:1");
    setDep(2);
    flush();
    setTick(2);
    flush();
    expect(ticks).toEqual([0, 1, 2]);
    expect(cleaned).toEqual([]);
    expect(child?.textContent).toBe("10:2");
    expect(console.error).toHaveBeenCalledTimes(2);
    expect(portingDefects()).toBe(0);
  });
});

// Outside a compute a routed memo is read through emitted().
describe("emitted(): a memo whose first run fails, read in JSX", () => {
  for (const kind of ["plain", "panic", "trap", "release"] as const) {
    it(`${kind}: an empty binding, the rest of the page live, one crash outcome, no defect; then one re-panic`, () => {
      const [dep, setDep] = createSignal(0);
      const [tick, setTick] = createSignal(0);
      const ran: number[] = [];
      let binding: HTMLElement | undefined;
      function Page() {
        const value = routedMemo(() => {
          dep();
          return fail(kind);
        });
        routedEffect(tick, (t) => {
          ran.push(t);
        });
        return (
          <main>
            <p id="a">{tick()}</p>
            <p
              id="b"
              ref={(el) => {
                binding = el;
              }}
            >
              {emitted(value)}
            </p>
          </main>
        );
      }
      mountPage(() => (
        <CrashBoundary>
          <Page />
        </CrashBoundary>
      ));
      expect(binding?.outerHTML).toBe('<p id="b"></p>');
      setTick(1);
      flush();
      setTick(2);
      flush();
      expect(ran).toEqual([0, 1, 2]);
      expect(portingDefects()).toBe(0);
      const traps = kind === "trap" || kind === "release";
      if (traps) {
        expect(document.getElementById("b")?.outerHTML).toBe('<p id="b"></p>');
        expect(document.getElementById("a")?.textContent).toBe("2");
        expect(reported).toHaveLength(1);
        expect(console.error).not.toHaveBeenCalled();
      } else {
        expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
        expect(console.error).toHaveBeenCalledTimes(1);
      }
      setDep(1);
      flush();
      setTick(3);
      flush();
      expect(ran).toEqual([0, 1, 2, 3]);
      const errorLines = traps ? 0 : 2;
      expect(console.error).toHaveBeenCalledTimes(errorLines);
      // The re-panic is a plain panic: the overlay again, or a second uncaught error; the binding is still empty.
      expect(reported).toHaveLength(traps ? 2 : 0);
      expect(binding?.outerHTML).toBe('<p id="b"></p>');
      if (traps) expect(document.getElementById("a")?.textContent).toBe("3");
      else expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
      setDep(2);
      flush();
      expect(console.error).toHaveBeenCalledTimes(errorLines);
      expect(reported).toHaveLength(traps ? 2 : 0);
      expect(portingDefects()).toBe(0);
    });
  }

  it("a memo that had a value and then fails keeps showing the old value", () => {
    const [dep, setDep] = createSignal(0);
    function Page() {
      const value = routedMemo(() => (dep() === 1 ? fail("release") : `v${dep()}`));
      return <p id="b">{emitted(value)}</p>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    setDep(1);
    flush();
    expect(document.getElementById("b")?.textContent).toBe("v0");
    expect(portingDefects()).toBe(0);
  });

  it("a derived memo with no value fills in once its source gets one (emitted tracks)", () => {
    const [ready, setReady] = createSignal(false);
    function Page() {
      const broken = routedMemo<number>(() => fail("release").length);
      const source = routedMemo(() => (ready() ? 2 : broken()));
      const derived = routedMemo(() => source() * 10);
      return <p id="b">{emitted(derived)}</p>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    expect(document.getElementById("b")?.textContent).toBe("");
    setReady(true);
    flush();
    expect(document.getElementById("b")?.textContent).toBe("20");
    expect(portingDefects()).toBe(0);
  });

  it("an attribute is left out and a child is not rendered until there is a value; siblings keep their order", () => {
    const [ready, setReady] = createSignal(false);
    function Child() {
      return <i id="child">{STR_VALUE}</i>;
    }
    function Page() {
      const broken = routedMemo<string>(() => fail("release"));
      const cls = routedMemo(() => (ready() ? "on" : broken()));
      const item = routedMemo(() => (ready() ? 1 : broken().length));
      return (
        <main id="m" class={emitted(cls)}>
          <b />
          {emitted(item) !== undefined && <Child />}
          <u />
        </main>
      );
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    const main = document.getElementById("m");
    expect(main?.hasAttribute("class")).toBe(false);
    expect(main?.innerHTML).toBe("<b></b><u></u>");
    setReady(true);
    flush();
    expect(main?.getAttribute("class")).toBe("on");
    expect(main?.innerHTML).toBe(`<b></b><i id="child">${STR_VALUE}</i><u></u>`);
    expect(portingDefects()).toBe(0);
  });

  it("a direct read in a click handler of a memo with no value is a porting defect", () => {
    function Page() {
      const value = routedMemo<string>(() => fail("release"));
      return (
        <button type="button" id="go" onClick={() => value()}>
          {STR_GO}
        </button>
      );
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    document.getElementById("go")?.click();
    expect(portingDefects()).toBe(1);
  });

  it("a pending async memo through emitted() inside <Loading>: the fallback, then the value", async () => {
    let resolve: (value: string) => void = () => undefined;
    function Page() {
      const value = routedMemo(
        () =>
          new Promise<string>((r) => {
            resolve = r;
          }),
      );
      return (
        <Loading fallback={<i id="f">{STR_GO}</i>}>
          <p id="v">{emitted(value)}</p>
        </Loading>
      );
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    expect(document.getElementById("f")).not.toBeNull();
    resolve(STR_VALUE);
    await vi.waitFor(() => {
      flush();
      expect(document.getElementById("v")?.textContent).toBe(STR_VALUE);
    });
    expect(console.error).not.toHaveBeenCalled();
    expect(portingDefects()).toBe(0);
  });
});

// A routed compute that wakes a lazy children() memo builds the
// child in that memo's owner, not in the body, so the child's own routed memo is not a defect, in either order.
describe("children() woken by a routed compute", () => {
  for (const order of ["compute first", "JSX first"] as const) {
    it(`${order}: the child's routed memo works and is not a defect`, () => {
      const applied: string[] = [];
      function Child() {
        const m = routedMemo(() => 1);
        return <i id="child">{emitted(m)}</i>;
      }
      function Wrapper(props: { children: JSX.Element }) {
        const resolved = children(() => props.children);
        if (order === "JSX first") {
          const view = <div>{resolved()}</div>;
          routedEffect(
            () => resolved(),
            (v) => {
              applied.push(typeof v);
            },
          );
          return view;
        }
        routedEffect(
          () => resolved(),
          (v) => {
            applied.push(typeof v);
          },
        );
        return <div>{resolved()}</div>;
      }
      mountPage(() => (
        <CrashBoundary>
          <Wrapper>
            <Child />
          </Wrapper>
        </CrashBoundary>
      ));
      expect(document.getElementById("child")?.textContent).toBe("1");
      expect(applied).toEqual(["object"]);
      expect(portingDefects()).toBe(0);
    });
  }

  it("inside that child, a direct read of a never-valued memo is a defect", () => {
    function Child() {
      const broken = routedMemo<string>(() => fail("release"));
      try {
        broken();
      } catch (error) {
        if (!(error instanceof NoValueError)) throw error;
      }
      return <i id="child" />;
    }
    function Wrapper(props: { children: JSX.Element }) {
      const resolved = children(() => props.children);
      routedEffect(
        () => resolved(),
        () => undefined,
      );
      return <div>{resolved()}</div>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Wrapper>
          <Child />
        </Wrapper>
      </CrashBoundary>
    ));
    expect(document.getElementById("child")).not.toBeNull();
    expect(portingDefects()).toBe(1);
  });
});

describe("CrashBoundary backstop", () => {
  it("an unwrapped throw holds the page and counts once", () => {
    const [bad, setBad] = createSignal(false);
    const [tick, setTick] = createSignal(0);
    const ran: number[] = [];
    function Crashy() {
      // A Solid memo the wrappers do not route, standing for a compiler-made JSX expression.
      const value = createMemo(() => (bad() ? fail("release") : STR_VALUE));
      return <p>{value()}</p>;
    }
    function Other() {
      routedEffect(tick, (t) => {
        ran.push(t);
      });
      return <span>{tick()}</span>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Other />
        <Crashy />
      </CrashBoundary>
    ));
    setBad(true);
    flush();
    setTick(1);
    flush();
    expect(ran).toEqual([0]);
    expect(portingDefects()).toBe(1);
    expect(Reflect.get(window, PORTING_DEFECT_COUNT_PROPERTY)).toBe(1);
    expect(reported).toHaveLength(1);
  });

  it("a direct JSX read of a routed memo that never produced a value: the hold, one count, no second crash", () => {
    const [tick, setTick] = createSignal(0);
    const ran: number[] = [];
    function Other() {
      routedEffect(tick, (t) => {
        ran.push(t);
      });
      return <span>{tick()}</span>;
    }
    function Page() {
      const value = routedMemo<string>(() => fail("release"));
      return <p>{value()}</p>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Other />
        <Page />
      </CrashBoundary>
    ));
    setTick(1);
    flush();
    // The hold: <Errored> stops every computation under it, the sibling's first apply included.
    expect(ran).toEqual([]);
    expect(portingDefects()).toBe(1);
    expect(reported).toHaveLength(1);
  });

  it("a NoValueError not counted at the read (thrown by an unrouted computation) is counted once by the backstop", () => {
    function Page() {
      const value = createMemo((): string => {
        throw new NoValueError();
      });
      return <p>{value()}</p>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    expect(portingDefects()).toBe(1);
    expect(console.error).not.toHaveBeenCalled();
    expect(document.querySelector("panic-message")).toBeNull();
  });
});

describe("CrashBoundary mounted", () => {
  it("renders its children and defines <panic-message>", () => {
    const root = mountPage(() => (
      <CrashBoundary>
        <p>{STR_VALUE}</p>
      </CrashBoundary>
    ));
    expect(root.innerHTML).toBe(`<p>${STR_VALUE}</p>`);
    expect(customElements.get("panic-message")).toBeDefined();
  });

  it("a plain error in a tracked computation: overlay, children not disposed", () => {
    const cleanups: string[] = [];
    const [n, setN] = createSignal(0);
    function Page() {
      onSettled(() => () => cleanups.push("page"));
      const value = routedMemo(() => {
        if (n() === 1) throw new TypeError("bad index");
        return n();
      });
      return <p>{value()}</p>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    setN(1);
    flush();
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    expect(console.error).toHaveBeenCalledWith("panicked: bad index");
    // Nothing is torn down after a crash: the Rust apps ran no destructor.
    expect(cleanups).toEqual([]);
  });

  it("a panic in a tracked computation: the body is replaced once, by panic() itself", () => {
    const [n, setN] = createSignal(0);
    const bodyWrites = vi.fn();
    function Page() {
      const value = routedMemo(() => (n() === 1 ? panic("todo") : n()));
      return <p>{value()}</p>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    new MutationObserver(bodyWrites).observe(document.body, { childList: true });
    setN(1);
    flush();
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith("panicked: todo");
    return Promise.resolve().then(() => expect(bodyWrites).toHaveBeenCalledTimes(1));
  });
});

// In a sandbox or release build a plain panic traps. Each site gives exactly one uncaught error, the
// page stays as it was, and it keeps working.
describe("trap mode: a panic at each throw site", () => {
  const rejections: unknown[] = [];
  const onRejection = (reason: unknown): void => {
    rejections.push(reason);
  };
  // jsdom has no unhandledrejection event: Node's own is the console line the browser would print. Vitest's listener
  // is set aside, or it fails the run for the rejection this case is about.
  let others: NodeJS.UnhandledRejectionListener[] = [];
  beforeEach(() => {
    build.panic = "trap";
    rejections.length = 0;
    others = process.listeners("unhandledRejection");
    process.removeAllListeners("unhandledRejection");
    process.on("unhandledRejection", onRejection);
  });
  afterEach(() => {
    process.removeAllListeners("unhandledRejection");
    for (const listener of others) process.on("unhandledRejection", listener);
  });

  function setup() {
    const [bad, setBad] = createSignal(false);
    const [count, setCount] = createSignal(0);
    const cleanups: string[] = [];
    function Page() {
      routedOnCleanup(() => cleanups.push("page"));
      const label = routedMemo(() => (bad() ? panic("memo") : STR_VALUE));
      const continueAfterAwait = async (): Promise<void> => {
        await Promise.resolve();
        panic("await");
      };
      return (
        <main>
          <p>{emitted(label)}</p>
          <button type="button" id="handler" onClick={() => panic("handler")}>
            {STR_GO}
          </button>
          <button type="button" id="async" onClick={() => void continueAfterAwait()}>
            {STR_GO}
          </button>
          <button type="button" id="count" onClick={() => setCount((n) => n + 1)}>
            {count()}
          </button>
        </main>
      );
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    const before = document.body.innerHTML;
    const click = (id: string): void => {
      const el = document.getElementById(id);
      if (!(el instanceof HTMLButtonElement)) throw new Error(id);
      el.click();
      flush();
    };
    const expectAlive = (): void => {
      expect(document.body.innerHTML).toBe(before);
      expect(cleanups).toEqual([]);
      expect(console.error).not.toHaveBeenCalled();
      expect(portingDefects()).toBe(0);
      click("count");
      expect(document.getElementById("count")?.textContent).toBe("1");
    };
    return { setBad, click, expectAlive };
  }

  const turn = (): Promise<void> => new Promise((resolve) => void setTimeout(resolve, 0));

  it("event handler: uncaught by itself, not reported a second time", async () => {
    const page = setup();
    page.click("handler");
    await turn();
    expect(reported).toEqual([new PanicError("handler")]);
    expect(rejections).toEqual([]);
    page.expectAlive();
  });

  it("after an await: one unhandled rejection, no error event beside it", async () => {
    const page = setup();
    page.click("async");
    await turn();
    expect(rejections).toEqual([new PanicError("await")]);
    expect(reported).toEqual([]);
    page.expectAlive();
  });

  it("routed computation: reported once", async () => {
    const page = setup();
    page.setBad(true);
    flush();
    await turn();
    expect(reported).toEqual([new PanicError("memo")]);
    expect(rejections).toEqual([]);
    page.expectAlive();
  });

  it("backstop: reported once, what was rendered stays, one porting defect", () => {
    const [bad, setBad] = createSignal(false);
    function Page() {
      const value = createMemo(() => (bad() ? panic("jsx") : STR_VALUE));
      return <p>{value()}</p>;
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    const before = document.body.innerHTML;
    setBad(true);
    flush();
    expect(reported).toEqual([new PanicError("jsx")]);
    expect(document.body.innerHTML).toBe(before);
    expect(console.error).not.toHaveBeenCalled();
    expect(portingDefects()).toBe(1);
  });
});

// The release family at three throw sites. Each leaves document.body.innerHTML as it
// was and holds no <panic-message>.
describe("release build: UnwrapJiError at the three throw sites", () => {
  const { unwrapJi } = createUnwrapJi("release");
  beforeEach(() => {
    build.panic = "trap";
  });

  function setup() {
    const [missing, setMissing] = createSignal(false);
    let afterAwait: Promise<void> | undefined;
    function Page() {
      const label = routedMemo(() => unwrapJi(missing() ? null : STR_VALUE));
      const continueAfterAwait = async (): Promise<void> => {
        await Promise.resolve();
        unwrapJi(null);
      };
      return (
        <main>
          <p>{label()}</p>
          <button type="button" id="sync" onClick={() => unwrapJi(null)}>
            {STR_GO}
          </button>
          <button
            type="button"
            id="async"
            onClick={() => {
              afterAwait = continueAfterAwait();
            }}
          >
            {STR_GO}
          </button>
        </main>
      );
    }
    mountPage(() => (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    ));
    const before = document.body.innerHTML;
    const button = (id: string): HTMLButtonElement => {
      const el = document.getElementById(id);
      if (!(el instanceof HTMLButtonElement)) throw new Error(id);
      return el;
    };
    return { before, setMissing, button, afterAwait: () => afterAwait };
  }

  const expectUntouched = (before: string): void => {
    expect(document.body.innerHTML).toBe(before);
    expect(document.querySelector("panic-message")).toBeNull();
  };

  it("event handler: the error stays uncaught, DOM unchanged", () => {
    const page = setup();
    page.button("sync").click();
    flush();
    expect(reported).toHaveLength(1);
    expect(reported[0]).toBeInstanceOf(UnwrapJiError);
    expect(reported[0]).toMatchObject({ name: "Error", message: UNWRAP_JI_MESSAGE });
    expectUntouched(page.before);
  });

  it("continuation after an await: the promise rejects, DOM unchanged", async () => {
    const page = setup();
    page.button("async").click();
    await expect(page.afterAwait()).rejects.toBeInstanceOf(UnwrapJiError);
    flush();
    expectUntouched(page.before);
  });

  it("inside a routed computation: the page stays as it was and the error is reported once", () => {
    const page = setup();
    page.setMissing(true);
    flush();
    expect(reported).toHaveLength(1);
    expect(reported[0]).toBeInstanceOf(UnwrapJiError);
    expectUntouched(page.before);
    expect(console.error).not.toHaveBeenCalled();
  });
});
