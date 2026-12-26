// Videos, and pages of other sites, shown on the stage.
import * as z from "zod/v4";
import type { DesignBaseContent, Embed, EmbedHost, EmbedMode, GroupsDesignSticker, VideoMode, YoutubeEmbed } from "../../../../frontend/src/contract/index";
import { embedBodyExt } from "../../../../frontend/src/lib/module-body/embed";
import { identityTransform } from "../../../../frontend/src/lib/module-body/body";
import { newYoutubeEmbed } from "../../../../frontend/src/lib/module-body/design";
import { videoBodyExt } from "../../../../frontend/src/lib/module-body/video";
import { YOUTUBE_EMBED_WIDTH } from "../../../../frontend/src/module/systems/stickers/embed/config";
import { EDPUZZLE_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/edpuzzle";
import { GOOGLE_DOC_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/google-doc";
import { GOOGLE_FORM_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/google-form";
import { GOOGLE_SHEET_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/google-sheet";
import { GOOGLE_SLIDE_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/google-slide";
import { PUZZEL_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/puzzel";
import { QUIZLET_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/quizlet";
import { SUTORI_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/sutori";
import { THINGLINK_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/thinglink";
import type { UrlParser } from "../../../../frontend/src/module/systems/stickers/embed/types/url";
import { VIMEO_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/vimeo";
import { YOUTUBE_URL } from "../../../../frontend/src/module/systems/stickers/embed/types/youtube";
import { ToolError } from "../errors";
import { DESIGN_FIELDS, readDesign, writeDesign, type DesignInput } from "./design";
import { defineKind, modeNames, seconds } from "./kind";
import { PLACE_FIELDS, readPlace, STAGE, withScale, writePlace } from "./stage";

/** Leaves room for a title above */
const DEFAULT_WIDTH = 1300;

const EMBED_FIELDS = { ...DESIGN_FIELDS, url: z.string().max(5_000).optional(), ...PLACE_FIELDS, width: z.number().min(300).max(STAGE.width).optional() };
const VIDEO_FIELDS = {
  start: seconds.nullable().optional(),
  end: seconds.nullable().optional(),
  captions: z.boolean().optional(),
  muted: z.boolean().optional(),
  autoplay: z.boolean().optional(),
  whenDone: z.enum(["stop", "loop", "next"]).optional(),
};
type EmbedInput = DesignInput & Pick<z.infer<z.ZodObject<typeof EMBED_FIELDS>>, "url" | "x" | "y" | "rotate" | "width">;
type VideoInput = z.infer<z.ZodObject<typeof VIDEO_FIELDS>>;

const VIDEO_HOSTS: readonly (readonly [UrlParser, (url: string) => EmbedHost])[] = [
  [YOUTUBE_URL, (url) => ({ Youtube: newYoutubeEmbed(url) })],
  [VIMEO_URL, (url) => ({ Vimeo: newYoutubeEmbed(url) })],
];
const PAGE_HOSTS: typeof VIDEO_HOSTS = [
  [GOOGLE_DOC_URL, (url) => ({ GoogleDoc: { url } })],
  [GOOGLE_FORM_URL, (url) => ({ GoogleForm: { url } })],
  [GOOGLE_SHEET_URL, (url) => ({ GoogleSheet: { url } })],
  [GOOGLE_SLIDE_URL, (url) => ({ GoogleSlide: { url } })],
  [QUIZLET_URL, (url) => ({ Quizlet: { url } })],
  [EDPUZZLE_URL, (url) => ({ Edpuzzle: { url } })],
  [PUZZEL_URL, (url) => ({ Puzzel: { url } })],
  [THINGLINK_URL, (url) => ({ Thinglink: { url } })],
  [SUTORI_URL, (url) => ({ Sutori: { url } })],
];

/** A bare id could be several sites', so only links count. */
function hostOf(url: string, hosts: typeof VIDEO_HOSTS, refusal: string): EmbedHost {
  const text = url.trim();
  const found = /^(https?:|<iframe )/.test(text) ? hosts.find(([parser]) => parser.tryParse(text).ok) : undefined;
  if (found === undefined) throw new ToolError(refusal);
  return found[1](text);
}

const embedIn = (stickers: readonly GroupsDesignSticker[]): Embed | undefined => stickers.flatMap((sticker) => ("Embed" in sticker ? [sticker.Embed] : []))[0];
const isEmbed = (sticker: GroupsDesignSticker): boolean => "Embed" in sticker;

/** The part that is the same for a video and a page. A new embed is under the texts and pictures. */
async function writeEmbed(base: DesignBaseContent, input: EmbedInput, isNew: boolean, hosts: typeof VIDEO_HOSTS, refusal: string): Promise<Embed | undefined> {
  const saved = isNew ? undefined : embedIn(base.stickers);
  const savedPlace = base.stickers.findIndex(isEmbed);
  await writeDesign(base, input, isNew);
  const host = input.url === undefined ? saved?.host : hostOf(input.url, hosts, refusal);
  if (host === undefined) {
    if (isNew) throw new ToolError(`\`url\` is missing. ${refusal}`);
    return undefined;
  }
  const isPlaced = saved !== undefined && input.width === undefined;
  const place = writePlace(saved?.transform ?? identityTransform(), input);
  const embed: Embed = { host, transform: isPlaced ? place : withScale(place, (input.width ?? DEFAULT_WIDTH) / YOUTUBE_EMBED_WIDTH) };
  // In front of the elements that it was in front of
  const at = input.elements === undefined ? savedPlace : input.elements.findLastIndex(({ from }) => from !== undefined && from < savedPlace) + 1;
  const others = base.stickers.filter((sticker) => !isEmbed(sticker));
  base.stickers = others.toSpliced(Math.max(at, 0), 0, { Embed: embed });
  return embed;
}

function readEmbed(base: DesignBaseContent): object {
  const embed = embedIn(base.stickers);
  if (embed === undefined) return {};
  const { url } = Object.values(embed.host)[0] as { url: string };
  return { url, ...readPlace(embed.transform), width: Math.round(embed.transform.scale[0] * YOUTUBE_EMBED_WIDTH) };
}

/** Without the embed, which has its own fields. */
async function readAround(base: DesignBaseContent): Promise<object> {
  const read = await readDesign(base);
  const elements: unknown = Reflect.get(read, "elements");
  return { ...read, elements: Array.isArray(elements) ? elements.filter((_, i) => !base.stickers.slice(i, i + 1).some(isEmbed)) : [] };
}

const videoOf = (host: EmbedHost): YoutubeEmbed | undefined => ("Youtube" in host ? host.Youtube : "Vimeo" in host ? host.Vimeo : undefined);

function writeVideo(video: YoutubeEmbed, input: VideoInput): void {
  if (input.start !== undefined) video.start_at = input.start;
  if (input.end !== undefined) video.end_at = input.end;
  if (video.start_at !== null && video.end_at !== null && video.end_at <= video.start_at) throw new ToolError("`end` has to be after `start`.");
  for (const setting of ["captions", "muted", "autoplay"] as const) video[setting] = input[setting] ?? video[setting];
  if (input.whenDone !== undefined) video.done_action = ({ stop: null, loop: "Loop", next: "Next" } as const)[input.whenDone];
}

function readVideo(video: YoutubeEmbed | undefined): object {
  if (video === undefined) return {};
  const { start_at, end_at, captions, muted, autoplay, done_action } = video;
  return {
    ...(start_at === null ? {} : { start: start_at }),
    ...(end_at === null ? {} : { end: end_at }),
    captions,
    muted,
    autoplay,
    whenDone: done_action === null ? "stop" : done_action === "Loop" ? "loop" : "next",
  };
}

const videoModes = modeNames<VideoMode>(videoBodyExt.modes);
const embedModes = modeNames<EmbedMode>(embedBodyExt.modes);

export const video = defineKind({
  ext: videoBodyExt,
  schema: z.strictObject({ ...EMBED_FIELDS, ...VIDEO_FIELDS, mode: videoModes.schema.optional() }),
  modeOf: ({ mode }) => videoModes.mode(mode, "Introduction"),
  apply: async (content, input, isNew) => {
    content.mode = videoModes.mode(input.mode, content.mode);
    const before = isNew ? undefined : embedIn(content.base.stickers);
    const embed = await writeEmbed(content.base, input, isNew, VIDEO_HOSTS, "Give the link of a YouTube or Vimeo video.");
    const [old, now] = [before === undefined ? undefined : videoOf(before.host), embed === undefined ? undefined : videoOf(embed.host)];
    if (now === undefined) return;
    // Another video keeps the settings, but not the times
    if (old !== undefined && old !== now) Object.assign(now, { ...old, url: now.url, start_at: null, end_at: null });
    writeVideo(now, input);
  },
  read: async ({ base, mode }) => {
    const embed = embedIn(base.stickers);
    return { ...(await readAround(base)), ...readEmbed(base), ...readVideo(embed === undefined ? undefined : videoOf(embed.host)), mode: videoBodyExt.modes.asStrId(mode) };
  },
});

const STR_PAGES =
  "Give the link of a published Google Doc, Form, Sheet or Slides (File > Share > Publish to web), a Quizlet set, or an Edpuzzle, Puzzel, ThingLink or Sutori page. Other sites can't be shown.";

export const embed = defineKind({
  ext: embedBodyExt,
  schema: z.strictObject({ ...EMBED_FIELDS, mode: embedModes.schema.optional() }),
  modeOf: ({ mode }) => embedModes.mode(mode, "Quiz"),
  apply: async (content, input, isNew) => {
    content.mode = embedModes.mode(input.mode, content.mode);
    await writeEmbed(content.base, input, isNew, PAGE_HOSTS, STR_PAGES);
  },
  read: async ({ base, mode }) => ({ ...(await readAround(base)), ...readEmbed(base), mode: embedBodyExt.modes.asStrId(mode) }),
});
