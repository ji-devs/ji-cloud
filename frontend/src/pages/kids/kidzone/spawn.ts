// A task nobody waits for, as spawn_local starts it: it outlives the screen that started it.
// Consumers: pages/kids. Cases: every request of kidzone.test.tsx.
import { handleCrash } from "../../../lib/crash";

export function spawn(task: () => Promise<void>): void {
  void task().then(undefined, handleCrash);
}
