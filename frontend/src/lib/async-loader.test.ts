import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAsyncLoader, type LoaderTask } from "./async-loader";
import { createUnwrapJi, PanicError, PANIC_MESSAGE_HTML, REPANIC_MESSAGE } from "./crash";
import { uploadUserImage } from "./image-upload";

// The panic mode of the build under test (lib/env PANIC_MODE).
const build = vi.hoisted((): { panic: "overlay" | "trap" } => ({ panic: "overlay" }));
vi.mock("./env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./env")>()),
  get PANIC_MODE() {
    return build.panic;
  },
}));

afterEach(() => {
  build.panic = "overlay";
  localStorage.clear();
});

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const isLoading = (loader: ReturnType<typeof createAsyncLoader>): boolean => {
  flush();
  return loader.isLoading();
};

describe("createAsyncLoader", () => {
  it("is loading from load on; the task starts in the next microtask", async () => {
    const loader = createAsyncLoader();
    const task = vi.fn<LoaderTask>(() => Promise.resolve());
    expect(isLoading(loader)).toBe(false);
    loader.load(task);
    expect(task).not.toHaveBeenCalled();
    expect(isLoading(loader)).toBe(true);
    await tick();
    expect(task).toHaveBeenCalledTimes(1);
    expect(isLoading(loader)).toBe(false);
  });

  it("a new load drops the running task at its await and stays loading for itself", async () => {
    const loader = createAsyncLoader();
    const log: string[] = [];
    const gates: Array<() => void> = [];
    const task =
      (name: string): LoaderTask =>
      async (run) => {
        log.push(`${name} starts`);
        await run(new Promise<void>((resolve) => gates.push(resolve)));
        log.push(`${name} ends`);
      };
    loader.load(task("a"));
    await tick();
    loader.load(task("b"));
    await tick();
    gates[0]?.();
    await tick();
    expect(isLoading(loader)).toBe(true);
    gates[1]?.();
    await tick();
    expect(log).toEqual(["a starts", "b starts", "b ends"]);
    expect(isLoading(loader)).toBe(false);
  });

  it("a task cancelled before its microtask never starts", async () => {
    const loader = createAsyncLoader();
    const task = vi.fn<LoaderTask>(() => Promise.resolve());
    loader.load(task);
    loader.cancel();
    await tick();
    expect(task).not.toHaveBeenCalled();
    expect(isLoading(loader)).toBe(false);
  });

  it("cancel aborts the request, and neither its failure nor its status does anything", async () => {
    const signals: AbortSignal[] = [];
    vi.stubGlobal(
      "fetch",
      (_request: Request, { signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signals.push(signal);
          signal.addEventListener("abort", () => reject(signal.reason as Error));
        }),
    );
    const loader = createAsyncLoader();
    const after = vi.fn();
    loader.load(async (run, client) => {
      await run(client.withAuth("user.profile.Get", {}));
      after();
    });
    await tick();
    expect(signals.map(({ aborted }) => aborted)).toEqual([false]);
    loader.cancel();
    await tick();
    expect(signals.map(({ aborted }) => aborted)).toEqual([true]);
    expect(after).not.toHaveBeenCalled();
    // No panic overlay: a dropped request is not an error.
    expect(document.body.innerHTML).toBe("");
  });

  it("a task's request answers as the page's client does", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("nonsense", { status: 200 })));
    const loader = createAsyncLoader();
    const answers: unknown[] = [];
    loader.load(async (run, client) => {
      answers.push(await run(client.withAuthStatus("user.profile.Get", {})));
    });
    await tick();
    expect(answers).toEqual([{ result: { ok: false, error: { kind: "Parse" } }, status: 200 }]);
  });

  // Vitest cannot read the bytes of a jsdom File, so the request is built without its body.
  const requestWithoutBody = (): void => {
    vi.stubGlobal(
      "Request",
      class extends Request {
        constructor(url: string, { method = "GET" }: RequestInit) {
          super(url, { method });
        }
      },
    );
  };

  it("an upload goes on after the task is dropped, but its answer does nothing", async () => {
    requestWithoutBody();
    const signals: (AbortSignal | null | undefined)[] = [];
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal("fetch", (_request: Request, init: RequestInit) => {
      signals.push(init.signal);
      return new Promise<Response>((resolve) => (answer = resolve));
    });
    const alert = vi.spyOn(window, "alert").mockReturnValue(undefined);
    const loader = createAsyncLoader();
    const after = vi.fn();
    loader.load(async (run, client) => {
      await run(uploadUserImage("Sticker", new File(["x"], "x.png"), null, client));
      after();
    });
    await tick();
    loader.cancel();
    expect(signals).toEqual([undefined]);
    // 413 alerts when the task still runs.
    answer(new Response("", { status: 413 }));
    await tick();
    expect(alert).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  });

  it("an upload's own signal still aborts it", async () => {
    requestWithoutBody();
    vi.stubGlobal("fetch", (_request: Request, { signal }: { signal: AbortSignal }) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason as Error))));
    const aborter = new AbortController();
    const answers: unknown[] = [];
    createAsyncLoader().load(async (run, client) => {
      answers.push(await run(uploadUserImage("Sticker", new File(["x"], "x.png"), aborter.signal, client)));
    });
    await tick();
    aborter.abort();
    await tick();
    expect(answers).toEqual([{ ok: false, error: "Aborted" }]);
  });

  it("a task that throws shows the crash and stays loading", async () => {
    vi.spyOn(console, "error").mockReturnValue(undefined);
    const loader = createAsyncLoader();
    loader.load(() => Promise.reject(new TypeError("no such field")));
    await tick();
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    expect(isLoading(loader)).toBe(true);
    document.body.innerHTML = "";
  });

  it("a throw before the first await is a crash of the task too", async () => {
    vi.spyOn(console, "error").mockReturnValue(undefined);
    const loader = createAsyncLoader();
    loader.load(() => {
      throw new TypeError("no such field");
    });
    await tick();
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
    expect(isLoading(loader)).toBe(true);
    document.body.innerHTML = "";
  });

  describe.each(["local", "release"] as const)("dropping a crashed task, %s build", (target) => {
    const { unwrapJi } = createUnwrapJi(target);
    const local = target === "local";
    beforeEach(() => {
      // A release build traps (vite.config.ts panicModeFor).
      build.panic = local ? "overlay" : "trap";
    });
    const setup = (): { log: ReturnType<typeof vi.spyOn>; reported: ReturnType<typeof vi.fn> } => {
      const reported = vi.fn();
      vi.stubGlobal("reportError", reported);
      document.body.innerHTML = "";
      return { log: vi.spyOn(console, "error").mockReturnValue(undefined), reported };
    };
    afterEach(() => {
      document.body.innerHTML = "";
    });

    it.each(["load", "cancel"] as const)("after an await: %s panics once more", async (how) => {
      const { log, reported } = setup();
      const loader = createAsyncLoader();
      loader.load(async (run) => {
        await run(Promise.resolve());
        unwrapJi(null);
      });
      await tick();
      expect(reported).toHaveBeenCalledTimes(local ? 0 : 1);
      expect(document.body.innerHTML).toBe(local ? PANIC_MESSAGE_HTML : "");
      log.mockClear();
      reported.mockClear();
      const next = vi.fn<LoaderTask>(() => Promise.resolve());
      if (how === "load") loader.load(next);
      else loader.cancel();
      expect(log).not.toHaveBeenCalled();
      expect(reported).not.toHaveBeenCalled();
      await tick();
      expect(log.mock.calls).toEqual(local ? [[`panicked: ${REPANIC_MESSAGE}`]] : []);
      expect(reported.mock.calls).toEqual(local ? [] : [[new PanicError(REPANIC_MESSAGE)]]);
      expect(document.body.innerHTML).toBe(local ? PANIC_MESSAGE_HTML : "");
      expect(next).toHaveBeenCalledTimes(how === "load" ? 1 : 0);
      loader.cancel();
      await tick();
      expect([log.mock.calls.length, reported.mock.calls.length]).toEqual(local ? [1, 0] : [0, 1]);
    });

    it("a request still open when the task crashed: its answer panics once more, and only the first wake does", async () => {
      const { log, reported } = setup();
      const errors = (): number => (local ? log : reported).mock.calls.length;
      const loader = createAsyncLoader();
      const hold = () => {
        let resolve = (): void => undefined;
        let reject = (_error: Error): void => undefined;
        const promise = new Promise<undefined>((onValue, onError) => {
          resolve = () => onValue(undefined);
          reject = onError;
        });
        return { promise, resolve: () => resolve(), reject: (error: Error) => reject(error) };
      };
      const held = hold();
      const heldToo = hold();
      const resumed = vi.fn();
      let taskSignal: AbortSignal | undefined;
      loader.load(async (run, _client, signal) => {
        taskSignal = signal;
        const other = async (promise: Promise<undefined>): Promise<void> => {
          await run(promise);
          resumed();
        };
        await Promise.all([run(Promise.resolve()).then(() => unwrapJi(null)), other(held.promise), other(heldToo.promise)]);
      });
      await tick();
      expect(errors()).toBe(1);
      held.resolve();
      await tick();
      expect(errors()).toBe(2);
      if (local) expect(log).toHaveBeenLastCalledWith(`panicked: ${REPANIC_MESSAGE}`);
      else expect(reported).toHaveBeenLastCalledWith(new PanicError(REPANIC_MESSAGE));
      heldToo.reject(new Error("too late"));
      await tick();
      loader.cancel();
      await tick();
      expect(errors()).toBe(2);
      expect(resumed).not.toHaveBeenCalled();
      // The crashed task is never dropped, so nothing it had open is aborted.
      expect(taskSignal?.aborted).toBe(false);
    });

    // The answers are joined under one run(), or awaited by a helper outside run().
    it.each(["joined", "helper"])("a late answer is stopped where it arrives (%s): one more panic, and no code of the task runs again", async (shape) => {
      const { log, reported } = setup();
      const errors = (): number => (local ? log : reported).mock.calls.length;
      const answers = new Map<string, () => void>();
      const late = new Map<string, (text: string) => void>();
      vi.stubGlobal("fetch", (request: Request) => {
        const { pathname } = new URL(request.url);
        const response = new Response("{}", { status: 200 });
        // The category answer has its headers at once and its body later: the body read is an await as well.
        if (pathname === "/v1/category") response.text = () => new Promise((resolve) => late.set(pathname, resolve));
        return new Promise<Response>((resolve) => {
          if (pathname === "/v1/category") resolve(response);
          else answers.set(pathname, () => resolve(response));
        });
      });
      const resumed = vi.fn();
      const loader = createAsyncLoader();
      loader.load(async (run, client) => {
        const crash = client.noAuth("meta.Get", {}).then(() => unwrapJi(null));
        const other = async (): Promise<void> => {
          await client.noAuth("category.Get", {}, { ids: "", scope: "Descendants" });
          resumed();
        };
        await (shape === "joined" ? run(Promise.all([crash, other()])) : Promise.all([run(crash), other()]));
      });
      await tick();
      answers.get("/v1/metadata")?.();
      await tick();
      expect(errors()).toBe(1);
      late.get("/v1/category")?.("{}");
      await tick();
      expect(errors()).toBe(2);
      if (local) expect(log).toHaveBeenLastCalledWith(`panicked: ${REPANIC_MESSAGE}`);
      else expect(reported).toHaveBeenLastCalledWith(new PanicError(REPANIC_MESSAGE));
      expect(resumed).not.toHaveBeenCalled();
      vi.unstubAllGlobals();
    });

    it("a task that cancels its own loader and then panics before its next await still surfaces the panic", async () => {
      const { log, reported } = setup();
      const loader = createAsyncLoader();
      loader.load(async () => {
        loader.cancel();
        unwrapJi(null);
      });
      await tick();
      expect((local ? log : reported).mock.calls.length).toBe(1);
      expect(isLoading(loader)).toBe(false);
    });

    it("before the first await: nothing more, because nothing can wake it", async () => {
      const { log, reported } = setup();
      const loader = createAsyncLoader();
      loader.load(async (run) => {
        unwrapJi(null);
        await run(Promise.resolve());
      });
      await tick();
      const before = document.body.innerHTML;
      log.mockClear();
      reported.mockClear();
      loader.load(() => Promise.resolve());
      await tick();
      expect(log).not.toHaveBeenCalled();
      expect(reported).not.toHaveBeenCalled();
      expect(document.body.innerHTML).toBe(before);
    });
  });
});
