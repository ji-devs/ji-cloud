// The details of a JIG, apart from its activities: what an app reads and changes of them.
import * as z from "zod/v4";
import type { AgentJig, AgentJigUpdateRequest, AgentResource, AudioFeedbackNegative, AudioFeedbackPositive, ResourceType } from "../../../frontend/src/contract/index";
import { AUDIO_BACKGROUNDS } from "../../../frontend/src/lib/audio/backgrounds";
import { AUDIO_FEEDBACK_NEGATIVE, AUDIO_FEEDBACK_NEGATIVE_DEFAULT, AUDIO_FEEDBACK_POSITIVE, AUDIO_FEEDBACK_POSITIVE_DEFAULT } from "../../../frontend/src/lib/audio/feedback";
import { JIG_LANGUAGES } from "../../../frontend/src/lib/languages";
import { themeIdStr } from "../../../frontend/src/lib/themes";
import { getKeywords, getMetadata, type Keyword } from "./api";
import { parseTheme } from "./content/kind";
import { ToolError } from "./errors";
import { imageRef, parseImageRef } from "./images";
import { parseRecordingRef, recordingRef } from "./recordings";

export const MAX_NAME = 200;
const MAX_DESCRIPTION = 2_000;
/** AGENT_MAX_RESOURCES of the API */
const MAX_RESOURCES = 30;
const STR_TOO_SOON = "These settings can't be changed right now. Try again in a few minutes.";

/** What a new JIG can have too. */
export const JIG_FIELDS = {
  description: z.string().max(MAX_DESCRIPTION).optional().describe("What the JIG is about and teaches, for teachers who look for one"),
  language: z.enum(JIG_LANGUAGES.map(({ code }) => code)).optional(),
  theme: z.string().optional().describe('Such as "jigzi". get_guide("themes") lists them'),
  ages: z.array(z.string()).optional().describe('By name: see get_guide("ages")'),
  affiliations: z.array(z.string()).optional().describe('By name: see get_guide("ages")'),
  keywords: z.array(z.string()).optional().describe('Jigzi\'s own topics, by name: see get_guide("keywords")'),
};

const resourceSchema = z.strictObject({
  title: z.string().min(1).max(200),
  type: z.string().describe('By name: see get_guide("ages")'),
  link: z.string().max(2_000).optional(),
  image: z.string().optional(),
  recording: z.string().optional(),
  pdf: z.uuid().optional(),
});
type ResourceInput = z.infer<typeof resourceSchema>;

export const SETTING_FIELDS = {
  direction: z.enum(["ltr", "rtl"]).optional().describe("Which way the lesson's buttons go"),
  backgroundMusic: z
    .enum([...AUDIO_BACKGROUNDS, "none"])
    .optional()
    .describe("Music that plays from the cover on, behind all activities. It stops for videos, and for a Custom Activity that says it plays its own. An old JIG can have music that can't be chosen again: leave this out to keep it"),
  correctSounds: z.array(z.enum(AUDIO_FEEDBACK_POSITIVE)).optional().describe("The sounds after a right answer: one of them each time. [] for the usual ones"),
  wrongSounds: z.array(z.enum(AUDIO_FEEDBACK_NEGATIVE)).optional().describe("The same after a wrong answer"),
  scoring: z.boolean().optional().describe("Whether students get points"),
  dragAssist: z.boolean().optional().describe("Whether things that are dragged are helped into their place"),
  privacy: z
    .enum(["public", "unlisted"])
    .optional()
    .describe("Who can find it once the person publishes it: everyone who searches, or only those who have the link. Only when the person asks for it"),
  resources: z
    .array(resourceSchema)
    .max(MAX_RESOURCES)
    .optional()
    .describe("Links and files for the teacher, such as a lesson plan. Each has a title, a type, and one of `link` (https), `image` or `recording` (one that was uploaded: User/…). Replaces the whole list. A `pdf` stays if you send it back; only the person can add one"),
};

type Fields = z.infer<z.ZodObject<typeof JIG_FIELDS>> & z.infer<z.ZodObject<typeof SETTING_FIELDS>> & { readonly name?: string | undefined };

interface Named<Id> {
  readonly id: Id;
  readonly display_name: string;
}

function idOf<Id>(name: string, items: readonly Named<Id>[], what: string): Id {
  const found = items.find(({ display_name }) => display_name.toLowerCase() === name.toLowerCase());
  if (found === undefined) throw new ToolError(`There is no ${what} "${name}". There are: ${items.map(({ display_name }) => display_name).join(", ")}.`);
  return found.id;
}

/** A keyword is named by itself. If two have the same name, by what they are under too. */
const isNamed = ({ name, path }: Keyword, wanted: string): boolean => [name, path].some((known) => known.toLowerCase() === wanted.toLowerCase());
const keywordName = (keyword: Keyword, all: readonly Keyword[]): string => (all.filter(({ name }) => isNamed(keyword, name)).length === 1 ? keyword.name : keyword.path);

function keywordId(wanted: string, all: readonly Keyword[]): string {
  const [found, other] = all.filter((keyword) => isNamed(keyword, wanted));
  if (found === undefined) throw new ToolError(`There is no keyword "${wanted}". get_guide("keywords") lists them.`);
  if (other !== undefined) throw new ToolError(`There is more than one keyword "${wanted}". Say which: ${all.filter((keyword) => isNamed(keyword, wanted)).map(({ path }) => `"${path}"`).join(" or ")}.`);
  return found.id;
}

/** The ids of what the app gives by name. */
export async function metadataIds({ ages, affiliations, keywords }: Pick<Fields, "ages" | "affiliations" | "keywords">) {
  const metadata = ages === undefined && affiliations === undefined ? undefined : await getMetadata();
  const all = keywords === undefined ? [] : await getKeywords();
  return {
    ...(ages === undefined || metadata === undefined ? {} : { ageRanges: ages.map((name) => idOf(name, metadata.age_ranges, "age")) }),
    ...(affiliations === undefined || metadata === undefined ? {} : { affiliations: affiliations.map((name) => idOf(name, metadata.affiliations, "affiliation")) }),
    ...(keywords === undefined ? {} : { categories: keywords.map((name) => keywordId(name, all)) }),
  };
}

function writeResource({ title, type, link, image, recording, pdf }: ResourceInput, types: readonly ResourceType[]): AgentResource {
  if ([link, image, recording, pdf].filter((part) => part !== undefined).length !== 1) throw new ToolError(`The resource "${title}" needs one of \`link\`, \`image\` and \`recording\`.`);
  const base = { displayName: title, resourceTypeId: idOf(type, types, "type of resource") };
  if (link !== undefined) {
    if (!/^https?:$/.test(URL.parse(link)?.protocol ?? "")) throw new ToolError(`"${link}" is not a link. It has to start with https://.`);
    return { ...base, link };
  }
  if (pdf !== undefined) return { ...base, pdfId: pdf };
  const file = image !== undefined ? parseImageRef(image) : parseRecordingRef(recording ?? "");
  if (file.lib !== "User") throw new ToolError("A resource can only be a file that the person or you uploaded, whose name starts with User/.");
  return image !== undefined ? { ...base, imageId: file.id } : { ...base, audioId: file.id };
}

function readResource(resource: AgentJig["additionalResources"][number], types: readonly ResourceType[]): object {
  const type = types.find(({ id }) => id === resource.resourceTypeId)?.display_name;
  const base = { title: resource.displayName, type };
  if ("link" in resource) return { ...base, link: resource.link };
  if ("imageId" in resource) return { ...base, image: imageRef({ id: resource.imageId, lib: "User", kind: "png" }) };
  return "audioId" in resource ? { ...base, recording: recordingRef({ id: resource.audioId, lib: "User" }) } : { ...base, pdf: resource.pdfId };
}

/** The API and this server are deployed apart: one from before these settings neither sends them nor saves them. */
const hasSettings = (jig: AgentJig): boolean => (jig as Partial<AgentJig>).audioEffects !== undefined;

/** The changes that the app names, for the API. `read` gives the JIG as it is. */
export async function detailChanges(input: Fields, read: () => Promise<AgentJig>): Promise<AgentJigUpdateRequest> {
  const { name, description, language, theme, direction, backgroundMusic, correctSounds, wrongSounds, scoring, dragAssist, keywords, privacy, resources } = input;
  const changes: AgentJigUpdateRequest = await metadataIds(input);
  if (name !== undefined) changes.displayName = name;
  if (description !== undefined) changes.description = description;
  if (language !== undefined) changes.language = language;
  if (theme !== undefined) changes.theme = parseTheme(theme);
  if (backgroundMusic !== undefined) changes.backgroundMusic = backgroundMusic === "none" ? null : backgroundMusic;
  if (privacy !== undefined) changes.privacyLevel = privacy;
  if (resources !== undefined) {
    const { resource_types } = await getMetadata();
    changes.additionalResources = resources.map((resource) => writeResource(resource, resource_types));
  }
  const isPlayed = [direction, scoring, dragAssist].some((value) => value !== undefined);
  const isNewer = [correctSounds, wrongSounds, keywords, privacy, resources].some((value) => value !== undefined);
  if (!isPlayed && !isNewer) return changes;
  const jig = await read();
  if (isNewer && !hasSettings(jig)) throw new ToolError(STR_TOO_SOON);
  if (isPlayed) {
    const { playerSettings: saved } = jig;
    changes.playerSettings = { direction: direction ?? saved.direction, scoring: scoring ?? saved.scoring, dragAssist: dragAssist ?? saved.dragAssist };
  }
  if (correctSounds !== undefined || wrongSounds !== undefined) {
    const { feedbackPositive, feedbackNegative } = jig.audioEffects;
    changes.audioEffects = { feedbackPositive: correctSounds ?? feedbackPositive, feedbackNegative: wrongSounds ?? feedbackNegative };
  }
  return changes;
}

const soundsOr = <Sound extends AudioFeedbackPositive | AudioFeedbackNegative>(chosen: readonly Sound[], usual: readonly Sound[]): readonly Sound[] => (chosen.length === 0 ? usual : chosen);

/** A JIG's details, under the names that `detailChanges` takes. */
export async function readDetails(jig: AgentJig): Promise<object> {
  const { age_ranges, affiliations, resource_types } = await getMetadata();
  // Only for a JIG that has some, so that others can be read without them
  const keywords = jig.categories.length === 0 ? [] : await getKeywords();
  const named = <Id>(ids: readonly Id[], items: readonly Named<Id>[]): string[] => items.filter(({ id }) => ids.includes(id)).map(({ display_name }) => display_name);
  const { direction, scoring, dragAssist } = jig.playerSettings;
  return {
    name: jig.displayName,
    description: jig.description,
    language: jig.language,
    theme: themeIdStr(jig.theme),
    ages: named(jig.ageRanges, age_ranges),
    affiliations: named(jig.affiliations, affiliations),
    keywords: keywords.filter(({ id }) => jig.categories.includes(id)).map((keyword) => keywordName(keyword, keywords)),
    direction,
    scoring,
    dragAssist,
    backgroundMusic: jig.backgroundMusic ?? "none",
    ...(!hasSettings(jig)
      ? {}
      : {
          correctSounds: soundsOr(jig.audioEffects.feedbackPositive, AUDIO_FEEDBACK_POSITIVE_DEFAULT),
          wrongSounds: soundsOr(jig.audioEffects.feedbackNegative, AUDIO_FEEDBACK_NEGATIVE_DEFAULT),
          privacy: jig.privacyLevel,
          resources: jig.additionalResources.map((resource) => readResource(resource, resource_types)),
        }),
  };
}
