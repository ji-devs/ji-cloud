// The server as an app meets it: signing in, the list of tools, and tools that call the API. The API is a fake.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import type { AgentJig, AgentModule, Body, LimitsResponse } from "../../../frontend/src/contract/index";
import { API_URL, MCP_URLS, SCREENSHOT_URL } from "./config";
import { GUIDE_TOPICS } from "./guide";

const [URL_HERE] = MCP_URLS.local;
const JIG = "0b0de1f0-0000-4000-8000-000000000010";
const PICTURE = "Global/f2e63cf2-ee11-11eb-9b68-4bf1f063ab1c.png";
const AGE = "0b0de1f0-0000-4000-8000-000000000020";
const LESSON_PLAN = "0b0de1f0-0000-4000-8000-000000000030";
const [HOLIDAYS, PURIM, STORIES, PURIM_STORY] = [1, 2, 3, 4].map((at) => `0b0de1f0-0000-4000-8000-00000000004${at}`) as [string, string, string, string];

interface Asked {
  readonly route: string;
  readonly token: string | null;
  readonly body: Record<string, unknown>;
}
let asked: Asked[] = [];
let modules: AgentModule[] = [];
let exchanges = 0;
let packageStatuses: string[] = [];
let sources: object[] = [];

const jig = (): AgentJig => ({
  id: JIG,
  displayName: "Noah",
  description: "",
  language: "en",
  theme: "Jigzi",
  ageRanges: [AGE],
  affiliations: [],
  categories: [],
  playerSettings: { direction: "ltr", scoring: false, dragAssist: false },
  backgroundMusic: null,
  audioEffects: { feedbackPositive: [], feedbackNegative: ["bang"] },
  privacyLevel: "public",
  additionalResources: [{ id: AGE, displayName: "Plan", resourceTypeId: LESSON_PLAN, link: "https://site/plan" }],
  publishedAt: null,
  isAssessReview: false,
  modules,
  editUrl: "https://site/edit",
  publishUrl: "https://site/publish",
  previewUrl: "https://site/preview",
});

const kindOf = (body: Body): AgentModule["kind"] => ("cover" in body ? "Cover" : "poster" in body ? "Poster" : "htmlPackage" in body ? "HtmlPackage" : "Memory");

/** Another id, that starts with other letters. */
const stableIdOf = (id: string): string => `ffffffff${id.slice(8)}`;

function saveModule(id: string, body: Body): AgentModule {
  return { id, stableId: stableIdOf(id), kind: kindOf(body), body, isComplete: true, version: `v${asked.length}`, previewUrl: "https://site/preview/1" };
}

function answerOf({ route, token, body }: Asked): Response {
  if (route === "POST /v1/oauth/exchange") {
    exchanges += 1;
    return token === "Bearer good" ? Response.json({ token: "agent", expires_in: 900 }) : new Response(null, { status: 401 });
  }
  if (route === "GET /v1/metadata") {
    const ages = [{ id: AGE, display_name: "Kindergarten", short_display_name: null, created_at: "", updated_at: null }];
    return Response.json({ image_styles: [], animation_styles: [], age_ranges: ages, affiliations: [], resource_types: [{ id: LESSON_PLAN, display_name: "Lesson plan", created_at: "", updated_at: null }], subjects: [], image_tags: [] });
  }
  if (route === "GET /v1/category") {
    const category = (id: string, name: string, children: object[] = []) => ({ id, name, children, user_scopes: [], created_at: "", updated_at: null });
    return Response.json({ categories: [category(HOLIDAYS, "Holidays", [category(PURIM, "Purim")]), category(STORIES, "Stories", [category(PURIM_STORY, "Purim")])] });
  }
  if (route === "GET /v1/limits") return limits === undefined ? new Response(null, { status: 404 }) : Response.json({ limits });
  if (route === "GET /v1/agent/image/own") return Response.json({ hasMore: true, pageUrl: "https://pages/user/pictures", images: [{ image: { id: PICTURE.slice(7, -4), lib: "User", kind: "png" }, name: "dog.png", thumbnailUrl: "" }] });
  if (route === "POST /v1/agent/image/upload") return Response.json({ uploadUrl: "https://api/upload?ticket=t" });
  if (route === "POST /v1/agent/audio/upload") return Response.json({ uploadUrl: "https://api/audio?ticket=t" });
  if (token !== "Bearer agent") return new Response(null, { status: 401 });
  if (route.endsWith("/source/file")) return Response.json({ path: "PROMPT.md", text: "x".repeat(70_000) });
  if (route.endsWith("/source/download")) return Response.json({ url: "https://files/source.zip" });
  if (route.startsWith("POST") && route.endsWith("/source")) return Response.json({ id: AGE, uploadUrl: "https://files/upload" });
  // The last answer stays
  if (/\/source(\/check)?$/.test(route)) return sources.length === 0 ? new Response(null, { status: 404 }) : Response.json(sources.length > 1 ? sources.shift() : sources[0]);
  const moduleId = /\/module\/(.+)$/.exec(route)?.[1];
  if (route.startsWith("POST") && route.endsWith("/module")) modules = [...modules, saveModule(crypto.randomUUID(), body["body"] as Body)];
  else if (moduleId !== undefined && body["version"] !== modules.find(({ id }) => id === moduleId)?.version) return Response.json({ message: "changed" }, { status: 409 });
  else if (moduleId !== undefined && route.startsWith("PATCH")) modules = modules.map((module) => (module.id === moduleId ? saveModule(moduleId, body["body"] as Body) : module));
  else if (route.includes("/html-package/")) return Response.json({ id: JIG, name: "Ark", status: packageStatuses.shift() ?? "approved", reasons: [] });
  return Response.json({ ...jig(), ...changesToJig });
}
/** What admins set; undefined for an API from before it had limits. */
let limits: LimitsResponse["limits"] | undefined;
/** For an API that answers something else. */
let changesToJig: object = {};

const realFetch = globalThis.fetch;

before(async () => {
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    if (request.url.startsWith(URL_HERE)) return realFetch(input, init);
    if (request.url.startsWith(SCREENSHOT_URL)) return new Response();
    if (!request.url.startsWith(API_URL)) {
      const png = Buffer.alloc(32);
      png.writeUInt32BE(0x89504e47, 0);
      png.writeUInt32BE(100, 16);
      png.writeUInt32BE(100, 20);
      return new Response(png);
    }
    const text = await request.text();
    const call: Asked = {
      route: `${request.method} ${new URL(request.url).pathname}`,
      token: request.headers.get("authorization"),
      body: text === "" ? {} : JSON.parse(text),
    };
    asked.push(call);
    return answerOf(call);
  };
  await import("./main");
});
beforeEach(() => {
  asked = [];
  modules = [];
  packageStatuses = [];
  sources = [];
  changesToJig = {};
  limits = undefined;
});
after(() => {
  // The server would keep the process alive
  setTimeout(() => process.exit(), 100).unref();
});

const post = (method: string, params: object, token = "good"): Promise<Response> =>
  fetch(`${URL_HERE}/mcp`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${token}`, "Mcp-Protocol-Version": "2025-06-18" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });

async function result(response: Response): Promise<Record<string, unknown>> {
  assert.equal(response.status, 200);
  const said = await response.text();
  const line = said.split("\n").find((part) => part.startsWith("data: {"));
  const message = JSON.parse(line === undefined ? said : line.slice(6)) as { result: Record<string, unknown> };
  assert.ok(message.result !== undefined, said);
  return message.result;
}

interface Answer {
  readonly isError: boolean;
  readonly text: string;
  readonly data: Record<string, unknown>;
}
async function call(name: string, args: object): Promise<Answer> {
  const { content, isError = false } = (await result(await post("tools/call", { name, arguments: args }))) as { content: { text: string }[]; isError?: boolean };
  const text = content[0]?.text ?? "";
  return { isError, text, data: text.startsWith("{") ? (JSON.parse(text) as Record<string, unknown>) : {} };
}

test("without a sign-in, an app is told where to sign in", async () => {
  for (const headers of [{}, { Authorization: "Bearer bad" }]) {
    const response = await fetch(`${URL_HERE}/mcp`, { method: "POST", headers });
    assert.equal(response.status, 401);
    const address = /resource_metadata="([^"]+)"/.exec(response.headers.get("www-authenticate") ?? "")?.[1];
    assert.ok(address !== undefined);
    assert.deepEqual(await (await fetch(address)).json(), {
      resource: `${URL_HERE}/mcp`,
      authorization_servers: [API_URL],
      bearer_methods_supported: ["header"],
      resource_name: "Jigzi",
      resource_documentation: "https://ji-devs.github.io/ji-cloud/book/claude/",
    });
  }
});

test("an app that starts gets the instructions and the tools, and its token is swapped once", async () => {
  const before = exchanges;
  const start = await result(await post("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } }));
  assert.match(String(start["instructions"]), /get_guide\("overview"\)/);
  const { tools } = (await result(await post("tools/list", {}))) as { tools: { name: string; annotations?: object }[] };
  assert.equal(tools.length, 24);
  assert.ok(tools.every(({ annotations }) => annotations !== undefined));
  assert.ok(exchanges - before <= 1);
});

test("the guide has every topic", async () => {
  for (const topic of GUIDE_TOPICS) {
    const { isError, text } = await call("get_guide", { topic });
    assert.equal(isError, false, text);
    assert.ok(text.length > 150, topic);
    assert.ok(!/undefined|\[object/.test(text), topic);
  }
});

test("the limits of now are in the answers, and none in what an app keeps", async () => {
  const { tools } = (await result(await post("tools/list", {}))) as { tools: object[] };
  // How much text fits in one request is no limit that admins set.
  assert.deepEqual(new Set(JSON.stringify(tools).match(/\d+ (?:[KMG]B|files)/g)), new Set(["256 KB"]));
  const answers = async (): Promise<string[]> => [
    (await call("start_image_upload", { name: "dog.png" })).text,
    (await call("start_audio_upload", {})).text,
    (await call("get_guide", { topic: "custom-activity" })).text,
  ];
  limits = { pictureMb: 11, soundMb: 12, packageFiles: 130, packageMb: 14, packageFileMb: 15, packageTextMb: 2 };
  const [picture = "", sound = "", guide = ""] = await answers();
  assert.match(picture, /GIF, at most 11 MB\)/);
  assert.match(sound, /MP3, at most 12 MB\)/);
  assert.match(guide, /At most 130 files and 14 MB, with at most 15 MB in one file and 2 MB of code and text\./);
  limits = undefined;
  for (const text of await answers()) assert.ok(!/undefined|\d MB/.test(text), text);
});

test("a JIG gets its details and a cover with its name", async () => {
  const { data } = await call("create_jig", { name: "Noah's Ark", language: "he", ages: ["kindergarten"], theme: "Happy Vibes" });
  const writes = asked.filter(({ route }) => !route.startsWith("GET") && !route.includes("oauth"));
  assert.deepEqual(writes.map(({ route }) => route), ["POST /v1/agent/jig", `PATCH /v1/agent/jig/${JIG}`, `POST /v1/agent/jig/${JIG}/module`]);
  assert.deepEqual(writes[0]?.body, { displayName: "Noah's Ark", description: "", language: "he", ageRanges: [AGE], defaultPlayerSettings: { direction: "rtl", scoring: false, dragAssist: false } });
  assert.deepEqual(writes[1]?.body, { theme: "HappyBrush" });
  assert.match(JSON.stringify(writes[2]?.body), /Noah's Ark/);
  assert.deepEqual([data["editUrl"], data["publishUrl"], data["ages"]], ["https://site/edit", "https://site/publish", ["Kindergarten"]]);
});

test("a JIG gets background music, and loses it again", async () => {
  await call("update_jig", { jigId: JIG, backgroundMusic: "happyWhistle" });
  await call("update_jig", { jigId: JIG, backgroundMusic: "none" });
  assert.deepEqual(asked.filter(({ route }) => route.startsWith("PATCH")).map(({ body }) => body), [{ backgroundMusic: "happyWhistle" }, { backgroundMusic: null }]);
  assert.equal((await call("update_jig", { jigId: JIG, backgroundMusic: "legacyJiTap" })).isError, true);
});

const patches = () => asked.filter(({ route }) => route.startsWith("PATCH")).map(({ body }) => body);

test("a JIG's settings are changed one by one, and the others stay", async () => {
  await call("update_jig", { jigId: JIG, scoring: true });
  await call("update_jig", { jigId: JIG, correctSounds: ["magic", "ting"] });
  await call("update_jig", { jigId: JIG, wrongSounds: [], privacy: "unlisted" });
  assert.deepEqual(patches(), [
    { playerSettings: { direction: "ltr", scoring: true, dragAssist: false } },
    { audioEffects: { feedbackPositive: ["magic", "ting"], feedbackNegative: ["bang"] } },
    { audioEffects: { feedbackPositive: [], feedbackNegative: [] }, privacyLevel: "unlisted" },
  ]);
  const { data } = await call("get_jig", { jigId: JIG });
  // None saved: the usual ones are heard
  assert.deepEqual([data["correctSounds"], data["wrongSounds"], data["privacy"], data["scoring"]], [["voiceYippee", "xylophone"], ["bang"], "public", false]);
});

test("keywords are found by name, and by what they are under when two are called the same", async () => {
  await call("update_jig", { jigId: JIG, keywords: ["holidays", "Stories > Purim"] });
  assert.deepEqual(patches(), [{ categories: [HOLIDAYS, PURIM_STORY] }]);
  assert.match((await call("update_jig", { jigId: JIG, keywords: ["Purim"] })).text, /"Holidays > Purim" or "Stories > Purim"/);
  assert.match((await call("update_jig", { jigId: JIG, keywords: ["Sports"] })).text, /no keyword/);
  changesToJig = { categories: [STORIES, PURIM] };
  assert.deepEqual((await call("get_jig", { jigId: JIG })).data["keywords"], ["Holidays > Purim", "Stories"]);
  assert.match((await call("get_guide", { topic: "keywords" })).text, /- Holidays\n {2}- Purim/);
});

test("resources for the teacher are read, sent back and added", async () => {
  const { data } = await call("get_jig", { jigId: JIG });
  const plan = { title: "Plan", type: "Lesson plan", link: "https://site/plan" };
  assert.deepEqual(data["resources"], [plan]);
  const picture = { title: "Poster", type: "lesson plan", image: PICTURE.replace("Global", "User") };
  await call("update_jig", { jigId: JIG, resources: [plan, picture] });
  assert.deepEqual(patches(), [
    { additionalResources: [{ displayName: "Plan", resourceTypeId: LESSON_PLAN, link: "https://site/plan" }, { displayName: "Poster", resourceTypeId: LESSON_PLAN, imageId: PICTURE.slice(7, -4) }] },
  ]);
  const wrong = [{ link: "javascript:alert(1)" }, { image: PICTURE }, {}, { link: "https://a", pdf: AGE }, { link: "https://a", type: "Nothing" }];
  for (const part of wrong) assert.equal((await call("update_jig", { jigId: JIG, resources: [{ title: "Plan", type: "Lesson plan", ...part }] })).isError, true, JSON.stringify(part));
  assert.equal(patches().length, 1);
});

test("an API from before these settings is not told about them", async () => {
  changesToJig = { audioEffects: undefined, privacyLevel: undefined, additionalResources: undefined };
  for (const part of [{ privacy: "unlisted" }, { correctSounds: ["ting"] }, { keywords: ["Holidays"] }, { resources: [] }]) assert.match((await call("update_jig", { jigId: JIG, ...part })).text, /few minutes/);
  assert.equal((await call("update_jig", { jigId: JIG, scoring: true })).isError, false);
  assert.equal(patches().length, 1);
  assert.equal("privacy" in (await call("get_jig", { jigId: JIG })).data, false);
});

test("the cover becomes a menu of the activities", async () => {
  const cover = await call("add_activity", { jigId: JIG, type: "cover", content: { elements: [{ text: "Play", x: 1, y: 1 }] } });
  const poster = await call("add_activity", { jigId: JIG, type: "poster", content: { elements: [{ text: "One", x: 1, y: 2 }] } });
  const ids = { jigId: JIG, activityId: cover.data["activityId"] };
  const changed = await call("update_activity", { ...ids, version: cover.data["version"], content: { elements: [{ from: 0, link: poster.data["activityId"] }] } });
  assert.equal(changed.isError, false, changed.text);
  assert.match(JSON.stringify(asked.at(-1)?.body), new RegExp(`"link":\\{"Module":"${stableIdOf(String(poster.data["activityId"]))}"`));
  const { data } = await call("get_activity", ids);
  assert.equal((data["content"] as { elements: { link: string }[] }).elements[0]?.link, poster.data["activityId"]);
});

test("nothing is made when a part is wrong", async () => {
  const wrong = [{ theme: "nothing" }, { ages: ["Grown-ups"] }, { cover: { elements: [{ x: 1 }] } }];
  for (const part of wrong) assert.equal((await call("create_jig", { name: "Noah", language: "en", ...part })).isError, true);
  assert.ok(asked.every(({ route }) => route !== "POST /v1/agent/jig"));
});

test("an activity is added, read, changed, and never over a change of the person", async () => {
  const ids = { jigId: JIG };
  await call("add_activity", { ...ids, type: "cover", content: {} });
  const added = await call("add_activity", { ...ids, type: "poster", content: { elements: [{ text: "One", x: 1, y: 2 }, { image: PICTURE, x: 3, y: 4 }] } });
  const { activityId, version } = added.data;
  assert.equal(added.data["position"], 1);

  const read = await call("get_activity", { ...ids, activityId });
  assert.deepEqual([read.data["version"], read.data["type"]], [version, "poster"]);
  assert.match(read.text, /"text": "One"/);

  const changed = await call("update_activity", { ...ids, activityId, version, content: { elements: [{ from: 0, text: "Two" }] } });
  assert.equal(changed.isError, false, changed.text);
  const late = await call("update_activity", { ...ids, activityId, version, content: { elements: [] } });
  assert.equal(late.isError, true);
  assert.match(late.text, /Read it again/);
});

test("the check of a Custom Activity is started, and waited for", async () => {
  packageStatuses = ["uploading", "checking", "approved"];
  const { data } = await call("check_custom_activity", { customActivityId: JIG });
  assert.equal(data["status"], "approved");
  assert.deepEqual(asked.map(({ route }) => route.split("/").at(-1)), [JIG, "check", JIG]);
});

const source = (changes: object = {}, answer: object = {}): object => ({
  source: { id: AGE, name: "Ark", fileCount: 1, totalBytes: 3, createdAt: "2026-12-27T00:00:00Z", isOlder: false, isDisabled: false, ...changes },
  files: [{ path: "PROMPT.md", size: 3 }],
  isOwn: true,
  upload: null,
  ...answer,
});
const noSource = { source: null, files: [], isOwn: false, upload: null };
const upload = (status: string, reasons: string[] = []) => ({ id: AGE, name: "Ark", status, reasons });

async function addCustomActivity(): Promise<{ jigId: string; activityId: unknown }> {
  await call("add_activity", { jigId: JIG, type: "cover", content: {} });
  const added = await call("add_activity", { jigId: JIG, type: "custom-activity", content: { customActivityId: AGE } });
  assert.match(String(added.data["next"]), /start_custom_activity_source_upload/);
  return { jigId: JIG, activityId: added.data["activityId"] };
}

test("an app is told whether a Custom Activity can be changed", async () => {
  const place = await addCustomActivity();
  const read = async () => (await call("get_activity", place)).data["source"] as { hasSource: boolean; note: string };
  sources = [noSource];
  assert.deepEqual([(await read()).hasSource, /can't change/.test((await read()).note)], [false, true]);
  assert.equal((await call("get_custom_activity_source", place)).data["hasSource"], false);
  sources = [source({ isDisabled: true })];
  assert.equal((await read()).hasSource, false);
  assert.equal((await call("get_custom_activity_source", place)).data["downloadUrl"], undefined);
  sources = [source({ isOlder: true }, { isOwn: false })];
  const { hasSource, note } = await read();
  assert.equal(hasSource, true);
  assert.match(note, /may not match.*Another person/);
  // The API doesn't answer about it: the activity can be read all the same
  sources = [];
  const { data, isError } = await call("get_activity", place);
  assert.deepEqual([isError, typeof data["source"], data["type"]], [false, "string", "custom-activity"]);
});

test("a source is listed, read in parts, and given as people's words", async () => {
  const place = await addCustomActivity();
  sources = [source()];
  const { data } = await call("get_custom_activity_source", place);
  assert.equal(data["downloadUrl"], "https://files/source.zip");
  assert.match(String(data["howToRead"]), /written by people/);
  const first = await call("get_custom_activity_source", { ...place, path: "PROMPT.md" });
  assert.match(String(first.data["howToRead"]), /written by people/);
  const rest = await call("get_custom_activity_source", { ...place, path: "PROMPT.md", from: first.data["nextFrom"] });
  assert.equal(String(first.data["text"]).length + String(rest.data["text"]).length, 70_000);
  assert.equal(rest.data["nextFrom"], undefined);
});

test("a source is uploaded and checked, and a refused one says why", async () => {
  const place = await addCustomActivity();
  assert.equal((await call("start_custom_activity_source_upload", { ...place, name: "Ark", zipSize: 9 })).data["sourceId"], AGE);
  asked = [];
  sources = [{ ...noSource, upload: upload("uploading") }, { ...noSource, upload: upload("checking") }, source()];
  const check = async (sourceId = AGE) => await call("check_custom_activity_source", { ...place, sourceId });
  assert.equal((await check()).data["status"], "approved");
  assert.deepEqual(asked.map(({ route }) => route.split("/").at(-1)), ["source", "check", "source"]);
  // Asking again changes nothing
  assert.equal((await check()).data["status"], "approved");
  sources = [source({ id: JIG }, { upload: upload("rejected", ["A password."]) })];
  const { data } = await check();
  assert.deepEqual([data["status"], data["reasons"]], ["rejected", ["A password."]]);
  // The person removed the upload: the source from before isn't it
  sources = [source({ id: JIG })];
  const gone = await check();
  assert.equal(gone.isError, true);
  assert.match(gone.text, /isn't there any more/);
});

test("only a new version of a Custom Activity is asked for its source", async () => {
  const { activityId } = await addCustomActivity();
  const update = async (content: object) => {
    const { version } = (await call("get_activity", { jigId: JIG, activityId })).data;
    return (await call("update_activity", { jigId: JIG, activityId, version, content })).data;
  };
  const renamed = await update({ customActivityId: AGE, name: "Ark 2" });
  assert.deepEqual([renamed["type"], renamed["next"]], ["custom-activity", undefined]);
  assert.match(String((await update({ customActivityId: JIG }))["next"]), /source/);
});

test("a tool that fails says why, and keeps our own errors to itself", async () => {
  const missing = await call("get_activity", { jigId: JIG, activityId: AGE });
  assert.match(missing.text, /no such activity/);
  modules = [null as unknown as AgentModule];
  const broken = await call("get_jig", { jigId: JIG });
  assert.deepEqual([broken.isError, broken.text], [true, "Something went wrong at Jigzi. Try again, or do it another way."]);
});

test("pictures: the person's own, a look at some, and an address to upload one to", async () => {
  const own = await call("list_my_images", { search: "dog", after: PICTURE });
  assert.deepEqual([own.data["hasMore"], own.data["pageUrl"]], [true, "https://pages/user/pictures"]);
  const [found] = own.data["images"] as { image: string; url: string }[];
  assert.equal(found?.image, PICTURE.replace("Global", "User"));
  assert.match(found.url, /\/media\/user\/f2e63cf2-.*\/resized\.png$/);

  const { content } = (await result(await post("tools/call", { name: "view_images", arguments: { images: [PICTURE] } }))) as { content: { type: string; mimeType?: string }[] };
  assert.deepEqual(content.map(({ type, mimeType }) => [type, mimeType]), [["text", undefined], ["image", "image/png"]]);
  assert.equal((await call("view_images", { images: ["https://site/a.png"] })).isError, true);

  const upload = await call("start_image_upload", { name: "dog.png" });
  assert.equal(upload.data["uploadUrl"], "https://api/upload?ticket=t");
  assert.deepEqual(asked.at(-1)?.body, { name: "dog.png", background: false });
});

test("recordings: an address to upload one to, and one in an activity is read with its own address", async () => {
  assert.equal((await call("start_audio_upload", {})).data["uploadUrl"], "https://api/audio?ticket=t");
  const recording = PICTURE.replace("Global", "User").replace("png", "mp3");
  const added = await call("add_activity", { jigId: JIG, type: "poster", content: { recording, next: "after-recording" } });
  const { data } = await call("get_activity", { jigId: JIG, activityId: added.data["activityId"] });
  assert.equal((data["content"] as { recording: string }).recording, recording);
  assert.match((data["recordingUrls"] as Record<string, string>)[recording] ?? "", /\/media\/user\/f2e63cf2-.*\/audio\.mp3$/);
});
