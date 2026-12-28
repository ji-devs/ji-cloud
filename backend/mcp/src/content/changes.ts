// An app often sends back a whole activity that it read, with one thing changed in it. Only that one thing may count as a
// change: writing the rest again would undo what an app can't see, such as one red word in a text.
import { isDeepStrictEqual } from "node:util";

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);

/** What `read` only tells, such as hasOtherFormatting. Chats from before recordings could be set still have hasRecording. */
const isNote = (name: string): boolean => /^has[A-Z]|HasRecording$/.test(name);

/** What the rest of a change is read with: a mode says how to understand new pairs of cards. */
const ALWAYS = ["from", "mode"];
/** A recording that is sent back beside a new text is meant to stay with it. */
const isAlways = (name: string): boolean => ALWAYS.includes(name) || /^recording$|Recording$/.test(name);

/** The areas of an item to drag, by number. */
const isNumbers = (value: unknown): boolean => Array.isArray(value) && value.every((item) => typeof item === "number");
const hasNumbers = (value: unknown): boolean => Array.isArray(value) && value.some((item) => isRecord(item) && Object.values(item).some(isNumbers));

/** `input` without the fields that are as they were. Items of a list are compared by their `from`. */
export function onlyChanges(input: unknown, current: unknown): unknown {
  if (!isRecord(input) || !isRecord(current)) return input;
  const isSame = (name: string): boolean => isDeepStrictEqual(input[name], current[name]);
  // The same numbers say something new when the areas get other ones
  const isRenumbered = input["areas"] !== undefined && !isSame("areas");
  const isUnchanged = (name: string): boolean => isNote(name) || (!isAlways(name) && isSame(name) && !(isRenumbered && hasNumbers(input[name])));
  return changesOf(input, current, isUnchanged);
}

const changesOf = (input: Readonly<Record<string, unknown>>, current: Readonly<Record<string, unknown>>, isUnchanged: (name: string) => boolean): object =>
  Object.fromEntries(
    Object.entries(input)
      .filter(([name]) => !isUnchanged(name))
      .map(([name, value]) => [name, Array.isArray(value) ? value.map((item) => changesOfItem(item, current[name])) : value]),
  );

function changesOfItem(item: unknown, list: unknown): unknown {
  if (!isRecord(item)) return item;
  const { from } = item;
  const saved: unknown = from !== undefined && Array.isArray(list) ? list.find((other) => isRecord(other) && other["from"] === from) : undefined;
  const current = isRecord(saved) ? saved : {};
  return changesOf(item, current, (name) => isNote(name) || (!isAlways(name) && isDeepStrictEqual(item[name], current[name]) && !isNumbers(item[name])));
}
