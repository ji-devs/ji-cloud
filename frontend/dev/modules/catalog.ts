// What the developer page of the module kinds can open: one saved module per kind and mode.
//
// Owns: the choice of the module bodies. They come from samples/<kind>.json: a list of saved contents, the first of which
// stands for the kind in every mode that has none of its own (the modes of a kind share one body shape).
// The kinds, the modes and their names are the generated contract's (module-body.json), so a new kind or mode shows up
// here, or fails catalog.test.ts, without a list to keep.
// Consumers: server.ts, api.ts, page.ts. Cases: catalog.test.ts.
import fs from "node:fs";
import type { Body, LiteModule } from "../../src/contract/index";
import { STR_MODULE_DISPLAY_NAME, type ModuleKindSlug } from "../../src/ui/module-kind/module-kind.ts";
import type { MediaSpec } from "./media.ts";

type KindSlug = ModuleKindSlug | "legacy";

const STR_LEGACY_NAME = "Legacy";
// The editor calls both covers "Cover".
const STR_RESOURCE_COVER_NAME = "Resource Cover";
const STR_ONLY_MODE = "Sample";
const STR_NEW_MODULE = "New module";
/** A Legacy module has no mode; its slide has an activity or none. One sample of each. */
const STR_LEGACY = {
  stickers: "Stickers only",
  ask_questions: "Ask questions",
  puzzle: "Puzzle",
  say_something: "Say something",
  soundboard: "Soundboard",
  talk_type: "Talk or type",
  video: "Video",
} as const;
const STR_WORD_PUZZLES = {
  wordSearch: "Word search",
  crossword: "Crossword",
  hebrewWordSearch: "Word search (Hebrew)",
  hebrewCrossword: "Crossword (Hebrew)",
} as const;

export interface LegacySlide {
  readonly game: string;
  readonly slide: unknown;
  readonly media: Readonly<Record<string, MediaSpec>>;
}

export interface CatalogEntry {
  readonly slug: KindSlug;
  /** The ModuleKind spelling, as the API gives it. */
  readonly kind: LiteModule["kind"];
  readonly kindName: string;
  /** The mode's name, or what the sample shows. */
  readonly label: string;
  /** The mode's wire name; undefined for a kind without modes and for a new module. */
  readonly mode?: string;
  /** The body is the kind's first sample with another mode. */
  readonly modeReplaced: boolean;
  /** A new module opens in the editor only: it has nothing to play. */
  readonly playable: boolean;
  readonly jigId: string;
  readonly moduleId: string;
  readonly body: Body;
  /** What the host of the old slides answers for this module. */
  readonly legacy?: LegacySlide;
}

type Json = Record<string, unknown>;

interface LegacySample {
  readonly module: Json;
  readonly slide: unknown;
  readonly media: LegacySlide["media"];
}

interface ContractKind {
  readonly tables: { readonly modes: readonly { readonly mode: string; readonly label: string }[]; readonly chooseModeList: readonly string[] };
}

const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), "utf8")) as T;

const samplesFile = <T>(slug: KindSlug): T => readJson<T>(`samples/${slug}.json`);

/** The card kinds keep their mode in the shared base, every other kind at the top of its content. */
function modeOf(content: Json): unknown {
  return content["mode"] ?? (content["base"] as Json | undefined)?.["mode"];
}

function withMode(content: Json, mode: string): Json {
  return "mode" in content ? { ...content, mode } : { ...content, base: { ...(content["base"] as Json), mode } };
}

/** An editor opens on its first step, not on the one the fixture was saved in (often the preview). */
function onFirstStep(content: Json): Json {
  const state = content["editor_state"] as Json | undefined;
  if (state !== undefined) return { ...content, editor_state: { ...state, step: "One" } };
  return { ...content, base: { ...(content["base"] as Json), editor_state: { ...((content["base"] as Json)["editor_state"] as Json), step: "One" } } };
}

type Sample = Pick<CatalogEntry, "label" | "mode" | "modeReplaced" | "body" | "legacy">;

const asBody = (bodyKey: string, data: unknown): Body => ({ [bodyKey]: data }) as Body;

function legacySamples(): Sample[] {
  return Object.entries(samplesFile<Record<keyof typeof STR_LEGACY, LegacySample>>("legacy")).map(([activity, { module, slide, media }]) => ({
    label: STR_LEGACY[activity as keyof typeof STR_LEGACY],
    modeReplaced: false,
    body: asBody("legacy", module),
    legacy: { game: String(module["game_id"]), slide, media },
  }));
}

function wordPuzzlesSamples(): Sample[] {
  const samples = samplesFile<Record<keyof typeof STR_WORD_PUZZLES, Json>>("word-puzzles");
  return (Object.keys(STR_WORD_PUZZLES) as (keyof typeof STR_WORD_PUZZLES)[]).map((name) => ({
    label: STR_WORD_PUZZLES[name],
    mode: String(samples[name]["mode"]),
    modeReplaced: false,
    body: asBody("wordPuzzles", { content: onFirstStep(samples[name]) }),
  }));
}

function samplesOf(slug: KindSlug, bodyKey: string, { tables }: ContractKind): Sample[] {
  const samples = samplesFile<Json[]>(slug);
  const first = samples[0];
  if (first === undefined) throw new Error(`samples/${slug}.json is empty`);
  if (tables.modes.length === 0) return [{ label: STR_ONLY_MODE, modeReplaced: false, body: asBody(bodyKey, { content: onFirstStep(first) }) }];
  return tables.modes.map(({ mode, label }) => {
    const own = samples.find((content) => modeOf(content) === mode);
    return { label, mode, modeReplaced: own === undefined, body: asBody(bodyKey, { content: onFirstStep(own ?? withMode(first, mode)) }) };
  });
}

/** An id the API could give: a version 4 UUID, the same at every start of the server so that a link keeps working. */
function uuid(group: string, index: number): string {
  return `0000${group}-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

function buildCatalog(): CatalogEntry[] {
  const contract = readJson<{ kinds: Record<LiteModule["kind"], ContractKind>; moduleKind: Record<LiteModule["kind"], { asStr: string }>; newBody: Record<LiteModule["kind"], Body> }>(
    "../../src/contract/generated/fixtures/module-body.json",
  );
  const entries: Omit<CatalogEntry, "jigId" | "moduleId">[] = [];
  for (const [kind, { asStr }] of Object.entries(contract.moduleKind) as [LiteModule["kind"], { asStr: KindSlug }][]) {
    const slug = asStr;
    const bodyKey = Object.keys(contract.newBody[kind])[0] ?? "";
    const kindName = slug === "legacy" ? STR_LEGACY_NAME : slug === "resource-cover" ? STR_RESOURCE_COVER_NAME : STR_MODULE_DISPLAY_NAME[slug];
    const shared = { slug, kind, kindName };
    const samples = slug === "legacy" ? legacySamples() : slug === "word-puzzles" ? wordPuzzlesSamples() : samplesOf(slug, bodyKey, contract.kinds[kind]);
    for (const sample of samples) entries.push({ ...shared, ...sample, playable: true });
    // Nobody makes a Legacy module: its editor is a blank page.
    if (slug !== "legacy") entries.push({ ...shared, label: STR_NEW_MODULE, modeReplaced: false, playable: false, body: contract.newBody[kind] });
  }
  return entries.map((entry, index) => ({ ...entry, jigId: uuid("1110", index), moduleId: uuid("2220", index) }));
}

export const CATALOG: readonly CatalogEntry[] = buildCatalog();

export function editorPath(entry: CatalogEntry): string {
  return `/module/${entry.slug}/edit/jig/${entry.jigId}/${entry.moduleId}`;
}

export function playerPath(entry: CatalogEntry): string {
  return `/module/${entry.slug}/play/jig/${entry.jigId}/${entry.moduleId}?draft_or_live=draft`;
}
