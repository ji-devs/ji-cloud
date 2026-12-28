// The Solid 2 idioms of this repo, as tests that compile and run (documentation/docs/frontend/idioms.md
// includes the marked regions). Each region is the shape to copy; the assertions pin how it behaves.
import { render } from "@solidjs/web";
import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  createStore,
  flush,
  For,
  Loading,
  onSettled,
  Show,
  useContext,
} from "solid-js";
import { afterEach, describe, expect, it } from "vitest";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

/** Mounts a component into a fresh container and flushes the first render. */
function mount(view: Parameters<typeof render>[0]): HTMLElement {
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(view, container);
  flush();
  return container;
}

describe("signals, memos and props", () => {
  // --8<-- [start:signals]
  const STR_CLICKS = "Clicks";

  function Counter(props: { step: number }) {
    const [count, setCount] = createSignal(0);
    const doubled = createMemo(() => count() * 2);
    return (
      <button type="button" onClick={() => setCount((c) => c + props.step)}>
        {STR_CLICKS} {count()} / {doubled()}
      </button>
    );
  }
  // --8<-- [end:signals]

  it("updates after the click flushes; props are read, not destructured", () => {
    const el = mount(() => <Counter step={2} />);
    const button = el.querySelector("button");
    expect(button?.textContent).toBe("Clicks 0 / 0");
    button?.click();
    flush();
    expect(button?.textContent).toBe("Clicks 2 / 4");
  });
});

describe("effects and cleanup", () => {
  // --8<-- [start:effects]
  function Clock(props: { onTick: (n: number) => void }) {
    const [ticks, setTicks] = createSignal(0);
    // Setup and teardown of a component: onSettled with a returned cleanup.
    onSettled(() => {
      const id = setInterval(() => setTicks((t) => t + 1), 1000);
      return () => clearInterval(id);
    });
    // Effects take two functions: compute (tracks) and apply (side effects). Apply returns nothing or a
    // cleanup function; any other return value is an error, hence the braces.
    createEffect(
      () => ticks(),
      (n) => {
        props.onTick(n);
      },
    );
    return <span>{ticks()}</span>;
  }
  // --8<-- [end:effects]

  it("runs the apply side on each change and clears the interval on dispose", () => {
    const seen: number[] = [];
    const timers: Array<() => void> = [];
    const cleared: number[] = [];
    const realSet = globalThis.setInterval;
    const realClear = globalThis.clearInterval;
    globalThis.setInterval = ((fn: () => void) => (timers.push(fn), timers.length)) as typeof setInterval;
    globalThis.clearInterval = ((id: number) => void cleared.push(id)) as typeof clearInterval;
    try {
      mount(() => <Clock onTick={(n) => seen.push(n)} />);
      flush();
      timers[0]?.();
      flush();
      expect(seen).toEqual([0, 1]);
      dispose?.();
      dispose = undefined;
      expect(cleared).toEqual([1]);
    } finally {
      globalThis.setInterval = realSet;
      globalThis.clearInterval = realClear;
    }
  });
});

describe("stores and lists", () => {
  // --8<-- [start:stores]
  type Pair = { id: string; word: string };

  function PairList(props: { initial: Pair[] }) {
    const [state, setState] = createStore({ pairs: props.initial });
    const add = () =>
      setState((s) => {
        s.pairs.push({ id: String(s.pairs.length + 1), word: "new" });
      });
    return (
      <div>
        <ul>
          <For each={state.pairs}>{(pair) => <li>{pair.word}</li>}</For>
        </ul>
        <button type="button" onClick={add}>
          +
        </button>
      </div>
    );
  }
  // --8<-- [end:stores]

  it("writes through the draft and the keyed list follows", () => {
    const el = mount(() => <PairList initial={[{ id: "1", word: "aleph" }]} />);
    el.querySelector("button")?.click();
    flush();
    expect([...el.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["aleph", "new"]);
  });
});

describe("conditions and context", () => {
  // --8<-- [start:context]
  const Direction = createContext<"ltr" | "rtl">("ltr");

  function Label(props: { text: string | null }) {
    const dir = useContext(Direction);
    return (
      <Show when={props.text} fallback={<em>-</em>}>
        {(text) => <span dir={dir}>{text()}</span>}
      </Show>
    );
  }
  // --8<-- [end:context]

  it("context is the provider; Show narrows", () => {
    const el = mount(() => (
      <Direction value="rtl">
        <Label text="שלום" />
        <Label text={null} />
      </Direction>
    ));
    expect(el.querySelector("span")?.getAttribute("dir")).toBe("rtl");
    expect(el.querySelector("em")?.textContent).toBe("-");
  });
});

describe("async data", () => {
  // --8<-- [start:async]
  function Profile(props: { load: () => Promise<string> }) {
    const name = createMemo(() => props.load());
    return (
      <Loading fallback={<i>…</i>}>
        <p>{name()}</p>
      </Loading>
    );
  }
  // --8<-- [end:async]

  it("shows the fallback until the promise lands", async () => {
    let resolve: (v: string) => void = () => undefined;
    const pending = new Promise<string>((r) => (resolve = r));
    const el = mount(() => <Profile load={() => pending} />);
    expect(el.querySelector("i")).not.toBeNull();
    resolve("Ana");
    await pending;
    await Promise.resolve();
    flush();
    expect(el.querySelector("p")?.textContent).toBe("Ana");
  });
});
