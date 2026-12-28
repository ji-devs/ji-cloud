// Requests that change something on the server. Unlike the tasks of a loader none ends another: each tells how it went.
//
// Consumers: the users and schools pages. Cases: users.test.tsx, schools.test.tsx.
import type { Client } from "../../contract/index";
import { api } from "../../lib/api";
import { handleCrash } from "../../lib/crash";
import { createMutable } from "../../lib/mutable";

export interface Tasks {
  run(task: (client: Client) => Promise<void>): void;
  /** A tracked read. */
  isRunning(): boolean;
}

export function createTasks(): Tasks {
  const count = createMutable(0);
  return {
    run: (task) => {
      count.update((running) => running + 1);
      task(api)
        .then(undefined, handleCrash)
        .then(() => count.update((running) => running - 1), handleCrash);
    },
    isRunning: () => count.signal() > 0,
  };
}
