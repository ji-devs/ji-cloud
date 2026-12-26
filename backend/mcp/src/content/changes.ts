// An app often sends back a whole activity that it read, with one thing changed in it. Only that one thing may count as a
// change: writing the rest again would undo what an app can't see, such as one red word in a text.
import { isDeepStrictEqual } from "node:util";

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);

/** What `read` only tells: hasRecording, instructionsHasRecording and so on. */
const isNote = (name: string): boolean => /^has[A-Z]|HasRecording$/.test(name);

/** `input` without the fields that are as they were. Items of a list are compared by their `from`. */
export function onlyChanges(input: unknown, current: unknown): unknown {
  if (!isRecord(input) || !isRecord(current)) return input;
  return Object.fromEntries(
    Object.entries(input)
      .filter(([name, value]) => name === "from" || !(isNote(name) || isDeepStrictEqual(value, current[name])))
      .map(([name, value]) => [name, Array.isArray(value) ? value.map((item) => changesOfItem(item, current[name])) : value]),
  );
}

function changesOfItem(item: unknown, list: unknown): unknown {
  if (!isRecord(item)) return item;
  const { from } = item;
  const saved: unknown = from !== undefined && Array.isArray(list) ? list.find((other) => isRecord(other) && other["from"] === from) : undefined;
  return onlyChanges(item, saved ?? {});
}
