// The material that the teacher adds: files and links, each read by the server on its own
// (frontend/apps/crates/entry/asset/edit/src/ai_creator/actions.rs:434-459,486-691).
//
// Legacy behavior: a source cannot be removed; only sourcesDone without them, or an expired one, empties the list
// (ai_creator/actions.rs:670-675, PB-Q-ai-creator-11). One that fails late interrupts whatever step the chat is at, also when
// it is not wanted any more (ai_creator/actions.rs:587-605,651-664, PB-Q-ai-creator-35).
// Consumers: widget.tsx, upload.tsx, build.ts. Cases: chat.test.ts.
import type { Result, SourceKind, SourceResponse } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { rethrowIfCrash } from "../../../../lib/crash";
import { createMutable } from "../../../../lib/mutable";
import { sideEffectStatusCode } from "../../../../lib/side-effect-status-code";
import { STR_UNAVAILABLE } from "../edit/assess-review/requests";
import { debugSource } from "./debug";
import { plural, STR_RATE_LIMITED } from "./lines";
import { uploadSourceFile } from "./source-file";
import { pushAi, pushUser, syncSources, updateBrief, type AiCreatorState, type Source, type SourceProblem, type SourceView } from "./state";
import { send } from "./turns";

/** The server's limits (shared/rust/src/domain/ai_creator.rs:34-39). */
const MAX_SOURCES = 5;
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES_TOGETHER = 10 * 1024 * 1024;

const ACCEPTED_FILES = ".pdf,.txt,application/pdf,text/plain";

const PROBLEM_TEXTS: Readonly<Record<SourceProblem, string>> = {
  TooLarge: "That file is over 5 MB. Try a smaller copy, or paste a link to the page instead.",
  Unreadable:
    "I couldn't read this file. It may be a scanned picture or password-protected. Try another copy, or tell me the topic and I'll write the questions myself.",
  UnreadableLink: "I couldn't read that page. Try another link, or tell me the topic and I'll write the questions myself.",
  Unsupported: "I can read PDF and text files, or a link to a web page. Could you send it in one of those?",
};
const STR_TOO_MANY = "That's the most material I can read for one JIG (5 sources).";
const STR_OVER_LIMIT = "Over 5 MB";
const STR_CANNOT_READ = "Can't read";
const STR_NOT_READ = "Not read";
const STR_PDF = "PDF";
const STR_TEXT = "Text";

export function sayProblem(state: AiCreatorState, problem: SourceProblem): void {
  pushAi(state, PROBLEM_TEXTS[problem], { kind: "SourceProblem", problem });
}

/** 429, no AI key, a failed AI service or no connection: the source may be fine. */
function isServiceProblem(status: number): boolean {
  return [429, 501, 502, 0].includes(status);
}

function sayServiceProblem(state: AiCreatorState, status: number): void {
  pushAi(state, status === 429 ? STR_RATE_LIMITED : STR_UNAVAILABLE, { kind: "Upload" });
}

function pdfBytesTogether(state: AiCreatorState): number {
  return notFailed(state).reduce((sum, { pdfBytes }) => sum + pdfBytes, 0);
}

function notFailed(state: AiCreatorState): readonly Source[] {
  return state.sources.get().filter(({ view }) => view.get().status !== "error");
}

/** can_add_source: says so when there are as many as can be read. */
function hasRoom(state: AiCreatorState): boolean {
  if (notFailed(state).length < MAX_SOURCES) return true;
  pushAi(state, STR_TOO_MANY, { kind: "Upload" });
  return false;
}

function addSource(state: AiCreatorState, name: string, kind: SourceKind, meta: string, pdfBytes = 0): Source {
  const source: Source = { name, kind, pdfBytes, view: createMutable<SourceView>({ meta, status: "reading", error: "" }), id: undefined, pages: null };
  state.sources.update((sources) => [...sources, source]);
  return source;
}

function fail(source: Source, error: string): void {
  source.view.update((view) => ({ ...view, status: "error", error }));
}

/** pick_document: the browser's file picker. */
export function pickDocument(state: AiCreatorState): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ACCEPTED_FILES;
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (file !== undefined) addFile(state, file);
  });
  input.click();
}

/** add_file: picked or dropped. */
// Legacy behavior: PDFs that are too large together are refused with the text for one file over 5 MB
// (ai_creator/actions.rs:530-533, PB-Q-ai-creator-07).
export function addFile(state: AiCreatorState, file: File): void {
  const { name, size } = file;
  const isPdf = name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
  if (size > MAX_SOURCE_BYTES || (isPdf && pdfBytesTogether(state) + size > MAX_PDF_BYTES_TOGETHER)) {
    pushUser(state, "", { name, error: STR_OVER_LIMIT });
    sayProblem(state, "TooLarge");
    return;
  }
  if (!hasRoom(state)) return;
  pushUser(state, "", { name, error: "" });
  const source = addSource(state, name, isPdf ? "Pdf" : "Text", isPdf ? STR_PDF : STR_TEXT, isPdf ? size : 0);
  void readFile(state, source, file, isPdf);
}

async function readFile(state: AiCreatorState, source: Source, file: File, isPdf: boolean): Promise<void> {
  const answer: Result<SourceResponse, number> = state.debug
    ? { ok: true, value: debugSource(source.name, isPdf) }
    : await uploadSourceFile(file, { name: source.name, kind: isPdf ? "pdf" : "text" });
  if (answer.ok) {
    const { source_id, pages } = answer.value;
    source.id = source_id;
    source.pages = pages;
    source.view.update((view) => ({ ...view, status: "read", meta: pages === null ? view.meta : plural(pages, "page", "pages") }));
    syncSources(state);
    return;
  }
  const status = answer.error;
  // Without a reason of its own the row says that the file can't be read, until a 401 or 403 leaves the page.
  fail(source, "");
  await sideEffectStatusCode(status);
  if (isServiceProblem(status)) {
    fail(source, STR_NOT_READ);
    sayServiceProblem(state, status);
    return;
  }
  const problem: SourceProblem = status === 413 ? "TooLarge" : status === 415 ? "Unsupported" : "Unreadable";
  fail(source, problem === "TooLarge" ? STR_OVER_LIMIT : STR_CANNOT_READ);
  sayProblem(state, problem);
}

/** The host of a link without its "www."; the link itself when it has none. */
function linkName(link: string): string {
  try {
    const { hostname } = new URL(link);
    return hostname === "" ? link : hostname.replace(/^(www\.)+/, "");
  } catch (error) {
    rethrowIfCrash(error);
    return link;
  }
}

/** add_link: a web page. */
// Legacy behavior: its row shows the host as its name and again below it, never the title of the page
// (ai_creator/actions.rs:616-633,646-650, PB-Q-ai-creator-30).
export function addLink(state: AiCreatorState, url: string): void {
  if (!hasRoom(state)) return;
  pushUser(state, url);
  const name = linkName(url);
  void readLink(state, addSource(state, name, "Link", name), url);
}

async function readLink(state: AiCreatorState, source: Source, url: string): Promise<void> {
  const answer: Result<SourceResponse, number> = state.debug ? { ok: true, value: debugSource(url, false) } : await requestLink(url);
  if (answer.ok) {
    source.id = answer.value.source_id;
    source.view.update((view) => ({ ...view, status: "read" }));
    syncSources(state);
    return;
  }
  const status = answer.error;
  await sideEffectStatusCode(status);
  if (isServiceProblem(status)) {
    fail(source, STR_NOT_READ);
    sayServiceProblem(state, status);
    return;
  }
  fail(source, STR_CANNOT_READ);
  sayProblem(state, "UnreadableLink");
}

async function requestLink(url: string): Promise<Result<SourceResponse, number>> {
  const { result, status } = await api.withAuthStatus("ai_creator.SourceLink", {}, { url });
  return result.ok ? result : { ok: false, error: status };
}

/** sources_done: `label` is what the teacher says. Without `use`, the sources added so far are dropped. */
export function finishSources(state: AiCreatorState, label: string, use: boolean): void {
  if (!use) {
    state.sources.set([]);
    syncSources(state);
  }
  updateBrief(state, "sources", use ? "uploaded" : "default", { sources_done: true });
  send(state, label, { typed: false, show: true });
}
