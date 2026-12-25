// One background task at a time (dominator_helpers 0.7.2 futures.rs AsyncLoader, used through utils' prelude).
//
// Owns: createAsyncLoader. A new load, or cancel, drops the running task: it never resumes after its current await,
// and its requests are aborted, because awsm_web's fetch aborts when the future that awaits it is dropped. An upload is
// the exception: it awaited a plain window.fetch, so the file still reaches the server and only its answer is dropped.
// Ownership: removing a component does not stop its task. The Rust loader cancelled when it was dropped, but a task
// that held the Rc of the state owning the loader kept that state, and so the loader, alive until the task finished.
// Such a save completes after its page is gone, so a component has no cleanup that calls cancel().
// Known difference, accepted by the owner: any panicking
// Rust task can hold back the tasks queued behind it, because the panic ends the queue's run (wasm-bindgen-futures
// 0.4.50 queue.rs:29-48). They wait for a later wake of another task, or never run. Here nothing waits: a load that
// replaces a crashed task starts at once. It is not limited to loaders and can lose saved data: in the old release build,
// at normal click speed, the deletion of a pair with the Audio tab open is not saved; here it is.
// Consumers: every page and module state with a loading flag. Cases: async-loader.test.ts.
import { createClient, type Client, type ClientEnv, type EndpointKey } from "../contract/index";
import { api, createApiEnv } from "./api";
import { handleCrash, PanicError, repanic, UnwrapJiError } from "./crash";
import { createMutable } from "./mutable";

/** Awaits a promise on behalf of the task. It never settles once the task is cancelled or replaced. */
export type Run = <T>(promise: PromiseLike<T>) => Promise<T>;

/**
 * The body of a task. Every await goes through `run`, and every request through `client`, which is bound to the
 * task: a cancelled task's requests are aborted and never redirect to /user/no-auth; its uploads go on, unanswered.
 * `signal` is for a fetch made outside the client, and not for an upload.
 */
export type LoaderTask = (run: Run, client: Client, signal: AbortSignal) => Promise<void>;

export interface AsyncLoader {
  /** load: cancels the running task and starts this one in the next microtask (spawn_local). */
  load(task: LoaderTask): void;
  /**
   * cancel: for the places where the Rust calls it. In a cleanup it is right only when the Rust task held no Rc of the
   * loader's owner, so that removing the owner dropped the loader under the running task.
   */
  cancel(): void;
  /** is_loading().get: the tracked read. A task that crashed stays loading. */
  isLoading(): boolean;
}

/** The env of a client whose requests stop with the task's signal, and whose answers do nothing once it has crashed. */
function boundEnv(running: Running): ClientEnv {
  const env = createApiEnv();
  const { signal } = running.controller;
  // A dropped future reports nothing: what fails because of the abort must not reach unwrap_ji. Nor does an answer
  // that a crashed task was still waiting for: its poll panics before it looks at the answer (wakeCrashed).
  const dropped = (): void => {
    if (signal.aborted) throw signal.reason;
    if (running.crashed) throw new Error("the task has crashed");
  };
  // Every await of a request: an answer to a dropped task goes nowhere, and one to a crashed task is its next wake.
  // Neither settles, so no code of the task runs again, however the call site joins or wraps its requests.
  const gate = <T>(promise: Promise<T>): Promise<T> =>
    new Promise((resolve, reject) => {
      const ifRunning = (settle: () => void): void => {
        running.pended = true;
        if (running.crashed) wakeCrashed(running);
        else if (!signal.aborted) settle();
      };
      promise.then(
        (value) => ifRunning(() => resolve(value)),
        (error: unknown) => ifRunning(() => reject(error)),
      );
    });
  return {
    ...env,
    redirectToNoAuth: (status) => {
      if (!signal.aborted && !running.crashed) env.redirectToNoAuth(status);
    },
    unwrapOkJi: (result) => {
      dropped();
      return env.unwrapOkJi(result);
    },
    expectOkJi: (result, message) => {
      dropped();
      return env.expectOkJi(result, message);
    },
    fetch: async (request, init) => {
      const own = init.signal ?? null;
      const response = await gate(fetch(request, { ...init, signal: own === null ? signal : AbortSignal.any([own, signal]) }));
      // The client reads the body as text; that read is an await of the task too.
      const text = response.text.bind(response);
      response.text = () => gate(text());
      return response;
    },
  };
}

/** The client of a task. `run` keeps the answer of an upload from a cancelled task. */
function boundClient(running: Running, run: Run): Client {
  return {
    ...createClient(boundEnv(running)),
    uploadFileWithAuthAbortable: <K extends EndpointKey>(...args: Parameters<typeof api.uploadFileWithAuthAbortable<K>>) => run(api.uploadFileWithAuthAbortable<K>(...args)),
  };
}

interface Running {
  readonly controller: AbortController;
  /** An await of the task was pending, so the abort handle holds its waker (futures-util 0.3.25 abortable.rs:138). */
  pended: boolean;
  crashed: boolean;
  /** The one panic of a wake after the crash has happened. */
  repanicked: boolean;
}

/**
 * The first wake of a crashed task: the answer to another request it was still waiting for (join!), or the abort of the
 * task (abortable.rs:183). The task is still borrowed by the poll that threw, so it panics again, as a plain panic also
 * where the crash was an unwrap_ji, and stays marked as queued, so no later wake does anything
 * (wasm-bindgen-futures 0.4.50 task/singlethread.rs:54, 103).
 */
function wakeCrashed(running: Running): void {
  if (running.repanicked) return;
  running.repanicked = true;
  void Promise.resolve().then(repanic).then(undefined, handleCrash);
}

export function createAsyncLoader(): AsyncLoader {
  const current = createMutable<Running | null>(null);

  const replace = (next: Running | null): void => {
    const last = current.get();
    if (last?.crashed === true) {
      // Its future is never dropped, so a request it was waiting for is not aborted.
      if (last.pended) wakeCrashed(last);
    } else last?.controller.abort();
    current.set(next);
  };

  return {
    load: (task) => {
      const controller = new AbortController();
      const { signal } = controller;
      const running: Running = { controller, pended: false, crashed: false, repanicked: false };
      replace(running);
      const run: Run = (promise) =>
        new Promise((resolve, reject) => {
          promise.then(
            (value) => {
              running.pended = true;
              if (running.crashed) wakeCrashed(running);
              else if (!signal.aborted) resolve(value);
            },
            (error: unknown) => {
              running.pended = true;
              if (running.crashed) wakeCrashed(running);
              else if (!signal.aborted) reject(error);
            },
          );
        });
      queueMicrotask(() => {
        if (signal.aborted) return;
        // In an async function, so that a task that throws before its first await is a crash of the task too.
        void (async () => task(run, boundClient(running, run), signal))().then(
          () => {
            if (current.get() === running) current.set(null);
          },
          // The task crashed: the loader stays loading. A dropped task never resumes, but one that replaced or cancelled
          // itself runs on to its next await, and a panic on the way there surfaces like any other.
          (error: unknown) => {
            if (signal.aborted) {
              if (error instanceof PanicError || error instanceof UnwrapJiError) handleCrash(error);
              return;
            }
            running.crashed = true;
            handleCrash(error);
          },
        );
      });
    },
    cancel: () => replace(null),
    isLoading: () => current.signal() !== null,
  };
}
