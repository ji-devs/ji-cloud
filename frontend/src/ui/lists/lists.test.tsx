import { render, type JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { onCapture } from "../../lib/listen";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { DualList } from "./dual/dual-list";
import { createDualListState } from "./dual/state";
import { SingleList } from "./single/single-list";
import { createSingleListState } from "./single/state";

let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(view: () => JSX.Element): void {
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(() => [view(), <OverlayContainer />], container);
  flush();
}
function fields(testId: string): (HTMLInputElement | HTMLTextAreaElement)[] {
  return [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(`[data-testid="${testId}"]`)];
}
function type(field: HTMLInputElement | HTMLTextAreaElement | undefined, text: string): void {
  if (field === undefined) throw new Error("no field");
  field.focus();
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}
function button(testId: string): HTMLButtonElement {
  const element = document.querySelector(`[data-testid="${testId}"]`);
  if (!(element instanceof HTMLButtonElement)) throw new Error(`no button ${testId}`);
  return element;
}
const callbacks = () => ({
  constrain: (text: string) => text.slice(0, 5),
  setTooltipError: vi.fn(),
  replaceList: vi.fn(),
  getPlaceholder: (row: number, column = 0) => [["x", "X"], ["y", "Y"]][row]?.[column],
});

it("shows the example words until a row gets the focus, then takes the typed ones", () => {
  const calls = callbacks();
  mount(() => <SingleList state={createSingleListState({ maxRows: 3, minValid: 2, charLimit: 5 }, calls)} />);
  const rows = fields("cards.singleListInput");
  expect(rows.map((row) => row.value)).toEqual(["x", "y", ""]);
  expect(button("cards.generate").disabled).toBe(true);
  type(rows[0], "abcdefg");
  expect(rows.map((row) => row.value)).toEqual(["abcde", "", ""]);
  type(rows[2], "two");
  expect(button("cards.generate").disabled).toBe(false);
  button("cards.generate").click();
  expect(calls.replaceList).toHaveBeenCalledWith(["abcde", "two"]);
});

it("clears a list after a yes, back to the example words", () => {
  mount(() => <SingleList state={createSingleListState({ maxRows: 2, minValid: 2, charLimit: 5 }, callbacks())} />);
  type(fields("cards.singleListInput")[0], "a");
  button("cards.clearList").click();
  flush();
  const yes = [...document.querySelectorAll<HTMLButtonElement>('[data-testid="cards.confirm"] button')].find((element) => element.textContent?.includes("Yes, delete"));
  yes?.click();
  flush();
  expect(document.querySelector('[data-testid="cards.confirm"]')).toBeNull();
  expect(fields("cards.singleListInput").map((row) => row.value)).toEqual(["x", "y"]);
});

it("gives the rows of two columns", () => {
  const calls = callbacks();
  mount(() => <DualList state={createDualListState({ maxRows: 2, minValid: 2, cellRows: 2, charLimit: 5, hasSentences: false }, { ...calls, getHeader: (side) => `head ${side}` })} />);
  expect([...document.querySelectorAll('[data-testid="cards.dualListHeader"]')].map((element) => element.textContent)).toEqual(["head left", "head right"]);
  const cells = fields("cards.dualListInput");
  expect(cells.map((cell) => cell.value)).toEqual(["x", "y", "X", "Y"]);
  ["a", "b", "1"].forEach((text, at) => type(cells[at], text));
  expect(button("cards.generate").disabled).toBe(true);
  type(cells[3], "2");
  button("cards.generate").click();
  expect(calls.replaceList).toHaveBeenCalledWith([["a", "1"], ["b", "2"]]);
});

it("clears the example words on the focus event, and keeps a field's change inside the row", () => {
  const change = vi.fn();
  mount(() => (
    <div ref={onCapture("change", change)}>
      <SingleList state={createSingleListState({ maxRows: 2, minValid: 2, charLimit: 5 }, callbacks())} />
    </div>
  ));
  const rows = fields("cards.singleListInput");
  // Focus does not bubble.
  rows[1]?.dispatchEvent(new FocusEvent("focus"));
  flush();
  expect(rows.map((row) => row.value)).toEqual(["", ""]);
  rows[1]?.dispatchEvent(new Event("change", { bubbles: true }));
  expect(change).not.toHaveBeenCalled();
});

async function upload(name: string, text: string): Promise<void> {
  const [input] = fields("cards.uploadListInput");
  if (input === undefined) throw new Error("no file input");
  const file = new File([text], name);
  // jsdom's File has no arrayBuffer.
  file.arrayBuffer = () => Promise.resolve(Uint8Array.from(new TextEncoder().encode(text)).buffer);
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve));
  flush();
}

it("the upload button stands between the header row and the Hebrew buttons and opens the file chooser", () => {
  mount(() => <SingleList state={createSingleListState({ maxRows: 3, minValid: 2, charLimit: 5 }, callbacks())} />);
  const [input] = fields("cards.uploadListInput");
  const chooser = vi.fn();
  input?.addEventListener("click", chooser);
  button("cards.uploadList").click();
  expect(chooser).toHaveBeenCalledTimes(1);
  expect(input?.getAttribute("accept")).toBe(".txt,.csv,.tsv,text/plain,text/csv");
  const place = document.querySelector('[data-slot="upload"]');
  expect(place?.previousElementSibling?.tagName).toBe("HEADER");
  expect(place?.nextElementSibling?.querySelector('[data-slot="hebrew-buttons"]')).not.toBeNull();
});

it("fills the rows from a file; the last tooltip closes first, and a message opens one at the third row", async () => {
  const calls = callbacks();
  mount(() => <SingleList state={createSingleListState({ maxRows: 3, minValid: 2, charLimit: 5 }, calls)} />);
  const cleared = vi.fn();
  const [input] = fields("cards.uploadListInput");
  if (input !== undefined) Object.defineProperty(input, "value", { set: cleared });
  await upload("a.txt", "sun\nmoon");
  expect(cleared).toHaveBeenCalledWith("");
  expect(fields("cards.singleListInput").map((row) => row.value)).toEqual(["sun", "moon", ""]);
  expect(calls.setTooltipError.mock.calls).toEqual([[null]]);
  await upload("a.txt", "sun");
  expect(calls.setTooltipError.mock.calls.slice(1)).toEqual([[null], [expect.objectContaining({ body: "We couldn't find any new words in this file." })]]);
  const tooltip = calls.setTooltipError.mock.lastCall?.[0];
  expect(tooltip.target.contains(fields("cards.singleListInput")[2] ?? null)).toBe(true);
  tooltip.onClose();
  expect(calls.setTooltipError).toHaveBeenLastCalledWith(null);
  await upload("a.docx", "sun");
  expect(calls.setTooltipError).toHaveBeenLastCalledWith(expect.objectContaining({ body: "We can't read this file. Save your list as .txt or .csv and try again." }));
});

it("the same file again adds nothing, not even a word that was cut", async () => {
  mount(() => <SingleList state={createSingleListState({ maxRows: 6, minValid: 2, charLimit: 5 }, callbacks())} />);
  const words = (): string[] => fields("cards.singleListInput").map((row) => row.value);
  await upload("a.txt", "sun\nelephant\nmoon");
  const [, cut] = words();
  expect(words()).toEqual(["sun", cut, "moon", "", "", ""]);
  expect("elephant".startsWith(cut ?? "?")).toBe(true);
  await upload("a.txt", "sun\nelephant\nmoon");
  expect(words()).toEqual(["sun", cut, "moon", "", "", ""]);
});

it.each([
  ["a.txt", true, ["a, b - c", ""]],
  ["a.csv", true, ["a", "b - c"]],
  ["a.txt", false, ["a", "b - c"]],
] as const)("%s, sentences %s: whether commas separate", async (name, hasSentences, row) => {
  const state = createDualListState({ maxRows: 3, minValid: 2, cellRows: 2, charLimit: 20, hasSentences }, { ...callbacks(), getHeader: () => "" });
  mount(() => <DualList state={state} />);
  await upload(name, "a, b - c");
  expect([state.left[0]?.get(), state.right[0]?.get()]).toEqual(row);
});

function paste(field: HTMLElement | undefined, text: string): Event {
  const event = Object.assign(new Event("paste", { bubbles: true, cancelable: true, composed: true }), { clipboardData: { getData: () => text } });
  field?.dispatchEvent(event);
  flush();
  return event;
}

it("a pasted list fills the empty rows, a word goes into its field", () => {
  const calls = callbacks();
  mount(() => <SingleList state={createSingleListState({ maxRows: 3, minValid: 2, charLimit: 5 }, calls)} />);
  const rows = fields("cards.singleListInput");
  expect(paste(rows[0], "sun, moon\n").defaultPrevented).toBe(false);
  type(rows[1], "sky");
  expect(paste(rows[1], "1. sun\r\nmoon\r\nstar\r\n").defaultPrevented).toBe(true);
  expect(rows.map((row) => row.value)).toEqual(["sun", "sky", "moon"]);
  expect(calls.setTooltipError).toHaveBeenLastCalledWith(expect.objectContaining({ body: "Only 3 words fit. 1 word was left out." }));
});

it.each<[string, boolean, number, string, string[] | null]>([
  ["two columns", false, 0, "a\t1\nb\t2\n", ["a", "b", "", "1", "2", ""]],
  ["lines with a dash", false, 0, "a - 1\nb - 2", ["a", "b", "", "1", "2", ""]],
  ["one column, from the row it is pasted in", false, 1, "a\nb\nb", ["", "a", "b", "", "", ""]],
  ["one column on the right", false, 3, "1\n1", ["", "", "", "1", "1", ""]],
  ["a riddle of two lines", true, 0, "a\nb", null],
  ["two columns of riddles", true, 0, "a, b\t1", ["a, b", "", "", "1", "", ""]],
])("pastes into two columns: %s", (_name, hasSentences, at, text, shown) => {
  mount(() => <DualList state={createDualListState({ maxRows: 3, minValid: 2, cellRows: 2, charLimit: 9, hasSentences }, { ...callbacks(), getHeader: () => "" })} />);
  const cells = fields("cards.dualListInput");
  expect(paste(cells[at], text).defaultPrevented).toBe(shown !== null);
  if (shown !== null) expect(cells.map((cell) => cell.value)).toEqual(shown);
});

function press(field: HTMLElement | undefined, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, composed: true, ...init });
  field?.dispatchEvent(event);
  flush();
  return event;
}

it("Enter goes to the next row and scrolls it into view; in the last row and while composing the focus stays", () => {
  const scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
  mount(() => <SingleList state={createSingleListState({ maxRows: 2, minValid: 2, charLimit: 5 }, callbacks())} />);
  const rows = fields("cards.singleListInput");
  rows[0]?.focus();
  expect(press(rows[0], { isComposing: true }).defaultPrevented).toBe(false);
  press(rows[0], { key: "a" });
  expect(document.activeElement).toBe(rows[0]);
  expect(press(rows[0]).defaultPrevented).toBe(true);
  expect(document.activeElement).toBe(rows[1]);
  expect(scrollIntoView.mock.calls).toEqual([[{ block: "nearest" }]]);
  expect(press(rows[1]).defaultPrevented).toBe(true);
  expect(document.activeElement).toBe(rows[1]);
});

it("Enter goes from the left cell to the right one, and from there to the next pair; Shift+Enter is a line break", () => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  mount(() => <DualList state={createDualListState({ maxRows: 2, minValid: 2, cellRows: 2, charLimit: 5, hasSentences: true }, { ...callbacks(), getHeader: () => "" })} />);
  const [left1, left2, right1, right2] = fields("cards.dualListInput");
  left1?.focus();
  expect(press(left1, { shiftKey: true }).defaultPrevented).toBe(false);
  expect(press(left1, { isComposing: true }).defaultPrevented).toBe(false);
  expect(document.activeElement).toBe(left1);
  for (const [from, to] of [[left1, right1], [right1, left2], [left2, right2], [right2, right2]]) {
    expect(press(from).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(to);
  }
});
