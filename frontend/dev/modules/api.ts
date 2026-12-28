// The API of the developer page: answers the requests of a module editor or player that runs by itself, from the catalog.
//
// Owns: the saved bodies of this run (a save lasts until the server stops) and the answers. A route that is not here gets
// 501 and a line in the terminal, never a call to a real API. Consumer: server.ts. Cases: server.test.ts.
import fs from "node:fs";
import type { Body, CategoryResponse, GetJigPlaylistsResponse, ImageResponse, ImageSearchResponse, JigResponse, ListenResponse, MetadataResponse, ModuleResponse, ModuleUpdateRequest, SuggestSayingsRequest, SuggestSayingsResponse, TracingAlphabetListResponse, UserProfile, UserRecentImageListResponse, UserRecentImageResponse, UserRecentImageUpsertRequest } from "../../src/contract/index";
import { CATALOG, type CatalogEntry } from "./catalog.ts";

const STR_PICTURE_NAME = "Sample picture";
const SAMPLE_TIME = "2026-01-01T00:00:00Z";
const PICTURE_COUNT = 8;

export interface Answer {
  readonly status: number;
  readonly json?: unknown;
}

function contractFixture<T>(name: string): T {
  const file = new URL(`../../src/contract/generated/fixtures/${name}.json`, import.meta.url);
  return (JSON.parse(fs.readFileSync(file, "utf8")) as { value: T }).value;
}

const JIG = contractFixture<JigResponse>("jig-response");
const PROFILE = contractFixture<UserProfile>("user-profile");

const PICTURES: readonly ImageResponse[] = Array.from({ length: PICTURE_COUNT }, (_, index) => ({
  metadata: {
    id: `00003330-0000-4000-8000-${String(index).padStart(12, "0")}`,
    name: `${STR_PICTURE_NAME} ${index + 1}`,
    description: "",
    translated_description: {},
    is_premium: false,
    size: "Sticker",
    kind: "png",
    publish_at: SAMPLE_TIME,
    styles: [],
    tags: [],
    age_ranges: [],
    affiliations: [],
    categories: [],
    created_at: SAMPLE_TIME,
    updated_at: null,
  },
}));

const METADATA: MetadataResponse = { image_styles: [], animation_styles: [], age_ranges: [], affiliations: [], resource_types: [], subjects: [], image_tags: [] };

const saved = new Map<string, Body>();
/** Whether what an editor saved can be played, as it said. */
const savedComplete = new Map<string, boolean>();

const canPlay = ({ moduleId, playable }: CatalogEntry): boolean => savedComplete.get(moduleId) ?? playable;

function moduleAnswer(entry: CatalogEntry): ModuleResponse {
  return {
    module: { id: entry.moduleId, stable_id: entry.moduleId, body: saved.get(entry.moduleId) ?? entry.body, is_complete: canPlay(entry), is_updated: false, created_at: SAMPLE_TIME, updated_at: SAMPLE_TIME },
  };
}

function jigAnswer(entry: CatalogEntry): JigResponse {
  const modules = [{ id: entry.moduleId, stable_id: entry.moduleId, kind: entry.kind, is_complete: canPlay(entry) }];
  return { ...JIG, id: entry.jigId, jigData: { ...JIG.jigData, displayName: `${entry.kindName}: ${entry.label}`, modules } };
}

/** What every recording "says": all of one of the samples' words, a part of others, and nothing of the rest. */
const HEARD = "שבת שלום";
const SAYINGS: SuggestSayingsResponse["sayings"] = [
  { text: "שַׁבָּת שָׁלוֹם", transliteration: "Shabbat shalom" },
  { text: "בּוֹקֶר טוֹב", transliteration: "Boker tov" },
  { text: "חַג שָׂמֵחַ", transliteration: "Chag sameach" },
];

const NOT_FOUND: Answer = { status: 404, json: { message: "not one of the developer page's modules" } };

/** The answer of the API to a request, or undefined when the developer page has none for the route. */
export function answer(method: string, pathname: string, body: unknown): Answer | undefined {
  const module = /^\/v1\/[a-z]+\/module\/(?:draft|live)\/([0-9a-f-]{36})$/.exec(pathname);
  if (method === "GET" && module !== null) {
    const entry = CATALOG.find(({ moduleId }) => moduleId === module[1]);
    return entry === undefined ? NOT_FOUND : { status: 200, json: moduleAnswer(entry) };
  }
  const asset = /^\/v1\/jig\/([0-9a-f-]{36})\/(?:draft|live)$/.exec(pathname);
  if (method === "GET" && asset !== null) {
    const entry = CATALOG.find(({ jigId }) => jigId === asset[1]);
    return entry === undefined ? NOT_FOUND : { status: 200, json: jigAnswer(entry) };
  }
  if (method === "GET" && /^\/v1\/jig\/[0-9a-f-]{36}\/playlists$/.test(pathname)) return { status: 200, json: { playlists: [] } satisfies GetJigPlaylistsResponse };
  const save = /^\/v1\/module\/draft\/([0-9a-f-]{36})$/.exec(pathname);
  if (method === "PATCH" && save !== null) {
    const entry = CATALOG.find(({ moduleId }) => moduleId === save[1]);
    if (entry === undefined) return NOT_FOUND;
    const { body: next, isComplete: complete } = (body ?? {}) as Partial<Pick<ModuleUpdateRequest, "body" | "isComplete">>;
    if (next !== undefined && next !== null) saved.set(entry.moduleId, next);
    if (complete !== undefined && complete !== null) savedComplete.set(entry.moduleId, complete);
    return { status: 204 };
  }
  switch (`${method} ${pathname}`) {
    case "GET /v1/user/me/profile":
      return { status: 200, json: PROFILE };
    case "GET /v1/metadata":
      return { status: 200, json: METADATA };
    case "GET /v1/category":
      return { status: 200, json: { categories: [] } satisfies CategoryResponse };
    case "GET /v1/image":
      return { status: 200, json: { images: [...PICTURES], pages: 1, total_image_count: PICTURES.length } satisfies ImageSearchResponse };
    case "POST /v1/say-it/listen":
      return { status: 200, json: { heard: HEARD } satisfies ListenResponse };
    case "POST /v1/say-it/suggest":
      return (body as SuggestSayingsRequest).description === "" ? { status: 400, json: {} } : { status: 200, json: { sayings: SAYINGS } satisfies SuggestSayingsResponse };
    case "GET /v1/tracing-alphabet":
      return { status: 200, json: { alphabets: [] } satisfies TracingAlphabetListResponse };
    case "GET /v1/user/me/recent/image":
      return { status: 200, json: { images: [] } satisfies UserRecentImageListResponse };
    case "PUT /v1/user/me/recent/image":
      return { status: 200, json: { ...(body as UserRecentImageUpsertRequest), last_used: SAMPLE_TIME } satisfies UserRecentImageResponse };
    default:
      return undefined;
  }
}
