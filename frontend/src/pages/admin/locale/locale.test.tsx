import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Entry } from "../../../contract/index";
import { api } from "../../../lib/api";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { bodyOf, isLoading, lastToast, partOf, textOf, textsOf, type, uuid } from "../images/testing";
import { buttonOf, choose, cleanUp, press, settle, startServer, takeSent, type FakeServer } from "../users/testing";
import { sortedEntries } from "./actions";
import { LocalePage } from "./locale";
import { LocaleOuter } from "./locale-outer";
import { loadLocaleState, type LocaleState } from "./state";

const [WEB, APP] = [uuid(1), uuid(2)];
const [BUTTON, TITLE] = [uuid(11), uuid(12)];
const ENTRY = "/v1/locale/entry";

function makeEntry(id: number, entry: Partial<Entry> = {}): Entry {
  return {
    id,
    bundleId: WEB,
    section: "Home",
    itemKindId: null,
    english: `text ${id}`,
    hebrew: null,
    status: "approved",
    zeplinReference: null,
    comments: null,
    inApp: false,
    inElement: false,
    inMock: false,
    ...entry,
  };
}

let server: FakeServer;
beforeEach(() => {
  stubBrowser();
  server = startServer();
  server.answers = {
    "GET /v1/locale/bundle": { bundles: [{ id: WEB, name: "web" }, { id: APP, name: "app" }] },
    "GET /v1/locale/item-kind": { itemKinds: [{ id: BUTTON, name: "button" }, { id: TITLE, name: "title" }] },
  };
});
afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
});

async function open(entries: readonly Entry[]): Promise<LocaleState> {
  server.answers[`GET ${ENTRY}`] = { list: entries };
  // The questions are drawn in it.
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  const state = await loadLocaleState(api);
  if (state === null) throw new Error("no state");
  mount(() => <LocaleOuter state={state} />);
  await settle();
  return state;
}
const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="LocaleRow"]')].slice(1);
function cell(row: number, column: string): HTMLElement {
  return get(`[data-column="${column}"]`, HTMLElement, rows()[row]);
}
const ids = (): string[] => rows().map((_row, at) => get("input", HTMLInputElement, cell(at, "ID")).value);
const header = (column: string): HTMLElement => get(`[data-header="${column}"]`, HTMLElement);
const sort = (column: string): Promise<void> => press(buttonOf("Sort", header(column)));
/** Leaves only these options of a filter chosen. */
async function filter(select: HTMLSelectElement, chosen: readonly string[]): Promise<void> {
  for (const option of select.options) option.selected = chosen.includes(option.text);
  select.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
}

it("the page loads its table, and says when it cannot", async () => {
  mount(() => <LocalePage />);
  expect(isLoading()).toBe(true);
  await settle();
  server.answers[`GET ${ENTRY}`] = { list: [makeEntry(1)] };
  await press(buttonOf("Try again"));
  expect([isLoading(), ids()]).toEqual([false, ["1"]]);
});

it("the table asks for bundles, item kinds and texts, and lists the texts in order", async () => {
  await open([makeEntry(1, { itemKindId: BUTTON }), makeEntry(2, { itemKindId: TITLE }), makeEntry(3)]);
  expect(takeSent(server)).toEqual(["GET /v1/locale/bundle", "GET /v1/locale/item-kind", `GET ${ENTRY}?bundles=${WEB}%2C${APP}`]);
  expect([ids(), textsOf("[data-header]").length, rows().map((row) => row.hasAttribute("data-even"))]).toEqual([["3", "1", "2"], 11, [false, true, false]]);
  await sort("Item Kind");
  expect([ids(), partOf("LocalePage").getAttribute("data-order")]).toEqual([["2", "1", "3"], "desc"]);
  await sort("English");
  expect([ids(), partOf("LocalePage").getAttribute("data-order")]).toEqual([["1", "2", "3"], "asc"]);
});

it("no section comes before an empty one", async () => {
  const state = await open([makeEntry(1, { section: "" }), makeEntry(2, { section: null }), makeEntry(3, { section: "A" })]);
  state.sort.set({ column: "Section", order: "asc" });
  await settle();
  expect(sortedEntries(state).map(({ id }) => id)).toEqual([2, 1, 3]);
});

it("the filters of section, item kind and status work together", async () => {
  await open([makeEntry(1, { section: "Away" }), makeEntry(2, { status: "onHold", itemKindId: BUTTON }), makeEntry(3)]);
  const select = (column: string): HTMLSelectElement => get("select", HTMLSelectElement, header(column));
  expect([...select("Section").options].map(({ text, selected }) => [text, selected])).toEqual([["Away", true], ["Home", true]]);
  await filter(select("Section"), ["Home"]);
  expect(ids()).toEqual(["3", "2"]);
  await filter(select("Item Kind"), ["button", "title"]);
  expect(ids()).toEqual(["2"]);
  await filter(select("Status"), ["Approved", "Discuss"]);
  expect(ids()).toEqual([]);
});

it("each field that is left saves that field alone", async () => {
  await open([makeEntry(1, { section: null, itemKindId: BUTTON })]);
  server.answers[`PATCH ${ENTRY}/1`] = null;
  takeSent(server);
  const saved = async (): Promise<unknown> => {
    await settle();
    const sent = takeSent(server);
    expect(sent.length).toBe(1);
    return bodyOf(sent[0]);
  };
  type(get("textarea", HTMLTextAreaElement, cell(0, "English")), "Hello", true);
  expect(await saved()).toEqual({ english: "Hello" });
  const link = get("input", HTMLInputElement, cell(0, "Zeplin Reference"));
  type(link, "zeplin", true);
  await settle();
  expect([takeSent(server), link.value]).toEqual([[], "zeplin"]);
  type(link, "https://zeplin.test", true);
  expect(await saved()).toEqual({ zeplinReference: "https://zeplin.test/" });
  expect(link.value).toBe("https://zeplin.test");
  expect(get("a", HTMLAnchorElement, cell(0, "Zeplin Reference")).textContent).toBe("https://zeplin.test/");
  get("input", HTMLInputElement, cell(0, "Mock")).click();
  expect(await saved()).toEqual({ inMock: true });
  await choose(get("select", HTMLSelectElement, cell(0, "Status")), "On Hold");
  expect(await saved()).toEqual({ status: "onHold" });
  const kind = get("select", HTMLSelectElement, cell(0, "Item Kind"));
  // A kind can be changed but not taken away.
  expect([...kind.options].map(({ text }) => text)).toEqual(["button", "title"]);
  kind.value = TITLE;
  kind.dispatchEvent(new InputEvent("input", { bubbles: true }));
  expect(await saved()).toEqual({ itemKindId: TITLE });
});

it("a new section is one to filter by once its field is left", async () => {
  await open([makeEntry(1)]);
  server.answers[`PATCH ${ENTRY}/1`] = null;
  type(get("input", HTMLInputElement, cell(0, "Section")), "Away", true);
  await settle();
  expect([...get("select", HTMLSelectElement, header("Section")).options].map(({ text }) => text)).toEqual(["Away"]);
});

it("adds, clones and deletes a text", async () => {
  await open([makeEntry(1, { section: null, itemKindId: BUTTON, zeplinReference: "https://a.test/" })]);
  server.answers[`POST ${ENTRY}`] = { id: 5 };
  takeSent(server);
  await press(buttonOf("Clone"));
  expect([bodyOf(takeSent(server)[0]), ids()]).toEqual([expect.objectContaining({ itemKindId: BUTTON, zeplinReference: "https://a.test/" }), ["1", "5"]]);
  expect(get("select", HTMLSelectElement, cell(1, "Item Kind")).value).toBe(BUTTON);
  server.answers[`DELETE ${ENTRY}/1`] = null;
  await press(buttonOf("Delete", rows()[0]));
  await press(buttonOf("Keep it"));
  expect([takeSent(server), ids()]).toEqual([[], ["1", "5"]]);
  await press(buttonOf("Delete", rows()[0]));
  await press(buttonOf("Yes, delete"));
  expect([takeSent(server), ids()]).toEqual([[`DELETE ${ENTRY}/1`], ["5"]]);
  server.answers[`POST ${ENTRY}`] = { id: 6 };
  await press(buttonOf("Add a text"));
  expect(bodyOf(takeSent(server)[0])).toMatchObject({ bundleId: WEB, status: "discuss", inElement: false });
  expect([ids(), get("select", HTMLSelectElement, cell(1, "Status")).value]).toEqual([["6", "5"], "Approved"]);
  await press(buttonOf("Delete", rows()[1]));
  await press(buttonOf("Yes, delete"));
  expect([ids(), lastToast()]).toEqual([["6", "5"], "We couldn’t reach Jigzi. Please check your connection and try again."]);
});

it("the bundles that are chosen are asked for", async () => {
  await open([makeEntry(1)]);
  takeSent(server);
  server.answers[`GET ${ENTRY}`] = { list: [makeEntry(8)] };
  await filter(get("select", HTMLSelectElement, partOf("LocalePage")), ["app"]);
  expect([takeSent(server), ids()]).toEqual([[`GET ${ENTRY}?bundles=${APP}`], ["8"]]);
});

it("the dialog hides, shows and moves columns", async () => {
  const state = await open([makeEntry(1)]);
  await press(buttonOf("Select columns to display"));
  const dialog = get("dialog", HTMLDialogElement);
  expect(dialog.open).toBe(true);
  const mark = async (name: string): Promise<void> => {
    const found = [...dialog.querySelectorAll("li, ul span")].find((each) => textOf(each) === name);
    await press(found ?? document.body);
  };
  await mark("Hebrew");
  await press(buttonOf("⇨", dialog));
  expect([state.visibleColumns.get().at(-1), state.hiddenColumns.get()]).toEqual(["Hebrew", ["Bundle"]]);
  await mark("Hebrew");
  await press(buttonOf("⇩", dialog));
  await press(buttonOf("⇧", dialog));
  expect(textsOf("[data-header]").slice(-2)).toEqual(["SortHebrew", ""]);
  await press(buttonOf("⇦", dialog));
  expect(state.hiddenColumns.get()).toEqual(["Bundle", "Hebrew"]);
  await press(buttonOf("⇦", dialog));
  expect(state.visibleColumns.get().length).toBe(11);
});
