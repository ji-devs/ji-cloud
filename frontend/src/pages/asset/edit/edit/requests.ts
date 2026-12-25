// How the editor sends its requests.
//
// Owns: createQueue, which runs the tasks one after the other, so that no action gives up the one before it, and
// createLatestSaver, which never has two saves of one value under way. Consumers: sidebar/state.ts, publish/. Cases: requests.test.ts.
import type { AsyncLoader, LoaderTask, Run } from "../../../../lib/async-loader";
import type { Client } from "../../../../contract/index";
import { createMutable } from "../../../../lib/mutable";

export interface Queue {
  /** Runs the task once those before it are over, also when one of them crashed. */
  load(task: LoaderTask): void;
  /** Whether a task runs or waits: a tracked read. */
  isLoading(): boolean;
}

export function createQueue(createLoader: () => AsyncLoader): Queue {
  const waiting = createMutable(0);
  let last: Promise<void> = Promise.resolve();
  return {
    load: (task) => {
      const before = last;
      waiting.update((count) => count + 1);
      last = new Promise<void>((resolve) => {
        // A loader of its own, which nothing cancels.
        createLoader().load(async (run, client, signal) => {
          await run(before);
          try {
            await task(run, client, signal);
          } finally {
            waiting.update((count) => count - 1);
            resolve();
          }
        });
      });
    },
    isLoading: () => waiting.signal() > 0,
  };
}

/**
 * Saves a value that changes quickly, such as a name while it is typed: the first change at once, and what came during a
 * save when that save is over. So the server never gets an older value after a newer one.
 * @param save reads the value as it is when it is called
 */
export function createLatestSaver(loader: Pick<AsyncLoader, "load">, save: (run: Run, client: Client) => Promise<void>): () => void {
  let isSaving = false;
  let hasChanged = false;
  return () => {
    hasChanged = true;
    if (isSaving) return;
    isSaving = true;
    loader.load(async (run, client) => {
      try {
        while (hasChanged) {
          hasChanged = false;
          await save(run, client);
        }
      } finally {
        isSaving = false;
      }
    });
  };
}
