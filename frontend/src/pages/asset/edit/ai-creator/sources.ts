// The material that the teacher adds: files and links, each read by the server on its own
// (frontend/apps/crates/entry/asset/edit/src/ai_creator/actions.rs:434-459,486-691).
// One that was taken away says nothing more. One that fails when the chat has gone on is only mentioned.
//
// Consumers: widget.tsx, upload.tsx, build.ts. Cases: chat.test.ts.
import type { Result, SourceKind, SourceResponse } from "../../../../contract/index";
import { api } from "../../../../lib/api";
import { rethrowIfCrash } from "../../../../lib/crash";
import { BYTES_IN_MB, limit } from "../../../../lib/limits";
import { createMutable } from "../../../../lib/mutable";
import { sideEffectStatusCode } from "../../../../lib/side-effect-status-code";
import { STR_UNAVAILABLE } from "../edit/assess-review/requests";
import { debugSource } from "./debug";
import { plural, sourceKindText, STR_RATE_LIMITED } from "./lines";
import { uploadSourceFile } from "./source-file";
import { pushAi, pushNote, pushUser, readSources, setTag, syncSources, type AiCreatorState, type Source, type SourceProblem, type SourceView, type Widget } from "./state";
import { choose } from "./turns";

const ACCEPTED_FILES = ".pdf,.txt,application/pdf,text/plain";

const PROBLEM_TEXTS: Readonly<Record<Exclude<SourceProblem, "TooLarge">, string>> = {
  Unreadable:
    "I couldn't read this file. It may be a scanned picture or password-protected. Try another copy, or tell me the topic and I'll write the questions myself.",
  UnreadableLink: "I couldn't read that page. Try another link, or tell me the topic and I'll write the questions myself.",
  Unsupported: "I can read PDF and text files, or a link to a web page. Could you send it in one of those?",
};
const STR_TOO_LARGE = (mb: number): string => `That file is over ${mb} MB. Try a smaller copy, or paste a link to the page instead.`;
const STR_TOO_LARGE_TOGETHER = (mb: number): string => `Those PDFs are over ${mb} MB together. Take one away, try a smaller copy, or paste a link to the page instead.`;
const STR_TOO_MANY = "That's the most material I can read for one JIG.";
const STR_OVER_LIMIT = (mb: number): string => `Over ${mb} MB`;
const STR_OVER_LIMIT_TOGETHER = (mb: number): string => `Over ${mb} MB together`;
const STR_CANNOT_READ = "Can't read";
const STR_NOT_READ = "Not read";

const problemText = (problem: SourceProblem): string => (problem === "TooLarge" ? STR_TOO_LARGE(limit("creatorSourceMb")) : PROBLEM_TEXTS[problem]);

export function sayProblem(state: AiCreatorState, problem: SourceProblem): void {
  pushAi(state, problemText(problem), { kind: "SourceProblem", problem });
}

/** What the last message of the AI offers. */
function activeWidget(state: AiCreatorState): Widget["kind"] | undefined {
  const entry = state.entries.get()[state.active.get()];
  return entry?.kind === "Ai" ? entry.widget?.kind : undefined;
}

/** The source could not be read: with what to do about it while the chat is about the material, as a note after that. */
function sayFailure(state: AiCreatorState, text: string, widget: Widget): void {
  const kind = activeWidget(state);
  if (kind === "Upload" || kind === "SourceProblem") pushAi(state, text, widget);
  else pushNote(state, text);
}

/** The list of the sources, with "Use these", stands under the messages while one is added. */
function showList(state: AiCreatorState): void {
  if (activeWidget(state) !== "Upload") pushAi(state, "", { kind: "Upload" });
}

/** 429, no AI key, a failed AI service or no connection: the source may be fine. */
function isServiceProblem(status: number): boolean {
  return [429, 501, 502, 0].includes(status);
}

function sayServiceProblem(state: AiCreatorState, status: number): void {
  sayFailure(state, status === 429 ? STR_RATE_LIMITED : STR_UNAVAILABLE, { kind: "Upload" });
}

function pdfBytesTogether(state: AiCreatorState): number {
  return notFailed(state).reduce((sum, { pdfBytes }) => sum + pdfBytes, 0);
}

function notFailed(state: AiCreatorState): readonly Source[] {
  return state.sources.get().filter(({ view }) => view.get().status !== "error");
}

/** can_add_source: says so when there are as many as can be read. */
function hasRoom(state: AiCreatorState): boolean {
  if (notFailed(state).length < limit("creatorSourcesPerJig")) return true;
  pushAi(state, STR_TOO_MANY, { kind: "Upload" });
  return false;
}

function addSource(state: AiCreatorState, name: string, kind: SourceKind, pdfBytes = 0): Source {
  const source: Source = { kind, pdfBytes, view: createMutable<SourceView>({ name, meta: sourceKindText(kind), status: "reading", error: "" }), id: undefined, pages: null };
  state.sources.update((sources) => [...sources, source]);
  return source;
}

export function removeSource(state: AiCreatorState, source: Source): void {
  state.sources.update((sources) => sources.filter((other) => other !== source));
  syncSources(state);
  if (readSources(state).length === 0) setTag(state, "sources", "default");
}

function isWanted(state: AiCreatorState, source: Source): boolean {
  return state.sources.get().includes(source);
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
export function addFile(state: AiCreatorState, file: File): void {
  const { name, size } = file;
  const isPdf = name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
  const mostMb = limit("creatorSourceMb");
  const mostPdfsMb = limit("creatorPdfsMb");
  if (size > mostMb * BYTES_IN_MB) {
    pushUser(state, "", { name, error: STR_OVER_LIMIT(mostMb) });
    sayProblem(state, "TooLarge");
    return;
  }
  if (isPdf && pdfBytesTogether(state) + size > mostPdfsMb * BYTES_IN_MB) {
    pushUser(state, "", { name, error: STR_OVER_LIMIT_TOGETHER(mostPdfsMb) });
    // One of the others can be taken away in the list.
    pushAi(state, STR_TOO_LARGE_TOGETHER(mostPdfsMb), { kind: "Upload" });
    return;
  }
  if (!hasRoom(state)) return;
  pushUser(state, "", { name, error: "" });
  const source = addSource(state, name, isPdf ? "Pdf" : "Text", isPdf ? size : 0);
  showList(state);
  void readFile(state, source, file, isPdf);
}

async function readFile(state: AiCreatorState, source: Source, file: File, isPdf: boolean): Promise<void> {
  const { name } = source.view.get();
  const answer: Result<SourceResponse, number> = state.debug
    ? { ok: true, value: debugSource(name, isPdf) }
    : await uploadSourceFile(file, { name, kind: isPdf ? "pdf" : "text" });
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
  if (!isWanted(state, source)) return;
  if (isServiceProblem(status)) {
    fail(source, STR_NOT_READ);
    sayServiceProblem(state, status);
    return;
  }
  const problem: SourceProblem = status === 413 ? "TooLarge" : status === 415 ? "Unsupported" : "Unreadable";
  fail(source, problem === "TooLarge" ? STR_OVER_LIMIT(limit("creatorSourceMb")) : STR_CANNOT_READ);
  sayFailure(state, problemText(problem), { kind: "SourceProblem", problem });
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
export function addLink(state: AiCreatorState, url: string): void {
  if (!hasRoom(state)) return;
  pushUser(state, url);
  const source = addSource(state, linkName(url), "Link");
  showList(state);
  void readLink(state, source, url);
}

async function readLink(state: AiCreatorState, source: Source, url: string): Promise<void> {
  const answer: Result<SourceResponse, number> = state.debug ? { ok: true, value: debugSource(url, false) } : await requestLink(url);
  if (answer.ok) {
    source.id = answer.value.source_id;
    const { name: title } = answer.value;
    // The title of the page, above its host.
    source.view.update(({ name: host, ...view }) => ({ ...view, name: title === "" ? host : title, meta: host, status: "read" }));
    syncSources(state);
    return;
  }
  const status = answer.error;
  await sideEffectStatusCode(status);
  if (!isWanted(state, source)) return;
  if (isServiceProblem(status)) {
    fail(source, STR_NOT_READ);
    sayServiceProblem(state, status);
    return;
  }
  fail(source, STR_CANNOT_READ);
  sayFailure(state, PROBLEM_TEXTS.UnreadableLink, { kind: "SourceProblem", problem: "UnreadableLink" });
}

async function requestLink(url: string): Promise<Result<SourceResponse, number>> {
  const { result, status } = await api.withAuthStatus("ai_creator.SourceLink", {}, { url });
  return result.ok ? result : { ok: false, error: status };
}

/** sources_done: `label` is what the teacher says. Without `use`, the sources added so far are dropped. */
export function finishSources(state: AiCreatorState, label: string, use: boolean): void {
  if (state.pending.get()) return;
  if (!use) {
    state.sources.set([]);
    syncSources(state);
  }
  state.sourcesExpired.setNeq(false);
  choose(state, "sources", use ? "uploaded" : "default", { sources_done: true }, label);
}
