// The state of one JIG player.
//
// Owns: every value the player keeps while it is on the page, and its initial value from the URL. What changes it is
// jig/actions. Consumers: jig-player and its parts, sidebar. Cases: state.test.ts, actions.test.ts.
import {
  decodePlayersNameHash,
  type Audio,
  type Category,
  type CategoryId,
  type DraftOrLive,
  type JigId,
  type JigPlayerOptions,
  type JigPlaySession,
  type JigResponse,
  type ModuleAssistType,
  type ModuleId,
  type PlayerNavigationHandler,
  type PlaylistResponse,
  type ResourceType,
  type StableModuleId,
  type TextDirection,
  type VideoPlaybackId,
  type WasmModuleAssist,
} from "../../../../contract/index";
import type { AudioHandle } from "../../../../lib/audio/index";
import { initialPlayerDirection } from "../../../../lib/direction";
import { newJigPlaySession } from "../../../../lib/jig-codes";
import { createJigMemory, type JigMemory } from "../../../../lib/jig-memory";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { getUserId } from "../../../../lib/user";
import type { AssessReviewPlay } from "./assess-review";
import type { JigPlayerEnv, Loader } from "./env";
import { readOr } from "./storage-value";
import type { Timer } from "./timer";
import { createVisitPoints, type VisitPoints } from "./visit-points";

/** The help a module gives: its instructions, or feedback on what was done. It has a text, a sound or both. */
export interface PlayModuleAssist {
  readonly text: string | undefined;
  readonly audio: Audio | undefined;
  readonly alwaysShow: boolean;
  readonly type: ModuleAssistType;
}

/** A page whose link opened a module that leads back to it. Both are indexes in the JIG. */
export interface OpenMenu {
  readonly menu: number;
  readonly opened: number;
}

export interface JigPlayerState {
  readonly env: JigPlayerEnv;
  readonly jigId: JigId;
  /** null until it has loaded, and for good when the person may not play it. */
  readonly jig: Mutable<JigResponse | null>;
  /** The JIG could not be had: it is not there, or there is no connection. */
  readonly loadFailed: Mutable<boolean>;
  /** null until it has loaded. */
  readonly jigLiked: Mutable<boolean | null>;
  readonly loader: Loader;
  /** The index of the open module; null while the module of the URL is not known to be in the JIG. */
  readonly activeModule: Mutable<number | null>;
  /** Whether the public play count was raised, and the user's. */
  playTracked: boolean;
  userPlayTracked: boolean;
  readonly startModuleId: ModuleId | null;
  /** The menus that lead back to themselves, the last one opened at the end. */
  readonly menus: Mutable<readonly OpenMenu[]>;
  /** Who handles back and forward: the player or, when it has steps of its own, the module. */
  readonly navigationHandler: Mutable<PlayerNavigationHandler | null>;
  readonly timer: Mutable<Timer | null>;
  readonly points: Mutable<number>;
  readonly maxPoints: Mutable<number>;
  /** The most points of the opened modules whose saved content doesn't tell it: `maxPoints` is without them. */
  readonly declaredPoints: Mutable<ReadonlyMap<StableModuleId, number>>;
  /** What Custom Activities keep for each other during a play. */
  readonly memory: JigMemory;
  /** The frame of the open module while it is in the page. */
  iframe: HTMLIFrameElement | null;
  /** Whether the open module has started: its Play button was clicked, or it needs none. Not related to `paused`. */
  readonly started: Mutable<boolean>;
  readonly paused: Mutable<boolean>;
  /** Paused with the pause button, which stops the music and the videos too; an assist only stops the timer and the sounds. */
  isStopped: boolean;
  readonly done: Mutable<boolean>;
  bgAudio: AudioHandle | null;
  readonly bgAudioPlaying: Mutable<boolean>;
  /** Names the current frame; reports of an earlier frame's videos do not carry it. */
  videoSession: string;
  /** The background music waits while one plays. */
  readonly playingVideos: Set<VideoPlaybackId>;
  assistAudio: AudioHandle | null;
  /** The assist came while the player was paused with the pause button; it shows once the player goes on. */
  assistWaits: boolean;
  readonly resourceTypes: Mutable<readonly ResourceType[]>;
  readonly categories: Mutable<readonly Category[]>;
  /** The full label of each category: its parents' names and its own, with a "/" between them. */
  readonly categoryLabels: Mutable<ReadonlyMap<CategoryId, string>>;
  readonly playlists: Mutable<readonly PlaylistResponse[]>;
  readonly moduleAssist: Mutable<PlayModuleAssist | null>;
  readonly moduleAssistVisible: Mutable<boolean>;
  readonly isFullScreen: Mutable<boolean>;
  session: JigPlaySession;
  /** The points of the visits to each activity. */
  readonly visits: VisitPoints;
  readonly loginPopupShown: Mutable<boolean>;
  readonly draftOrLive: DraftOrLive;
  readonly playToken: string | null;
  readonly playersName: string | null;
  readonly isStudent: boolean;
  readonly quota: boolean;
  /** The URL's own value, which takes precedence over the JIG's. */
  readonly urlDirection: TextDirection | undefined;
  readonly direction: Mutable<TextDirection>;
  readonly urlScoring: boolean | null;
  readonly scoring: Mutable<boolean>;
  readonly urlDragAssist: boolean | null;
  /** Nothing reads it (PB-Q-asset-play-02). */
  readonly dragAssist: Mutable<boolean>;
  /** Assess & Review JIGs: the bank and this play's deal. */
  assessReview: AssessReviewPlay | undefined;
  /** Goes up with every deal. */
  readonly assessReviewVersion: Mutable<number>;
}

function textDirection(direction: JigPlayerOptions["direction"]): TextDirection | undefined {
  if (direction === null) return undefined;
  return direction === "RightToLeft" ? "rtl" : "ltr";
}

/** The options of the address with the player's name, which may be in its hash. A name that cannot be read counts as none. */
export function withPlayersName(options: JigPlayerOptions): JigPlayerOptions {
  return { ...options, players_name: options.players_name ?? readOr(() => decodePlayersNameHash(window.location.hash), undefined) ?? null };
}

export function createJigPlayerState(jigId: JigId, moduleId: ModuleId | null, options: JigPlayerOptions, env: JigPlayerEnv): JigPlayerState {
  const urlDirection = textDirection(options.direction);
  return {
    env,
    jigId,
    jig: createMutable<JigResponse | null>(null),
    loadFailed: createMutable(false),
    jigLiked: createMutable<boolean | null>(null),
    loader: env.createLoader(),
    // With a module in the URL nothing is opened until the JIG has loaded, so the first module does not load in vain.
    activeModule: createMutable<number | null>(moduleId === null ? 0 : null),
    playTracked: false,
    userPlayTracked: false,
    startModuleId: moduleId,
    menus: createMutable<readonly OpenMenu[]>([]),
    navigationHandler: createMutable<PlayerNavigationHandler | null>(null),
    timer: createMutable<Timer | null>(null),
    points: createMutable(0),
    maxPoints: createMutable(0),
    declaredPoints: createMutable<ReadonlyMap<StableModuleId, number>>(new Map()),
    memory: createJigMemory(),
    iframe: null,
    started: createMutable(false),
    paused: createMutable(false),
    isStopped: false,
    done: createMutable(false),
    bgAudio: null,
    bgAudioPlaying: createMutable(true),
    videoSession: "",
    playingVideos: new Set(),
    assistAudio: null,
    assistWaits: false,
    resourceTypes: createMutable<readonly ResourceType[]>([]),
    categories: createMutable<readonly Category[]>([]),
    categoryLabels: createMutable<ReadonlyMap<CategoryId, string>>(new Map()),
    playlists: createMutable<readonly PlaylistResponse[]>([]),
    moduleAssist: createMutable<PlayModuleAssist | null>(null),
    moduleAssistVisible: createMutable(false),
    isFullScreen: createMutable(false),
    session: newJigPlaySession(),
    visits: createVisitPoints(),
    loginPopupShown: createMutable(false),
    draftOrLive: options.draft_or_live === "Draft" ? "draft" : "live",
    playToken: options.play_token,
    playersName: options.players_name,
    isStudent: options.is_student,
    quota: options.quota,
    urlDirection,
    direction: createMutable(initialPlayerDirection(urlDirection)),
    urlScoring: options.scoring,
    scoring: createMutable(options.scoring ?? false),
    urlDragAssist: options.drag_assist,
    dragAssist: createMutable(options.drag_assist ?? false),
    assessReview: undefined,
    assessReviewVersion: createMutable(0),
  };
}

/** Whether the like button is shown and its state is asked for: a signed-in user, a published JIG of someone else. */
export function canLoadLikedStatus(jig: JigResponse): boolean {
  const userId = getUserId();
  return userId !== null && jig.jigData.draftOrLive === "live" && jig.authorId !== userId;
}

export function playModuleAssist(assist: WasmModuleAssist, type: ModuleAssistType): PlayModuleAssist {
  return { text: assist.text, audio: assist.audio, alwaysShow: assist.always_show, type };
}

export function isAudioOnly(assist: PlayModuleAssist): boolean {
  return assist.audio !== undefined && assist.text === undefined;
}
