// Test support of the JIG player: a client that records its requests and answers when told to, loaders with the real
// cancelling, and a mixer that only records.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { vi } from "vitest";
import { fixtures, type Client, type JigPlayerOptions, type JigResponse, type LiteModule, type ModuleKind, type UserProfile } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { initUser, setUser } from "../../../../lib/auth";
import type { JigPlayerEnv, Loader } from "./env";
import { createJigPlayerState, type JigPlayerState } from "./state";

export const JIG_ID = fixtures.jigResponse.id;

type Answer = { ok: boolean; value?: unknown; error?: unknown };
interface Request {
  readonly auth: "withAuth" | "noAuth";
  readonly key: string;
  readonly params: unknown;
  readonly data: unknown;
  answer(answer: Answer): void;
}

export interface Harness {
  readonly env: JigPlayerEnv;
  /** Every request in the order it was made. */
  readonly requests: Request[];
  /** "withAuth jig.Liked" of every request. */
  names(): string[];
  /** Answers the latest request of a key and lets its task go on. */
  answer(key: string, value: unknown): Promise<void>;
  fail(key: string): Promise<void>;
  /** "bg play", "assist drop", … of every sound, by its number. */
  readonly sounds: string[];
  /** Ends a sound that was started with an ended callback. */
  end(sound: number): void;
}

/** Lets promise callbacks and Solid's flush run. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

export function createHarness(): Harness {
  const requests: Request[] = [];
  const sounds: string[] = [];
  const ended = new Map<number, () => void>();
  let nextSound = 0;

  const send = (auth: Request["auth"]) => (key: string, params: unknown, data?: unknown) =>
    new Promise((resolve) => requests.push({ auth, key, params, data, answer: resolve }));
  const client = { ...api, withAuth: send("withAuth") as Client["withAuth"], noAuth: send("noAuth") as Client["noAuth"] };

  const createLoader = (): Loader => {
    let current = 0;
    return {
      load: (task) => {
        const id = ++current;
        const run = <T>(promise: PromiseLike<T>): Promise<T> =>
          new Promise((resolve, reject) => {
            promise.then(
              (value) => id === current && resolve(value),
              (error: unknown) => id === current && reject(error),
            );
          });
        queueMicrotask(() => {
          if (id === current) void task(run, client);
        });
      },
      cancel: () => void current++,
    };
  };

  const sound = (name: string) => {
    const at = nextSound++;
    sounds.push(`${at} ${name}`);
    return {
      id: String(at) as never,
      play: () => void sounds.push(`${at} play`),
      pause: () => void sounds.push(`${at} pause`),
      drop: () => {
        ended.delete(at);
        sounds.push(`${at} drop`);
      },
    };
  };

  const settleAnswer = async (key: string, answer: Answer): Promise<void> => {
    const request = requests.filter((candidate) => candidate.key === key).at(-1);
    if (request === undefined) throw new Error(`no request ${key} in ${requests.map((r) => r.key).join(", ")}`);
    request.answer(answer);
    await settle();
  };

  return {
    requests,
    sounds,
    names: () => requests.map(({ auth, key }) => `${auth} ${key}`),
    answer: (key, value) => settleAnswer(key, { ok: true, value }),
    fail: (key) => settleAnswer(key, { ok: false, error: { kind: "Parse" } }),
    end: (at) => {
      const callback = ended.get(at);
      ended.delete(at);
      callback?.();
    },
    env: {
      api: client,
      createLoader,
      mixer: {
        play: vi.fn((path, isLoop) => sound(`start ${path.url.split("/").at(-1)}${isLoop ? " loop" : ""}`)),
        playOnEnded: vi.fn((_path, _isLoop, onEnded) => {
          ended.set(nextSound, onEnded);
          return sound("start assist");
        }),
        initSilently: vi.fn(),
        pauseAllExcept: vi.fn(),
        playAllExcept: vi.fn(),
      },
      viewedJig: vi.fn(),
      finishedJig: vi.fn(),
      trackEvent: vi.fn(),
      dialogPlay: vi.fn(),
      dialogPremium: vi.fn(),
    },
  };
}

export const OPTIONS: JigPlayerOptions = {
  draft_or_live: "Live",
  play_token: null,
  players_name: null,
  is_student: false,
  quota: false,
  direction: null,
  scoring: null,
  drag_assist: null,
};

/** The stable id of the module at an index. */
export function stableId(index: number): string {
  return `00000000-0000-4000-8000-0000000000b${index}`;
}

export function moduleId(index: number): string {
  return `00000000-0000-4000-8000-0000000000a${index}`;
}

export function makeModule(kind: ModuleKind, index: number, isComplete = true): LiteModule {
  return { id: moduleId(index), stable_id: stableId(index), kind, is_complete: isComplete };
}

export function makeJig(kinds: readonly ModuleKind[], data: Partial<JigResponse["jigData"]> = {}, jig: Partial<JigResponse> = {}): JigResponse {
  return { ...fixtures.jigResponse, ...jig, jigData: { ...fixtures.jigResponse.jigData, modules: kinds.map((kind, index) => makeModule(kind, index)), ...data } };
}

/** A player with the JIG loaded, without going through the requests. */
export function loadedPlayer(harness: Harness, jig: JigResponse, options: Partial<JigPlayerOptions> = {}): JigPlayerState {
  const state = createJigPlayerState(JIG_ID, null, { ...OPTIONS, ...options }, harness.env);
  state.jig.set(jig);
  state.jigLiked.set(false);
  return state;
}

const signedOut = async () => ({ result: { ok: false, error: { kind: "Parse" } }, status: 401 });

/** Signs the page in as the user, or out. */
export async function signIn(user: UserProfile | null): Promise<void> {
  await initUser({ client: { ...api, withAuthStatus: signedOut as Client["withAuthStatus"] } });
  setUser(user);
}

/** Renders into the page; the function removes it again. */
export function mount(view: Parameters<typeof render>[0]): { container: HTMLElement; dispose(): void } {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const stop = render(view, container);
  flush();
  return {
    container,
    dispose: () => {
      stop();
      container.remove();
    },
  };
}

/** The element of a component below the container; fails when it is not there. */
export function find(container: ParentNode, selector: string): HTMLElement {
  const element = container.querySelector(selector);
  if (!(element instanceof HTMLElement)) throw new Error(`no ${selector}`);
  return element;
}

export const component = (name: string): string => `[data-component="${name}"]`;

/** Clicks and lets everything that follows happen. */
export async function click(element: Element): Promise<void> {
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
  await settle();
  flush();
}
