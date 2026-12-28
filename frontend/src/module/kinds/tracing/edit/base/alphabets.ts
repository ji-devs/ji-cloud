// The shared alphabets: the list, one alphabet, a new language, the strokes of its letters, and hiding one (admins).
//
// Owns: entry/module/tracing/edit/src/base/alphabets.rs.
// Consumers: state.ts, actions.ts, strokes.ts, overlay, sidebar. Cases: alphabets.test.ts.
import type { LetterCase, TracingAlphabet, TracingAlphabetCreateRequest, TracingAlphabetId, TracingAlphabetSummary, TracingGlyphCreate } from "../../../../../contract/index";
import { api } from "../../../../../lib/api";
import { uploadUserImage } from "../../../../../lib/image-upload";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { imageLibUrl } from "../../../../../lib/path";
import { isGlyphReady, isGlyphUpdateValid, readyCount, validateAlphabet } from "../../../../../lib/tracing-alphabet";
import { error as toastError } from "../../../../../ui/toasts/toasts";
import type { ItemSource } from "../../body";
import { DEFAULT_LANE_WIDTH } from "../../common/items";
import { STATUS_CONFLICT } from "../../config";
import { STR_ERROR_HIDE, STR_ERROR_LANGUAGE, STR_ERROR_LANGUAGE_EXISTS, STR_ERROR_NEW_ALPHABET, STR_ERROR_READ_ALPHABET, STR_ERROR_SAVE_GLYPH, STR_ERROR_UPLOAD } from "../strings";
import { caseOf, requestSource } from "./actions";
import { createAddLanguage, sharedId, type AddLanguageState, type AlphabetEditor, type Base, type ManageLanguagesState } from "./state";
import { refreshBoard } from "./strokes";

/** What the "Add another language" dialog sends. */
export interface NewLanguage {
  readonly name: string;
  readonly direction: "ltr" | "rtl";
  readonly source:
    | { readonly kind: "font"; readonly hasCase: boolean; readonly glyphs: readonly { readonly label: string; readonly case: "upper" | "lower" | null; readonly outline: string }[] }
    /** A name for each picture, in their order. */
    | { readonly kind: "pictures"; readonly labels: readonly string[] };
}

function compareCodePoints(a: string, b: string): number {
  const [x, y] = [[...a], [...b]].map((text) => text.map((char) => char.codePointAt(0) ?? 0));
  const at = x?.findIndex((code, i) => code !== y?.[i]) ?? -1;
  if (at === -1) return a.length - b.length;
  return (x?.[at] ?? 0) - (y?.[at] ?? -1);
}

function sortedByName(alphabets: readonly TracingAlphabetSummary[]): TracingAlphabetSummary[] {
  return alphabets.toSorted((a, b) => compareCodePoints(a.name.toLowerCase(), b.name.toLowerCase()));
}

/** The alphabets for the select. When it fails, for example without a login, the list stays as it is. */
export async function loadAlphabets(base: Base): Promise<void> {
  const { result } = await api.withAuthStatus("tracing_alphabet.List", {}, { include_hidden: false });
  if (result.ok) base.alphabets.set(sortedByName(result.value.alphabets.filter((alphabet) => alphabet.ready_count > 0 || alphabet.can_edit)));
}

function isSourceAlphabet(base: Base, id: TracingAlphabetId): boolean {
  return sharedId(base.source.get()) === id;
}

/** Undefined when it cannot be read; the letters then say so when it is the source. */
export async function loadAlphabet(base: Base, id: TracingAlphabetId): Promise<TracingAlphabet | undefined> {
  if (isSourceAlphabet(base, id)) base.alphabetFailed.setNeq(false);
  const { result } = await api.withAuthStatus("tracing_alphabet.Get", { tracing_alphabet_id: id });
  const alphabet = result.ok ? result.value.alphabet : undefined;
  if (isSourceAlphabet(base, id)) {
    if (alphabet !== undefined) base.alphabet.set(alphabet);
    // The letters that were read before are still good.
    base.alphabetFailed.setNeq(alphabet === undefined && base.alphabet.get() === null);
  }
  return alphabet;
}

/** Opens the stroke tool on an alphabet, or says that it cannot be read. */
async function drawAlphabet(base: Base, id: TracingAlphabetId, failure: string): Promise<void> {
  const alphabet = await loadAlphabet(base, id);
  if (alphabet === undefined) toastError(failure);
  else openAlphabetEditor(base, alphabet);
}

/** The value of the Alphabet select: a built-in set, an action, or the id of a shared alphabet. */
export function selectAlphabet(base: Base, value: string): void {
  if (value === "add") base.dialog.set({ kind: "add", add: createAddLanguage() });
  else if (value === "manage") openManageLanguages(base);
  else requestSource(base, sourceOfValue(value, caseOf(base.source.get())));
}

function sourceOfValue(value: string, letterCase: LetterCase): ItemSource {
  switch (value) {
    case "english":
      return { BuiltIn: { set: "English", case: letterCase } };
    case "hebrew_print":
      return { BuiltIn: { set: "HebrewPrint", case: letterCase } };
    case "hebrew_cursive":
      return { BuiltIn: { set: "HebrewCursive", case: letterCase } };
    default:
      return { SharedAlphabet: { id: value, case: letterCase } };
  }
}

/** One after the other. */
export async function uploadPictures(dialog: AddLanguageState, files: readonly File[]): Promise<void> {
  dialog.uploading.set(true);
  dialog.error.set(null);
  for (const file of files) {
    const uploaded = await uploadUserImage("Sticker", file, null);
    if (uploaded.ok) dialog.pictures.set([...dialog.pictures.get(), { id: uploaded.value, url: imageLibUrl("User", "Resized", uploaded.value) }]);
    else dialog.error.set(STR_ERROR_UPLOAD);
  }
  dialog.uploading.set(false);
}

export function removePicture(dialog: AddLanguageState, index: number): void {
  dialog.pictures.set(dialog.pictures.get().toSpliced(index, 1));
}

const CASES = { upper: "Upper", lower: "Lower" } as const;

function createRequest(dialog: AddLanguageState, { name, direction, source }: NewLanguage): TracingAlphabetCreateRequest {
  const letters: TracingGlyphCreate[] =
    source.kind === "pictures"
      ? dialog.pictures.get().flatMap(({ id }, i) => {
          const label = source.labels[i];
          return label === undefined ? [] : [{ label: label.trim(), case: null, guide: { Image: { id, lib: "User", kind: "png" } }, lane_width: DEFAULT_LANE_WIDTH }];
        })
      : source.glyphs.map((glyph) => ({
          label: glyph.label,
          case: glyph.case === null ? null : CASES[glyph.case],
          guide: { Outline: glyph.outline },
          lane_width: DEFAULT_LANE_WIDTH,
        }));
  return {
    name: name.trim(),
    direction,
    source: source.kind === "pictures" ? "Pictures" : "Font",
    has_case: source.kind === "font" && source.hasCase,
    glyphs: letters,
  };
}

/** Saves the alphabet, then opens the stroke tool on it. */
export async function addLanguage(base: Base, dialog: AddLanguageState, language: NewLanguage): Promise<void> {
  const request = createRequest(dialog, language);
  const valid = validateAlphabet(request);
  if (!valid.ok) {
    dialog.error.set(valid.error);
    return;
  }
  dialog.saving.set(true);
  dialog.error.set(null);
  const { result, status } = await api.withAuthStatus("tracing_alphabet.Create", {}, request);
  dialog.saving.set(false);
  if (!result.ok) {
    dialog.error.set(status === STATUS_CONFLICT ? STR_ERROR_LANGUAGE_EXISTS : STR_ERROR_LANGUAGE);
    return;
  }
  base.dialog.set(null);
  void loadAlphabets(base);
  await drawAlphabet(base, result.value.id, STR_ERROR_NEW_ALPHABET);
}

/** At the first letter without strokes. */
export function openAlphabetEditor(base: Base, alphabet: TracingAlphabet): void {
  base.strokeTool.selected.set(null);
  base.strokeTool.mode.set("draw");
  base.alphabetEditor.set({
    alphabet: createMutable(alphabet),
    index: createMutable(Math.max(alphabet.glyphs.findIndex((glyph) => !isGlyphReady(glyph)), 0)),
    error: createMutable<string | null>(null),
  });
  refreshBoard(base);
}

/** "Draw strokes" of the alphabet that is the source. */
export function editCurrentAlphabet(base: Base): void {
  const id = sharedId(base.source.get());
  if (id !== undefined) void drawAlphabet(base, id, STR_ERROR_READ_ALPHABET);
}

export function stepAlphabetGlyph(base: Base, delta: 1 | -1): void {
  const editor = base.alphabetEditor.get();
  if (editor === null) return;
  const last = Math.max(editor.alphabet.get().glyphs.length - 1, 0);
  editor.index.set(Math.min(Math.max(editor.index.get() + delta, 0), last));
  base.strokeTool.selected.set(null);
  refreshBoard(base);
}

/** Every letter was saved when it was drawn, so the work can be taken up again. */
export function closeAlphabetEditor(base: Base): void {
  const editor = base.alphabetEditor.replace(null);
  void loadAlphabets(base);
  const alphabet = editor?.alphabet.get();
  if (alphabet !== undefined && readyCount(alphabet) > 0) {
    if (isSourceAlphabet(base, alphabet.id)) base.alphabet.set(alphabet);
    else requestSource(base, { SharedAlphabet: { id: alphabet.id, case: "Upper" } });
  }
  refreshBoard(base);
}

/** Only valid strokes are saved; the author can keep drawing with others. */
export async function saveGlyph(editor: AlphabetEditor, index: number): Promise<void> {
  const { id, glyphs } = editor.alphabet.get();
  const glyph = glyphs[index];
  if (glyph === undefined) return;
  const request = { strokes: glyph.strokes, lane_width: glyph.lane_width };
  if (!isGlyphUpdateValid(request)) return;
  const { result } = await api.withAuthStatus("tracing_alphabet.UpdateGlyph", { tracing_alphabet_id: id, u_16: index }, request);
  editor.error.set(result.ok ? null : STR_ERROR_SAVE_GLYPH);
}

function openManageLanguages(base: Base): void {
  const manage: ManageLanguagesState = { list: createMutable<readonly TracingAlphabetSummary[]>([]), error: createMutable<string | null>(null) };
  base.dialog.set({ kind: "manage", manage });
  void refreshManageList(manage.list);
}

async function refreshManageList(list: Mutable<readonly TracingAlphabetSummary[]>): Promise<void> {
  const { result } = await api.withAuthStatus("tracing_alphabet.List", {}, { include_hidden: true });
  if (result.ok) list.set(sortedByName(result.value.alphabets));
}

export async function setAlphabetHidden(base: Base, manage: ManageLanguagesState, id: TracingAlphabetId, isHidden: boolean): Promise<void> {
  const { result, status } = await api.withAuthStatus(isHidden ? "tracing_alphabet.Hide" : "tracing_alphabet.Unhide", { tracing_alphabet_id: id });
  if (result.ok) manage.error.set(null);
  else manage.error.set(status === STATUS_CONFLICT ? STR_ERROR_LANGUAGE_EXISTS : STR_ERROR_HIDE);
  void refreshManageList(manage.list);
  void loadAlphabets(base);
}
