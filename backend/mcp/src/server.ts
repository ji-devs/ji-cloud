// The tools. Each says what it does in words for the AI app; the longer explanations are in guide.ts.
import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import type { AgentImage, AgentJig, AgentJigUpdateRequest, AgentModule, AgentSourceResponse, Body, HtmlPackageResponse, JigId, ModuleId, TextDirection } from "../../../frontend/src/contract/index";
import { AUDIO_BACKGROUNDS } from "../../../frontend/src/lib/audio/backgrounds";
import { JIG_LANGUAGES } from "../../../frontend/src/lib/languages";
import { themeIdStr } from "../../../frontend/src/lib/themes";
import { createApi, getMetadata, type Api } from "./api";
import { ACTIVITY_TYPE_NAMES, ACTIVITY_TYPES, activityTypeOf, typeOfKind } from "./content/index";
import { parseTheme } from "./content/kind";
import { logError, ToolError } from "./errors";
import { guide, GUIDE_TOPICS, INSTRUCTIONS } from "./guide";
import { imageRef, imageUrl, parseImageRef, thumbnail } from "./images";
import { recordingUrls } from "./recordings";
import { requestScreenshot, takeScreenshot } from "./screenshots";
import { describeSource, SOURCE_GONE, sourceNote, STR_ADD_SOURCE, textPart } from "./source";

const DEFAULT_THEME = "Jigzi";
const MAX_NAME = 200;
const MAX_DESCRIPTION = 2_000;
const RTL_LANGUAGES = ["he", "ar", "yi"];
const STR_BROKEN = "Something went wrong at Jigzi. Try again, or do it another way.";

const text = (value: unknown): CallToolResult => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 1) }] });

const describeImage = ({ image, name, thumbnailUrl }: AgentImage) => ({ image: imageRef(image), name, url: imageUrl(image), thumbnailUrl });

/** What the app can mend, it's told. Anything else is our fault, and goes to the log. */
async function answer(name: string, make: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await make();
  } catch (error) {
    const isKnown = error instanceof ToolError;
    if (!isKnown) logError(name, error);
    return { ...text(isKnown ? error.message : STR_BROKEN), isError: true };
  }
}

const READS = { readOnlyHint: true, openWorldHint: false } as const;
const ADDS = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const;
const CHANGES = { readOnlyHint: false, destructiveHint: true, openWorldHint: false } as const;

const jigId = z.uuid().describe("The JIG's id");
const activityId = z.uuid().describe("The activity's id");
const version = z.string().describe("The activity's version, from the last answer that had it");
const content = z.record(z.string(), z.unknown());

const TEXT_FILES = {
  name: z.string().min(1).max(100),
  files: z.array(z.object({ path: z.string().describe('Such as "index.html" or "js/game.js"'), text: z.string() })).min(1).max(100),
};

const JIG_FIELDS = {
  description: z.string().max(MAX_DESCRIPTION).optional().describe("What the JIG is about and teaches, for teachers who look for one"),
  language: z.enum(JIG_LANGUAGES.map(({ code }) => code)).optional(),
  theme: z.string().optional().describe('Such as "jigzi". get_guide("themes") lists them'),
  ages: z.array(z.string()).optional().describe('By name: see get_guide("ages")'),
  affiliations: z.array(z.string()).optional().describe('By name: see get_guide("ages")'),
};

function idsOf<Id>(names: readonly string[], items: readonly { readonly id: Id; readonly display_name: string }[], what: string): Id[] {
  return names.map((name) => {
    const found = items.find(({ display_name }) => display_name.toLowerCase() === name.toLowerCase());
    if (found === undefined) throw new ToolError(`There is no ${what} "${name}". There are: ${items.map(({ display_name }) => display_name).join(", ")}.`);
    return found.id;
  });
}

async function metadataIds(ages: readonly string[] | undefined, affiliations: readonly string[] | undefined) {
  if (ages === undefined && affiliations === undefined) return {};
  const metadata = await getMetadata();
  return {
    ...(ages === undefined ? {} : { ageRanges: idsOf(ages, metadata.age_ranges, "age") }),
    ...(affiliations === undefined ? {} : { affiliations: idsOf(affiliations, metadata.affiliations, "affiliation") }),
  };
}

const links = ({ editUrl, publishUrl, previewUrl }: AgentJig) => ({ editUrl, publishUrl, previewUrl });

const summary = ({ id, kind, body, version, isComplete, previewUrl }: AgentModule, position: number) => ({
  activityId: id,
  position,
  type: typeOfKind(kind) ?? kind,
  ...(body === null ? { empty: true } : {}),
  isComplete,
  version,
  previewUrl,
});

const find = (jig: AgentJig, id: string): { readonly module: AgentModule; readonly position: number } => {
  const position = jig.modules.findIndex((module) => module.id === id);
  const module = jig.modules[position];
  if (module === undefined) throw new ToolError("There is no such activity in this JIG. get_jig lists them.");
  return { module, position };
};

async function describeJig(jig: AgentJig) {
  const { age_ranges, affiliations } = await getMetadata();
  const named = <Id>(ids: readonly Id[], items: readonly { readonly id: Id; readonly display_name: string }[]) => items.filter(({ id }) => ids.includes(id)).map(({ display_name }) => display_name);
  return {
    jigId: jig.id,
    name: jig.displayName,
    description: jig.description,
    language: jig.language,
    theme: themeIdStr(jig.theme),
    ages: named(jig.ageRanges, age_ranges),
    affiliations: named(jig.affiliations, affiliations),
    direction: jig.playerSettings.direction,
    backgroundMusic: jig.backgroundMusic ?? "none",
    publishedAt: jig.publishedAt,
    ...(jig.isAssessReview ? { isAssessReview: true } : {}),
    activities: jig.modules.map(summary),
    ...links(jig),
  };
}

const STR_INCOMPLETE = "A student can't play this activity yet, and the JIG can't be published until it's complete. Something in its content is missing.";

const packageIn = (body: Body): string | undefined => ("htmlPackage" in body ? body.htmlPackage.content?.package?.id : undefined);

/** The answer after a change to one activity. `hasNewPackage`: it plays another Custom Activity now. */
async function changed(jig: AgentJig, id: ModuleId, hasNewPackage = false): Promise<CallToolResult> {
  const { module, position } = find(jig, id);
  await requestScreenshot({ jigId: jig.id, id: module.id, kind: module.kind });
  return text({
    ...summary(module, position),
    ...(module.isComplete ? {} : { warning: STR_INCOMPLETE }),
    ...(hasNewPackage ? { next: STR_ADD_SOURCE } : {}),
    activitiesInJig: jig.modules.length,
    editUrl: jig.editUrl,
    publishUrl: jig.publishUrl,
  });
}

const describePackage = ({ id, name, status, reasons }: HtmlPackageResponse) => ({
  customActivityId: id,
  name,
  status,
  ...(reasons.length === 0 ? {} : { reasons }),
});

/** How long check_custom_activity waits for an answer. A check takes one to four minutes. */
const CHECK_WAIT_MS = 45_000;
const CHECK_EVERY_MS = 5_000;
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const NEXT_STEP: Readonly<Record<HtmlPackageResponse["status"], string>> = {
  uploading: "The zip hasn't arrived. Send it to the uploadUrl, then call this again.",
  checking: "Still being checked. Call this again.",
  approved: "Ready. Use its id in add_activity or update_activity.",
  rejected: "Not accepted, for the reasons above. Fix them and upload again.",
  failed: "The check broke down, which says nothing about the activity. Call this again to have it checked again.",
  disabled: "Switched off by Jigzi.",
};

const NEXT_STEP_OF_SOURCE: Readonly<Record<HtmlPackageResponse["status"], string>> = {
  ...NEXT_STEP,
  approved: "Done: this is the activity's source now.",
  rejected: "Not accepted, for the reasons above. The activity still plays, and keeps the source it had. Fix them and upload the source again.",
  failed: "The check broke down, which says nothing about the source. Call this again to have it checked again.",
};

/** Waits a while for a check to end. */
async function waitForCheck<Value>(first: Value, isChecking: (value: Value) => boolean, read: () => Promise<Value>): Promise<Value> {
  let value = first;
  const until = Date.now() + CHECK_WAIT_MS;
  while (isChecking(value) && Date.now() < until) {
    await wait(CHECK_EVERY_MS);
    value = await read();
  }
  return value;
}

const needsCheck = ({ status }: HtmlPackageResponse): boolean => status === "uploading" || status === "failed";

/** What get_activity says about the source of a Custom Activity. The activity can be read without it. */
async function readSourceNote(api: Api, jig_id: JigId, module_id: ModuleId): Promise<object | string> {
  try {
    return sourceNote(await api.call("agent.GetSource", { jig_id, module_id }));
  } catch (error) {
    if (error instanceof ToolError) return "Whether it has a source can't be read right now. Ask get_custom_activity_source before you change it.";
    throw error;
  }
}

export function createMcpServer(agentToken: string): McpServer {
  const api = createApi(agentToken);
  const server = new McpServer({ name: "jigzi", title: "Jigzi", version: "1.0.0" }, { instructions: INSTRUCTIONS });
  const readJig = (jig_id: JigId) => api.call("agent.GetJig", { jig_id });

  server.registerTool(
    "get_guide",
    {
      title: "Read the guide",
      description: 'How to make JIGs. Start with "overview". Before you add or change an activity, read the topic of its type; "design" explains texts and pictures on the stage.',
      inputSchema: z.object({ topic: z.enum(GUIDE_TOPICS) }),
      annotations: READS,
    },
    ({ topic }) => answer("get_guide", async () => text(await guide(topic))),
  );

  // ---------- JIGs ----------

  server.registerTool(
    "list_jigs",
    {
      title: "Find JIGs",
      description: "Lists the person's own JIGs, the last edited first, 20 on a page.",
      inputSchema: z.object({ search: z.string().max(200).optional().describe("Words of the name"), page: z.int().min(0).optional().describe("The first is 0") }),
      annotations: READS,
    },
    ({ search, page }) =>
      answer("list_jigs", async () => {
        const { jigs, total } = await api.call("agent.ListJigs", {}, { ...(search === undefined ? {} : { q: search }), ...(page === undefined ? {} : { page }) });
        return text({ total, jigs: jigs.map(({ id, displayName, moduleCount, isPublished, lastEdited }) => ({ jigId: id, name: displayName, activities: moduleCount, isPublished, lastEdited })) });
      }),
  );

  server.registerTool(
    "get_jig",
    {
      title: "Read a JIG",
      description: "Gives a JIG's details, links and list of activities. get_activity reads the content of one.",
      inputSchema: z.object({ jigId }),
      annotations: READS,
    },
    ({ jigId }) => answer("get_jig", async () => text(await describeJig(await readJig(jigId)))),
  );

  server.registerTool(
    "create_jig",
    {
      title: "Make a JIG",
      description: "Makes a new JIG with a cover, as a draft in the person's account. Without `cover`, the cover shows the name.",
      inputSchema: z.object({
        name: z.string().min(1).max(MAX_NAME),
        ...JIG_FIELDS,
        language: JIG_FIELDS.language.unwrap(),
        cover: content.optional().describe('The content of the cover: see get_guide("cover")'),
      }),
      annotations: ADDS,
    },
    ({ name, description = "", language, theme, ages, affiliations, cover }) =>
      answer("create_jig", async () => {
        const themeId = theme === undefined ? DEFAULT_THEME : parseTheme(theme);
        // Everything that can be wrong is looked at before there is a JIG
        const body = await ACTIVITY_TYPES.cover.create(cover ?? { elements: [{ text: name, style: "title", x: 960, y: 480, align: "center", maxWidth: 1500 }] }, themeId);
        const ids = await metadataIds(ages, affiliations);
        const direction: TextDirection = RTL_LANGUAGES.includes(language) ? "rtl" : "ltr";
        const made = await api.call("agent.CreateJig", {}, { displayName: name, description, language, ...ids, defaultPlayerSettings: { direction, scoring: false, dragAssist: false } });
        try {
          await api.call("agent.UpdateJig", { jig_id: made.id }, { theme: themeId });
          const jig = await api.call("agent.CreateModule", { jig_id: made.id }, { body });
          const [first] = jig.modules;
          if (first !== undefined) await requestScreenshot({ jigId: jig.id, id: first.id, kind: first.kind });
          return text(await describeJig(jig));
        } catch (error) {
          if (!(error instanceof ToolError)) throw error;
          throw new ToolError(`The JIG was made (jigId ${made.id}), but not its cover: ${error.message} Add the cover with add_activity instead of making another JIG.`);
        }
      }),
  );

  server.registerTool(
    "update_jig",
    {
      title: "Change a JIG's details",
      description: "Changes the details that you name. The theme counts for new activities; those that are there keep theirs.",
      inputSchema: z.object({
        jigId,
        name: z.string().min(1).max(MAX_NAME).optional(),
        ...JIG_FIELDS,
        direction: z.enum(["ltr", "rtl"]).optional().describe("Which way the lesson's buttons go"),
        backgroundMusic: z.enum([...AUDIO_BACKGROUNDS, "none"]).optional().describe("Music that plays from the cover on, behind all activities. It stops for videos, and for a Custom Activity that says it plays its own. An old JIG can have music that can't be chosen again: leave this out to keep it"),
      }),
      annotations: CHANGES,
    },
    ({ jigId, name, description, language, theme, ages, affiliations, direction, backgroundMusic }) =>
      answer("update_jig", async () => {
        const changes: AgentJigUpdateRequest = await metadataIds(ages, affiliations);
        if (name !== undefined) changes.displayName = name;
        if (description !== undefined) changes.description = description;
        if (language !== undefined) changes.language = language;
        if (theme !== undefined) changes.theme = parseTheme(theme);
        if (direction !== undefined) changes.playerSettings = { ...(await readJig(jigId)).playerSettings, direction };
        if (backgroundMusic !== undefined) changes.backgroundMusic = backgroundMusic === "none" ? null : backgroundMusic;
        return text(await describeJig(await api.call("agent.UpdateJig", { jig_id: jigId }, changes)));
      }),
  );

  // ---------- activities ----------

  server.registerTool(
    "get_activity",
    {
      title: "Read an activity",
      description: "Gives an activity's content, as update_activity takes it, and its version. `recordingUrls` has the address of each recording in it, to download. For a Custom Activity, `source` says whether you can change it or make another version of it.",
      inputSchema: z.object({ jigId, activityId }),
      annotations: READS,
    },
    ({ jigId, activityId }) =>
      answer("get_activity", async () => {
        const { module, position } = find(await readJig(jigId), activityId);
        const isCustom = module.kind === "HtmlPackage";
        const content = module.body === null ? undefined : await activityTypeOf(module.body).read(module.body);
        const urls = recordingUrls(content ?? {});
        return text({
          ...summary(module, position),
          ...(content === undefined ? {} : { content }),
          ...(Object.keys(urls).length === 0 ? {} : { recordingUrls: urls }),
          ...(isCustom ? { source: await readSourceNote(api, jigId, activityId) } : {}),
        });
      }),
  );

  server.registerTool(
    "add_activity",
    {
      title: "Add an activity",
      description: "Adds an activity to a JIG. What `content` is depends on the type: read get_guide with the name of the type first.",
      inputSchema: z.object({
        jigId,
        type: z.enum(ACTIVITY_TYPE_NAMES),
        content,
        position: z.int().min(0).max(1000).optional().describe("The cover is 0, and the first activity after it 1. The end, if you leave it out"),
      }),
      annotations: ADDS,
    },
    ({ jigId, type, content, position }) =>
      answer("add_activity", async () => {
        const before = await readJig(jigId);
        const body = await ACTIVITY_TYPES[type].create(content, before.theme);
        const after = await api.call("agent.CreateModule", { jig_id: jigId }, { body, ...(position === undefined ? {} : { index: position }) });
        const known = new Set(before.modules.map(({ id }) => id));
        const added = after.modules.find((module) => !known.has(module.id));
        if (added === undefined) throw new Error("the new activity isn't in the JIG");
        return changed(after, added.id, type === "custom-activity");
      }),
  );

  server.registerTool(
    "update_activity",
    {
      title: "Change an activity",
      description: "Changes the parts of an activity's content that you name, and leaves the rest. Read it with get_activity first. A list is replaced as a whole: keep the `from` of the items that stay. Give a Custom Activity a new `customActivityId` only for a version made from its source: get_activity says whether it has one.",
      inputSchema: z.object({ jigId, activityId, version, content }),
      annotations: CHANGES,
    },
    ({ jigId, activityId, version, content }) =>
      answer("update_activity", async () => {
        const jig = await readJig(jigId);
        const { module } = find(jig, activityId);
        if (module.version !== version) throw new ToolError("This activity was changed since you read it. Read it again with get_activity, and make your change to what is there now.");
        if (module.body === null) throw new ToolError("This activity is still empty. Remove it, and add a new one.");
        const body = await activityTypeOf(module.body).update(module.body, content);
        return changed(await api.call("agent.UpdateModule", { jig_id: jigId, module_id: activityId }, { version, body }), activityId, packageIn(body) !== packageIn(module.body));
      }),
  );

  server.registerTool(
    "move_activity",
    {
      title: "Move an activity",
      description: "Moves an activity to another position in the JIG. The cover (0) stays first.",
      inputSchema: z.object({ jigId, activityId, position: z.int().min(1).max(1000) }),
      annotations: { ...CHANGES, destructiveHint: false, idempotentHint: true },
    },
    ({ jigId, activityId, position }) =>
      answer("move_activity", async () => {
        const { module } = find(await readJig(jigId), activityId);
        const jig = await api.call("agent.UpdateModule", { jig_id: jigId, module_id: activityId }, { version: module.version, index: position });
        return text({ activities: jig.modules.map(summary) });
      }),
  );

  server.registerTool(
    "remove_activity",
    {
      title: "Remove an activity",
      description: "Takes an activity out of the JIG for good. Only for one that you added, or that the person asked you to remove.",
      inputSchema: z.object({ jigId, activityId, version }),
      annotations: CHANGES,
    },
    ({ jigId, activityId, version }) =>
      answer("remove_activity", async () => {
        const jig = await api.call("agent.DeleteModule", { jig_id: jigId, module_id: activityId }, { version });
        return text({ activities: jig.modules.map(summary) });
      }),
  );

  server.registerTool(
    "view_activity",
    {
      title: "Look at an activity",
      description: "Gives a picture of the activity as a student first sees it. Takes up to a minute.",
      inputSchema: z.object({ jigId, activityId }),
      annotations: READS,
    },
    ({ jigId, activityId }) =>
      answer("view_activity", async () => {
        const { module } = find(await readJig(jigId), activityId);
        const data = await takeScreenshot({ jigId, id: module.id, kind: module.kind });
        return { content: [{ type: "image", data, mimeType: "image/jpeg" }] };
      }),
  );

  // ---------- pictures ----------

  server.registerTool(
    "search_images",
    {
      title: "Search pictures",
      description: "Searches Jigzi's picture library, in English or Hebrew. One or two words work best. Use the `image` of a result in an activity. `url` is the whole picture, and view_images shows you what is in it.",
      inputSchema: z.object({ search: z.string().min(1).max(200), page: z.int().min(0).optional().describe("The first is 0") }),
      annotations: READS,
    },
    ({ search, page }) =>
      answer("search_images", async () => {
        const { images, pages } = await api.call("agent.SearchImages", {}, { q: search, ...(page === undefined ? {} : { page }) });
        return text({ pages, images: images.map(describeImage) });
      }),
  );

  server.registerTool(
    "list_my_images",
    {
      title: "List the person's own pictures",
      description: "Lists the pictures that the person or an AI app uploaded, or had an AI make, with the newest first. The name is that of the file, or what the AI was asked to draw: look at a picture with view_images. `pageUrl` is the page where the person can add more: give it to them when they have a picture that you can't upload.",
      inputSchema: z.object({
        search: z.string().max(200).optional().describe("A part of the name"),
        after: z.string().optional().describe("The last `image` of the answer before, for those that come after it"),
      }),
      annotations: READS,
    },
    ({ search, after }) =>
      answer("list_my_images", async () => {
        const { images, hasMore, pageUrl } = await api.call("agent.ListOwnImages", {}, { ...(search === undefined ? {} : { q: search }), ...(after === undefined ? {} : { after: parseImageRef(after).id }) });
        return text({ hasMore, pageUrl, images: images.map(describeImage) });
      }),
  );

  server.registerTool(
    "view_images",
    {
      title: "Look at pictures",
      description: "Shows you up to 8 pictures of the library or of the person's own, small.",
      inputSchema: z.object({ images: z.array(z.string()).min(1).max(8).describe("Each the `image` of a result, such as Global/….png") }),
      annotations: READS,
    },
    ({ images }) =>
      answer("view_images", async () => {
        const seen = await Promise.all(images.map(async (ref) => ({ ref, shown: await thumbnail(parseImageRef(ref)) })));
        return {
          content: seen.flatMap(({ ref, shown }) => [
            { type: "text" as const, text: shown === undefined ? `${ref} can't be shown.` : ref },
            ...(shown === undefined ? [] : [{ type: "image" as const, ...shown }]),
          ]),
        };
      }),
  );

  server.registerTool(
    "start_image_upload",
    {
      title: "Upload a picture",
      description:
        "Gives an address to send a picture to, which keeps it in the person's own pictures, for any activity. For a file that you have and can send with a request. If you can't, list_my_images has the `pageUrl` of the page where the person can add it, and you find it there afterwards.",
      inputSchema: z.object({
        name: z.string().max(200).describe("What is in the picture, or the name of the file, to find it by"),
        background: z.boolean().default(false).describe("Whether it is to fill the whole stage. It is kept larger, and stretched to 16:9 if it has another shape"),
      }),
      annotations: ADDS,
    },
    (request) =>
      answer("start_image_upload", async () => {
        const { uploadUrl } = await api.call("agent.StartImageUpload", {}, request);
        return text({
          uploadUrl,
          next: `Send the picture (PNG, JPG or GIF, at most 30 MB) with one PUT request within an hour, such as: curl --fail-with-body -X PUT --data-binary @picture.png "<uploadUrl>". The answer has "image", with its id, lib and kind: in activities it is called "<lib>/<id>.<kind>", such as User/….png.`,
        });
      }),
  );

  server.registerTool(
    "generate_image",
    {
      title: "Have a picture made",
      description: "Has an AI draw a picture, and keeps it in the person's own pictures. Takes up to a minute, and there is a limit for a day: search the library first.",
      inputSchema: z.object({
        prompt: z.string().min(3).max(1_000).describe("What is in the picture. No text in it: letters come out wrong"),
        style: z.enum(["cartoon", "illustration", "photo", "coloringPage", "clipArt", "pattern", "watercolor"]).default("cartoon"),
        shape: z.enum(["square", "wide", "tall", "background"]).default("square").describe('"background" fills the whole stage'),
        transparent: z.boolean().default(false).describe("Without a background, to put on another picture"),
      }),
      annotations: ADDS,
    },
    (request) =>
      answer("generate_image", async () => {
        return text(describeImage(await api.call("agent.GenerateImage", {}, request)));
      }),
  );

  // ---------- recordings ----------

  server.registerTool(
    "start_audio_upload",
    {
      title: "Upload a recording",
      description:
        'Gives an address to send sound files to: a voice, music or a sound effect. For an MP3 file that you have or made, and can send with a request. Then use its name as a `recording` in an activity: get_guide("sound") says where activities can have one.',
      inputSchema: z.object({}),
      annotations: ADDS,
    },
    () =>
      answer("start_audio_upload", async () => {
        const { uploadUrl } = await api.call("agent.StartAudioUpload", {});
        return text({
          uploadUrl,
          next: `Send each MP3 file (at most 30 MB) with one PUT request within an hour, such as: curl --fail-with-body -X PUT --data-binary @voice.mp3 "<uploadUrl>". The answer has "recording", such as User/….mp3, to use in activities, and "url", where it can be heard.`,
        });
      }),
  );

  // ---------- Custom Activities ----------

  server.registerTool(
    "start_custom_activity_upload",
    {
      title: "Upload a Custom Activity",
      description: 'Gives an address to send the zip of a Custom Activity to, with one PUT request within an hour. Read get_guide("custom-activity") first, and upload only once it works on your own computer.',
      inputSchema: z.object({ name: z.string().min(1).max(100), zipSize: z.int().min(1).describe("The exact size of the zip in bytes. At most 50 MB") }),
      annotations: ADDS,
    },
    ({ name, zipSize }) =>
      answer("start_custom_activity_upload", async () => {
        const { id, uploadUrl } = await api.call("agent.CreateHtmlPackage", {}, { name, zipSize });
        return text({
          customActivityId: id,
          uploadUrl,
          next: 'Send the zip with a PUT request that has the header "Content-Type: application/zip", then call check_custom_activity.',
        });
      }),
  );

  server.registerTool(
    "submit_custom_activity_files",
    {
      title: "Send a Custom Activity as text",
      description: "For when you can't send a file: takes the files of a Custom Activity as text, at most 256 KB together. Pictures can come from Jigzi's library; other pictures and sounds have to be drawn or made by the code.",
      inputSchema: z.object(TEXT_FILES),
      annotations: ADDS,
    },
    (request) =>
      answer("submit_custom_activity_files", async () => {
        const { id } = await api.call("agent.CreateHtmlPackageFromText", {}, request);
        return text({ customActivityId: id, next: "Call check_custom_activity." });
      }),
  );

  server.registerTool(
    "check_custom_activity",
    {
      title: "Have a Custom Activity checked",
      description: "Starts the check of an uploaded Custom Activity, if it isn't running yet, and says how it went. The check takes one to four minutes: call this again while the status is \"checking\".",
      inputSchema: z.object({ customActivityId: z.uuid() }),
      annotations: { ...ADDS, idempotentHint: true },
    },
    ({ customActivityId }) =>
      answer("check_custom_activity", async () => {
        const path = { html_package_id: customActivityId };
        let made = await api.call("agent.GetHtmlPackage", path);
        if (needsCheck(made)) made = await api.call("agent.CheckHtmlPackage", path);
        made = await waitForCheck(made, ({ status }) => status === "checking", () => api.call("agent.GetHtmlPackage", path));
        return text({ ...describePackage(made), next: NEXT_STEP[made.status] });
      }),
  );

  // ---------- the source of a Custom Activity ----------

  server.registerTool(
    "get_custom_activity_source",
    {
      title: "Read the source of a Custom Activity",
      description:
        "What a Custom Activity was made from: code, prompts, guidelines. You need it to change that activity or to make another version of it; if there is none, you can't do either. Without `path`: the list of files, and an address to download them all as a zip. With `path`: what that text file says.",
      inputSchema: z.object({
        jigId,
        activityId,
        path: z.string().max(200).optional().describe("A file from the list"),
        from: z.int().min(0).optional().describe("Where to go on in a long file: `nextFrom` of the answer before"),
      }),
      annotations: READS,
    },
    ({ jigId, activityId, path, from = 0 }) =>
      answer("get_custom_activity_source", async () => {
        const place = { jig_id: jigId, module_id: activityId };
        if (path !== undefined) return text(textPart(await api.call("agent.ReadSourceFile", place, { path }), from));
        const found = await api.call("agent.GetSource", place);
        const canDownload = found.source !== null && !found.source.isDisabled;
        return text(describeSource(found, canDownload ? (await api.call("agent.DownloadSource", place)).url : undefined));
      }),
  );

  server.registerTool(
    "start_custom_activity_source_upload",
    {
      title: "Upload the source of a Custom Activity",
      description:
        "Gives an address to send the zip of the source to: all that you made the activity from, for whoever changes it later. Do this after the activity is in the JIG, and again after each new version of it. Students never get it. It replaces the source from before once it passes its check.",
      inputSchema: z.object({ jigId, activityId, name: z.string().min(1).max(100), zipSize: z.int().min(1).describe("The exact size of the zip in bytes. At most 50 MB") }),
      annotations: CHANGES,
    },
    ({ jigId, activityId, name, zipSize }) =>
      answer("start_custom_activity_source_upload", async () => {
        const { id, uploadUrl } = await api.call("agent.CreateSource", { jig_id: jigId, module_id: activityId }, { name, zipSize });
        return text({ sourceId: id, uploadUrl, next: 'Send the zip with a PUT request that has the header "Content-Type: application/zip", then call check_custom_activity_source.' });
      }),
  );

  server.registerTool(
    "submit_custom_activity_source_files",
    {
      title: "Send the source of a Custom Activity as text",
      description: "For when you can't send a file: takes the files of the source as text, at most 256 KB together. Otherwise like start_custom_activity_source_upload.",
      inputSchema: z.object({ jigId, activityId, ...TEXT_FILES }),
      annotations: CHANGES,
    },
    ({ jigId, activityId, name, files }) =>
      answer("submit_custom_activity_source_files", async () => {
        const { upload } = await api.call("agent.CreateSourceFromText", { jig_id: jigId, module_id: activityId }, { name, files });
        return text({ sourceId: upload?.id, next: "Call check_custom_activity_source." });
      }),
  );

  server.registerTool(
    "check_custom_activity_source",
    {
      title: "Have the source of a Custom Activity checked",
      description: 'Starts the check of an uploaded source, if it isn\'t running yet, and says how it went. Call this again while the status is "checking".',
      inputSchema: z.object({ jigId, activityId, sourceId: z.uuid().describe("From the answer to the upload") }),
      annotations: { ...CHANGES, idempotentHint: true },
    },
    ({ jigId, activityId, sourceId }) =>
      answer("check_custom_activity_source", async () => {
        const place = { jig_id: jigId, module_id: activityId };
        const uploadIn = ({ upload }: AgentSourceResponse) => (upload?.id === sourceId ? upload : undefined);
        let found = await api.call("agent.GetSource", place);
        const uploaded = uploadIn(found);
        if (uploaded !== undefined && needsCheck(uploaded)) found = await api.call("agent.CheckSource", place);
        found = await waitForCheck(found, (now) => uploadIn(now)?.status === "checking", () => api.call("agent.GetSource", place));
        const upload = uploadIn(found);
        if (upload !== undefined) {
          const { name, status, reasons } = upload;
          return text({ name, status, ...(reasons.length === 0 ? {} : { reasons }), next: NEXT_STEP_OF_SOURCE[status] });
        }
        // One that passed is no upload any more
        if (found.source?.id !== sourceId) throw new ToolError(SOURCE_GONE);
        const status = found.source.isDisabled ? "disabled" : "approved";
        return text({ name: found.source.name, status, next: NEXT_STEP_OF_SOURCE[status] });
      }),
  );

  return server;
}
