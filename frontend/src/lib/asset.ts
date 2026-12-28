// Asset helpers shared by the pages (frontend/apps/crates/utils/src/asset.rs).
//
// Owns: the audio display names, the "3 days ago" text, the default player options, the links of resource
// contents and the four create functions. External contract: the create requests and the editor URLs they lead to.
// Consumers: the galleries, the studio, the page header, the asset cards, the players, the JIG editor's audio
// settings. Cases: asset.test.ts.
import type {
  AssetId,
  AudioBackground,
  AudioFeedbackNegative,
  AudioFeedbackPositive,
  Client,
  CoursePlayerOptions,
  CourseUnitValue,
  JigCreateRequest,
  JigPlayerOptions,
  ModuleCreateRequest,
  PlaylistPlayerOptions,
  ResourceContent,
  RouteDraftOrLive,
  UserProfile,
} from "../contract/index";
import { api } from "./api";
import { handleCrash, panic, unwrapOkJi } from "./crash";
import { DEFAULT_TEXT_DIRECTION } from "./direction";
import { newBody } from "./module-body/index";
import { audioLibUrl, imageLibUrl, pdfLibUrl } from "./path";
import { canCreateJig, canCreatePlaylist, canCreateResource } from "./paywall";
import { goToUrl, routeToString } from "./routes";
import { sideEffectStatusCode } from "./side-effect-status-code";
import { refresh, withUser } from "./user";

// ---------- audio names ----------

const STR_LEGACY_AUDIO = "?";

const STR_AUDIO_BACKGROUND: Readonly<Record<AudioBackground, string>> = {
  funForKids: "Fun for Kids",
  dancingHappy: "Dancing Happy",
  jigzi1: "Jigzi 1",
  jigzi2: "Jigzi 2",
  jigzi3: "Jigzi 3",
  awestruck: "Awestruck",
  bayBounce: "Bay Bounce",
  calmAndReflective: "Calm and Reflective",
  dayWithoutRain: "Day Without Rain",
  destinationFreedom: "Destination Freedom",
  futureMemories: "Future Memories",
  happyInstrumental: "Happy Instrumental",
  happyWhistle: "Happy Whistle",
  kidsInstrumental: "Kids Instrumental",
  partyKids: "Party Kids",
  rhythmKids: "Rhythm Kids",
  sunKissed: "Sun Kissed",
  legacyCuckooToYou: STR_LEGACY_AUDIO,
  legacyFirstEtude: STR_LEGACY_AUDIO,
  legacyHanerotHalalu: STR_LEGACY_AUDIO,
  legacyIslandRomp: STR_LEGACY_AUDIO,
  legacyJiTap: STR_LEGACY_AUDIO,
  legacyMaozTzur: STR_LEGACY_AUDIO,
  legacyModehAni: STR_LEGACY_AUDIO,
  legacyMonkeyBars: STR_LEGACY_AUDIO,
  legacyMorningZoo: STR_LEGACY_AUDIO,
  legacyNapTime: STR_LEGACY_AUDIO,
  legacyPlaylandMarch: STR_LEGACY_AUDIO,
  legacyShehechiyanu: STR_LEGACY_AUDIO,
  legacySunAndNoClouds: STR_LEGACY_AUDIO,
  legacyTeddysBear: STR_LEGACY_AUDIO,
  legacyWanderingWalrus: STR_LEGACY_AUDIO,
  legacyWindupLullaby: STR_LEGACY_AUDIO,
};

const STR_AUDIO_POSITIVE: Readonly<Record<AudioFeedbackPositive, string>> = {
  correct: "Correct",
  keys: "Keys",
  magic: "Magic",
  notes: "Notes",
  starPing: "Star Ping",
  ting: "Ting",
  trumpet: "Trumpet",
  voiceAwesome: "Voice Awesome",
  voicesHurray: "Voices Hurray",
  voiceYippee: "Voice Yippee",
  xylophone: "Xylophone",
  yes: "Yes",
};

const STR_AUDIO_NEGATIVE: Readonly<Record<AudioFeedbackNegative, string>> = {
  bang: "Bang",
  boing: "Boing",
  buzz: "Buzz",
  buzzer: "Buzzer",
  clang: "Clang",
  clicks: "Clicks",
  incorrect: "Incorrect",
  jumpWrong: "Jump Wrong",
  notRight: "Not Right",
  ohNo: "Oh No",
  shortClang: "Short Clang",
  whir: "Whir",
};

export function audioDisplayNameBackground(audio: AudioBackground): string {
  return STR_AUDIO_BACKGROUND[audio];
}

export function audioDisplayNamePositive(audio: AudioFeedbackPositive): string {
  return STR_AUDIO_POSITIVE[audio];
}

export function audioDisplayNameNegative(audio: AudioFeedbackNegative): string {
  return STR_AUDIO_NEGATIVE[audio];
}

// ---------- published at ----------

export const HOUR_MS = 1000 * 60 * 60;
export const DAY_MS = HOUR_MS * 24;
export const WEEK_MS = DAY_MS * 7;
export const YEAR_MS = DAY_MS * 365;

/** Largest first; a time under an hour is "0 hours". */
const PUBLISHED_AT_UNITS = [
  { ms: YEAR_MS, short: "Y", long: "year" },
  { ms: WEEK_MS, short: "W", long: "week" },
  { ms: DAY_MS, short: "D", long: "day" },
  { ms: HOUR_MS, short: "H", long: "hour" },
] as const;

const HOUR_UNIT = PUBLISHED_AT_UNITS[3];

/** published_at_string: "3 D ago", or "3 days ago". `time` is the API's RFC 3339 text. */
// A time in the future, by a clock behind the server's, is now.
export function publishedAtString(time: string, short: boolean): string {
  const elapsed = Math.max(0, Date.now() - Math.floor(Date.parse(time)));
  const unit = PUBLISHED_AT_UNITS.find(({ ms }) => elapsed >= ms) ?? HOUR_UNIT;
  const count = Math.floor(elapsed / unit.ms);
  if (short) return `${count} ${unit.short} ago`;
  return count === 1 ? `1 ${unit.long} ago` : `${count} ${unit.long}s ago`;
}

// ---------- player options ----------

/** JigPlayerOptions::default(), for the live or the draft JIG. */
export function defaultJigPlayerOptions(draftOrLive: RouteDraftOrLive = "Live"): JigPlayerOptions {
  return {
    draft_or_live: draftOrLive,
    play_token: null,
    players_name: null,
    is_student: false,
    quota: false,
    direction: null,
    scoring: null,
    drag_assist: null,
  };
}

/** PlaylistPlayerOptions::default() and CoursePlayerOptions::default(). */
export function defaultAssetPlayerOptions(draftOrLive: RouteDraftOrLive = "Live"): PlaylistPlayerOptions & CoursePlayerOptions {
  return { draft_or_live: draftOrLive, is_student: false };
}

export type AssetPlayerOptions = { Jig: JigPlayerOptions } | { Playlist: PlaylistPlayerOptions } | { Course: CoursePlayerOptions };

/** AssetPlayerOptions::is_draft. */
export function isDraft(options: AssetPlayerOptions): boolean {
  const { draft_or_live } = "Jig" in options ? options.Jig : "Playlist" in options ? options.Playlist : options.Course;
  return draft_or_live === "Draft";
}

/**
 * AssetPlayerOptions::is_preview: an author is trying a draft. The JIGs that students make are always drafts, so for
 * whoever they are shared with it is not a preview.
 */
export function isPreview(options: AssetPlayerOptions): boolean {
  return isDraft(options) && !("Jig" in options && options.Jig.is_student);
}

/** AssetPlayerOptions::default_from_id and, with "Draft", default_from_id_draft. A resource has no player. */
export function defaultPlayerOptionsFromId(assetId: AssetId, draftOrLive: RouteDraftOrLive = "Live"): AssetPlayerOptions {
  if ("jigId" in assetId) return { Jig: defaultJigPlayerOptions(draftOrLive) };
  if ("playlistId" in assetId) return { Playlist: defaultAssetPlayerOptions(draftOrLive) };
  if ("courseId" in assetId) return { Course: defaultAssetPlayerOptions(draftOrLive) };
  return panic("not implemented");
}

// ---------- links ----------

/** A link that a user saved, if it's to a web page. */
export function webLink(link: string): string {
  return URL.canParse(link) && ["https:", "http:"].includes(new URL(link).protocol) ? link : "about:blank";
}

/** ResourceContentExt::get_link and CourseUnitValueExt::get_link. */
export function getLink(content: ResourceContent | CourseUnitValue): string {
  if ("imageId" in content) return imageLibUrl("User", "Original", content.imageId);
  if ("audioId" in content) return audioLibUrl("User", content.audioId);
  if ("pdfId" in content) return pdfLibUrl("User", content.pdfId);
  if ("link" in content) return webLink(content.link);
  return panic("not yet implemented");
}

// ---------- create ----------

// The page's text collapses the line breaks and the indent; the strings keep them because the DOM text has them.
const STR_LIMIT_JIG = `
                Wanting to create more than 3 JIGs?
                Upgrade to Pro to create UNLIMITED JIGs.
            `;
const STR_LIMIT_JIG_FROM_API = "Wanting to create more than 3 JIGs? Upgrade to Pro to create unlimited JIGs.";
const STR_LIMIT_RESOURCE = `
                Looking to add your own resources?
                Upgrade now for UNLIMITED access to Jigzi Studio.
            `;
const STR_LIMIT_PLAYLIST = `
                Looking to create a playlist?
                Upgrade now for UNLIMITED access to Jigzi Studio.
            `;
const STR_LIMIT_COURSE = `
                Looking to create a course?
                Upgrade now for UNLIMITED access to Jigzi Studio.
            `;

/** paywall::dialog_limit, which is ui: the caller passes ui/paywall-dialog's dialogLimit. */
export type DialogLimit = (message: string) => void;

/** The plan's limit; false after the dialog was shown. */
function checkLimit(canCreate: boolean, dialogLimit: DialogLimit, message: string): boolean {
  if (!canCreate) dialogLimit(message);
  return canCreate;
}

function countOf(count: (user: UserProfile) => number): number {
  return withUser(count) ?? 0;
}

/** spawn_local: a crash of the task takes its usual outcome. */
function spawn(task: () => Promise<void>): void {
  void task().then(undefined, handleCrash);
}

/** JigCreateRequest::default: what an empty JIG is created with. */
export const NEW_JIG: JigCreateRequest = {
  displayName: "",
  language: "",
  description: "",
  defaultPlayerSettings: { direction: DEFAULT_TEXT_DIRECTION, scoring: false, dragAssist: false },
};

/** create_jig: creates an empty JIG and opens its editor. */
export function createJig(dialogLimit: DialogLimit): void {
  if (!checkLimit(canCreateJig(countOf((user) => user.total_jig_count)), dialogLimit, STR_LIMIT_JIG)) return;
  spawn(async () => {
    const { result, status } = await api.withAuthStatus("jig.Create", {}, NEW_JIG);
    if (status === 402) {
      dialogLimit(STR_LIMIT_JIG_FROM_API);
      return;
    }
    await sideEffectStatusCode(status);
    const { id } = unwrapOkJi(result);
    await refresh();
    goToUrl(routeToString({ Asset: { Edit: { Jig: [id, "Landing"] } } }));
  });
}

/** create_resource: creates an empty resource with its cover and opens its editor. */
export function createResource(dialogLimit: DialogLimit): void {
  if (!checkLimit(canCreateResource(countOf((user) => user.resource_count)), dialogLimit, STR_LIMIT_RESOURCE)) return;
  spawn(async () => {
    const { id } = unwrapOkJi(await api.withAuth("resource.Create", {}, { displayName: "", description: "", language: "" }));
    await addCover({ resourceId: id });
    goToUrl(routeToString({ Asset: { Edit: { Resource: [id, "Landing"] } } }));
  });
}

/** create_playlist: creates an empty playlist with its cover and opens its editor. */
export function createPlaylist(dialogLimit: DialogLimit): void {
  if (!checkLimit(canCreatePlaylist(), dialogLimit, STR_LIMIT_PLAYLIST)) return;
  spawn(async () => {
    const { id } = unwrapOkJi(await api.withAuth("playlist.Create", {}, { displayName: "", description: "", language: "" }));
    await addCover({ playlistId: id });
    goToUrl(routeToString({ Asset: { Edit: { Playlist: [id, "Landing"] } } }));
  });
}

/** create_course: creates an empty, public course with its cover and opens its editor. */
export function createCourse(dialogLimit: DialogLimit): void {
  if (!checkLimit(canCreateJig(countOf((user) => user.course_count)), dialogLimit, STR_LIMIT_COURSE)) return;
  spawn(async () => {
    const { id } = unwrapOkJi(await api.withAuth("course.Create", {}, { displayName: "", description: "", language: "" }));
    unwrapOkJi(await api.withAuth("course.UpdateDraftData", { course_id: id }, { privacyLevel: "public" }));
    await addCover({ courseId: id });
    goToUrl(routeToString({ Asset: { Edit: { Course: [id, "Landing"] } } }));
  });
}

/** add_playlist_or_resource_cover; the editor of a course cannot do without one either. */
export async function addCover(parent: Extract<AssetId, { resourceId: unknown } | { playlistId: unknown } | { courseId: unknown }>, client: Client = api): Promise<void> {
  const request: ModuleCreateRequest = { ...parent, body: newBody("ResourceCover") };
  unwrapOkJi(await client.withAuth("module.Create", {}, request));
}
