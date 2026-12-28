// What the Custom Activities of one play keep for each other: names with a value each.
//
// It lives in the JIG player, which stays while its modules come and go. Nothing of it is saved or sent to a server.
// Consumers: pages/asset/play/jig/state, and module/kinds/html-package/play/base/state, where no JIG player is around
// the activity. Cases: jig-memory.test.ts.

/** Most that is kept in one play, names and values together, in characters. */
const MAX_TOTAL = 64 * 1024;
const MAX_KEY = 200;

export interface JigMemory {
  /** The kept value, as JSON. */
  get(key: string): string | undefined;
  /** Keeps a value, as JSON, or removes it with `undefined`. Returns why it can't. */
  set(key: string, value: string | undefined): string | undefined;
  clear(): void;
}

export function createJigMemory(): JigMemory {
  const values = new Map<string, string>();
  const sizeOf = (key: string): number => key.length + (values.get(key)?.length ?? 0);
  return {
    get: (key) => values.get(key),
    set: (key, value) => {
      if (value === undefined) {
        values.delete(key);
        return undefined;
      }
      if (key === "" || key.length > MAX_KEY) return `A key has 1 to ${MAX_KEY} characters`;
      const others = [...values.keys()].filter((other) => other !== key).reduce((sum, other) => sum + sizeOf(other), 0);
      if (others + key.length + value.length > MAX_TOTAL) return `The JIG keeps at most ${MAX_TOTAL} characters in all, as JSON`;
      values.set(key, value);
      return undefined;
    },
    clear: () => values.clear(),
  };
}
