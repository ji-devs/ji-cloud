import { afterEach, expect, it, vi } from "vitest";
import { settle } from "../../../../shell/edit/testing";
import { addLanguage, closeAlphabetEditor, editCurrentAlphabet, openAlphabetEditor, removePicture, selectAlphabet, setAlphabetHidden, stepAlphabetGlyph, uploadPictures, type NewLanguage } from "./alphabets";
import type { AddLanguageState, Base } from "./state";
import { deleteStroke } from "./strokes";
import { alphabet, ALPHABET_ID, createTestBase, glyph, item, LINE, stubApi, summary, type SentRequest } from "./testing";

vi.mock(import("../../../../../lib/auth"), async (original) => ({ ...(await original()), getUser: () => null }));
const mock = vi.hoisted(() => ({ uploadUserImage: vi.fn(), toastError: vi.fn() }));
vi.mock("../../../../../lib/image-upload", () => mock);
vi.mock(import("../../../../../ui/toasts/toasts"), async (original) => ({ ...(await original()), error: mock.toastError }));

afterEach(() => vi.unstubAllGlobals());

const SHARED = { SharedAlphabet: { id: ALPHABET_ID, case: "Upper" } } as const;
const LANGUAGE: NewLanguage = { name: " Russian ", direction: "ltr", source: { kind: "font", hasCase: true, glyphs: [{ label: "Б", case: "upper", outline: "M0 0 L1 1" }, { label: "б", case: "lower", outline: "M0 0 L1 1" }] } };
const names = (base: Base): string[] => base.alphabets.get().map(({ name }) => name);
const kinds = (sent: SentRequest[]): string[] => sent.map(({ method, path }) => `${method} ${path}`);

function addDialog(base: Base): AddLanguageState {
  selectAlphabet(base, "add");
  const dialog = base.dialog.get();
  if (dialog?.kind !== "add") throw new Error("no dialog");
  return dialog.add;
}

it("lists the alphabets that are ready or can be edited, by name without regard to case", async () => {
  const sent = stubApi(() => [200, { alphabets: [summary("greek"), summary("Zulu"), summary("Empty", { ready_count: 0 }), summary("Arabic", { ready_count: 0, can_edit: true })] }]);
  const { base } = createTestBase();
  await settle();
  expect(names(base)).toEqual(["Arabic", "greek", "Zulu"]);
  expect(sent).toMatchObject([{ method: "GET", path: "", query: "?include_hidden=false" }]);
});

it("loads the alphabet of the source, and drops one that is no longer the source", async () => {
  stubApi(({ path }) => (path === `/${ALPHABET_ID}` ? [200, { alphabet: alphabet([glyph("Б")]), can_edit: true }] : undefined));
  const { base } = createTestBase({ source: SHARED });
  await settle();
  expect(base.alphabet.get()?.name).toBe("Russian");
  const other = createTestBase({ source: SHARED });
  selectAlphabet(other.base, "hebrew_print");
  await settle();
  expect([other.base.alphabet.get(), other.base.source.get()]).toEqual([null, { BuiltIn: { set: "HebrewPrint", case: "Upper" } }]);
  selectAlphabet(other.base, ALPHABET_ID);
  await settle();
  expect([other.base.alphabet.get()?.name, other.base.source.get()]).toEqual(["Russian", SHARED]);
});

it("creates a language, then opens its first letter without strokes", async () => {
  const created = alphabet([glyph("Б"), glyph("б", { strokes: [] })]);
  const sent = stubApi(({ method, path }) => {
    if (method === "POST") return [201, { id: ALPHABET_ID }];
    return path === "" ? [200, { alphabets: [] }] : [200, { alphabet: created, can_edit: true }];
  });
  const { base } = createTestBase();
  const dialog = addDialog(base);
  await settle();
  sent.length = 0;
  await addLanguage(base, dialog, LANGUAGE);
  await settle();
  expect(kinds(sent)).toEqual(["POST ", "GET ", `GET /${ALPHABET_ID}`]);
  expect(sent.find(({ method }) => method === "POST")?.body).toEqual({
    name: "Russian",
    direction: "ltr",
    source: "Font",
    has_case: true,
    glyphs: [
      { label: "Б", case: "Upper", guide: { Outline: "M0 0 L1 1" }, lane_width: 160 },
      { label: "б", case: "Lower", guide: { Outline: "M0 0 L1 1" }, lane_width: 160 },
    ],
  });
  expect([base.dialog.get(), base.alphabetEditor.get()?.index.get(), base.board.get()]).toMatchObject([null, 1, { toolOpen: true, label: "Tracing board, б", guideOutline: "M0 0 L100 100" }]);
});

it("says so when a new language or the alphabet of the source cannot be read", async () => {
  stubApi(({ method }) => (method === "POST" ? [201, { id: ALPHABET_ID }] : undefined));
  const { base } = createTestBase({ source: SHARED });
  await settle();
  expect([base.alphabetFailed.get(), mock.toastError.mock.calls]).toEqual([true, []]);
  await addLanguage(base, addDialog(base), LANGUAGE);
  editCurrentAlphabet(base);
  await settle();
  expect(mock.toastError.mock.calls).toEqual([
    ["The language was added, but could not be opened. Choose it from the Alphabet list, then press Draw strokes."],
    ["The alphabet could not be opened. Please try again."],
  ]);
  expect(base.alphabetEditor.get()).toBeNull();
});

it.each([
  [409, "A language with this name already exists."],
  [500, "The language could not be added."],
])("an answer %i keeps the dialog open with a text", async (status, text) => {
  stubApi(({ method }) => (method === "POST" ? [status, {}] : undefined));
  const { base } = createTestBase();
  const dialog = addDialog(base);
  await addLanguage(base, dialog, LANGUAGE);
  expect([base.dialog.get()?.kind, dialog.error.get(), dialog.saving.get()]).toEqual(["add", text, false]);
});

it("does not send a language that breaks the rules", async () => {
  const sent = stubApi(() => undefined);
  const { base } = createTestBase();
  const dialog = addDialog(base);
  await addLanguage(base, dialog, { ...LANGUAGE, name: "x".repeat(41) });
  expect([dialog.error.get(), kinds(sent).filter((kind) => kind.startsWith("POST"))]).toEqual(["name must be 1 to 40 characters", []]);
});

it("uploads the pictures in turn, and goes on after one that fails", async () => {
  const sent = stubApi(({ method }) => (method === "POST" ? [409, {}] : undefined));
  const { base } = createTestBase();
  const dialog = addDialog(base);
  mock.uploadUserImage.mockResolvedValueOnce({ ok: true, value: "one" }).mockResolvedValueOnce({ ok: false, error: {} }).mockResolvedValueOnce({ ok: true, value: "three" });
  const files = ["a.png", "b.png", "c.png"].map((name) => new File(["x"], name));
  const done = uploadPictures(dialog, files);
  expect(dialog.uploading.get()).toBe(true);
  await done;
  expect(mock.uploadUserImage.mock.calls).toEqual(files.map((file) => ["Sticker", file, null]));
  expect([dialog.pictures.get().map(({ id }) => id), dialog.error.get(), dialog.uploading.get()]).toEqual([["one", "three"], "A picture could not be uploaded.", false]);
  await addLanguage(base, dialog, { name: "Mine", direction: "rtl", source: { kind: "pictures", labels: [" a ", "b"] } });
  removePicture(dialog, 0);
  expect(dialog.pictures.get().map(({ id }) => id)).toEqual(["three"]);
  const picture = (id: string, label: string) => ({ label, case: null, guide: { Image: { id, lib: "User", kind: "png" } }, lane_width: 160 });
  expect(sent.find(({ method }) => method === "POST")?.body).toEqual({ name: "Mine", direction: "rtl", source: "Pictures", has_case: false, glyphs: [picture("one", "a"), picture("three", "b")] });
});

it("saves a letter's strokes when they are valid, and shows a failure until the next save", async () => {
  let status = 500;
  const sent = stubApi(({ method }) => (method === "PUT" ? [status, {}] : undefined));
  const { base } = createTestBase();
  openAlphabetEditor(base, alphabet([glyph("Б", { strokes: [LINE, LINE] }), glyph("в", { strokes: [LINE, { path: "nonsense" }] })]));
  await settle();
  sent.length = 0;
  deleteStroke(base, 0);
  await settle();
  expect(sent).toMatchObject([{ method: "PUT", path: `/${ALPHABET_ID}/glyph/0`, body: { strokes: [LINE], lane_width: 160 } }]);
  const editor = base.alphabetEditor.get();
  expect(editor?.error.get()).toBe("The strokes could not be saved.");
  status = 204;
  deleteStroke(base, 0);
  await settle();
  expect([editor?.error.get(), sent.at(-1)?.body]).toEqual([null, { strokes: [], lane_width: 160 }]);
  stepAlphabetGlyph(base, 1);
  stepAlphabetGlyph(base, 1);
  expect(editor?.index.get()).toBe(1);
  deleteStroke(base, 0);
  await settle();
  expect(sent).toHaveLength(2);
});

it("Done makes the alphabet the source, after a question when there are items", async () => {
  stubApi(({ path }) => (path === `/${ALPHABET_ID}` ? [200, { alphabet: alphabet([glyph("Б")]), can_edit: true }] : undefined));
  const empty = createTestBase();
  openAlphabetEditor(empty.base, alphabet([glyph("Б")]));
  closeAlphabetEditor(empty.base);
  expect([empty.base.alphabetEditor.get(), empty.base.source.get()]).toEqual([null, SHARED]);
  const filled = createTestBase({ items: [item("A")] });
  openAlphabetEditor(filled.base, alphabet([glyph("Б")]));
  closeAlphabetEditor(filled.base);
  expect(filled.base.pending.get()).toEqual({ source: SHARED, itemCount: 1 });
  const undrawn = createTestBase();
  openAlphabetEditor(undrawn.base, alphabet([glyph("Б", { strokes: [] })]));
  closeAlphabetEditor(undrawn.base);
  expect(undrawn.base.source.get()).toEqual({ BuiltIn: { set: "English", case: "Upper" } });
  await settle();
  editCurrentAlphabet(empty.base);
  await settle();
  expect(empty.base.alphabetEditor.get()?.alphabet.get().name).toBe("Russian");
});

it("hides and shows a language, and reads both lists again", async () => {
  let status = 204;
  const sent = stubApi(({ method }) => (method === "POST" ? [status, {}] : [200, { alphabets: [summary("Zulu", { hidden: true }), summary("Arabic")] }]));
  const { base } = createTestBase();
  selectAlphabet(base, "manage");
  await settle();
  const dialog = base.dialog.get();
  if (dialog?.kind !== "manage") throw new Error("no dialog");
  expect(dialog.manage.list.get().map(({ name }) => name)).toEqual(["Arabic", "Zulu"]);
  sent.length = 0;
  await setAlphabetHidden(base, dialog.manage, ALPHABET_ID, true);
  await settle();
  expect(sent.map(({ method, path, query }) => `${method} ${path}${query}`)).toEqual([`POST /${ALPHABET_ID}/hide`, "GET ?include_hidden=true", "GET ?include_hidden=false"]);
  for (const [answer, text] of [[409, "A language with this name already exists."], [500, "The language could not be changed."], [204, null]] as const) {
    status = answer;
    await setAlphabetHidden(base, dialog.manage, ALPHABET_ID, false);
    expect(dialog.manage.error.get()).toBe(text);
  }
  expect(kinds(sent)).toContain(`POST /${ALPHABET_ID}/unhide`);
});
