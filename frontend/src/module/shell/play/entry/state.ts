// The state of a module player: where the module data comes from, the load, and the phases of a play.
//
// Owns: components/src/module/_common/play/entry/state.rs. One GenericState per player URL (kind/router.tsx); the
// kind is the strategy object PlayKind, which stands for the RawData, Mode, Step and Base type parameters and their
// traits (BodyExt, BaseExt, DomRenderable).
// Data sources: the caller's own (`forceRaw`), a message from the parent frame (?iframe_data=true, the editor's
// preview), or the API. Load order: the asset, the audio mixer's JIG settings, the module.
// Consumers: entry.tsx, kind/, every module/kinds/<kind>/play.
// Cases: state.test.ts.
import type { Component } from "solid-js";
import type {
  Asset,
  AssetId,
  Client,
  DraftOrLive,
  JigResponse,
  JigToModulePlayerMessage,
  LiteModule,
  ModuleAssist,
  ModuleAssistType,
  ModuleAssistUi,
  ModuleConfig,
  ModuleId,
  ModuleKind,
  Result,
  StableModuleId,
  ThemeId,
} from "../../../../contract/index";
import { assetIdType } from "../../../../lib/asset-id";
import { createAsyncLoader } from "../../../../lib/async-loader";
import { audioMixer } from "../../../../lib/audio";
import { panic, unwrapOkJi } from "../../../../lib/crash";
import { shouldGetIframeData } from "../../../../lib/iframe";
import { moduleAssistHasContent, type BodyExt } from "../../../../lib/module-body/body";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { getParam, isParamBool } from "../../../../lib/routes";
import { DEFAULT_THEME_ID, fontsUsed } from "../../../../lib/themes";
import { logWarn } from "../log";

/** Positive and Negative keep the student on the module; Next moves on. */
export type ModuleEnding = "Positive" | "Negative" | "Next";

export type ModulePlayPhase = "Preload" | "Init" | "PreStart" | "Playing" | { readonly Ending: ModuleEnding | null };

/** The JIG player asks what to do next, so the module does not go on by itself any more. */
export const TIME_UP: ModulePlayPhase = { Ending: null };
export const isTimeUp = (phase: Mutable<ModulePlayPhase>): boolean => samePhase(phase.get(), TIME_UP);

function samePhase(a: ModulePlayPhase, b: ModulePlayPhase): boolean {
  if (typeof a === "string" || typeof b === "string") return a === b;
  return a.Ending === b.Ending;
}

/** An equal phase changes nothing, and neither does anything after the time was up. */
export function setPlayPhase(phase: Mutable<ModulePlayPhase>, value: ModulePlayPhase): void {
  if (isTimeUp(phase) || samePhase(phase.get(), value)) return;
  phase.set(value);
}

/** BaseExt: what the shell asks of a kind's player state. An absent member is the trait's default. */
export interface PlayBase {
  readonly moduleId: ModuleId;
  readonly stableModuleId: StableModuleId;
  /** The Mutable the shell gave in InitFromRawArgs. */
  readonly playPhase: Mutable<ModulePlayPhase>;
  /** Runs when playback starts, right after the phase changed to PreStart. */
  play?(): void;
  /** The instructions of the activity. */
  getModuleAssist?(): ModuleAssist | ModuleAssistUi | null;
  /** Assistance to show during the play. */
  readonly feedback?: Mutable<ModuleAssist | ModuleAssistUi | null>;
  /** The student closed the assistance after the PreStart phase. */
  handleModuleAssistEnded?(type: ModuleAssistType): void;
  /** The student paused the JIG with the pause button, or goes on. It can say the same twice. */
  handlePause?(isPaused: boolean): void;
  /** The JIG player's navigation messages, for a kind with its own navigation. */
  handleNavigation?(message: JigToModulePlayerMessage): void;
  getModuleConfig?(): ModuleConfig;
}

/** ModuleConfig::default(). */
export const DEFAULT_MODULE_CONFIG: ModuleConfig = { navigation_handler: "Player", timer: null };

export type InitSource = "ForceRaw" | "Load" | "IframeData";

export interface InitFromRawArgs<RawData> {
  readonly assetId: AssetId;
  readonly moduleId: ModuleId;
  readonly stableModuleId: StableModuleId;
  readonly asset: Asset;
  readonly raw: RawData;
  readonly source: InitSource;
  readonly themeId: ThemeId;
  readonly playPhase: Mutable<ModulePlayPhase>;
}

export interface StateOpts<RawData> {
  readonly assetId: AssetId;
  readonly moduleId: ModuleId;
  /** The module data to play instead of the saved one. */
  readonly forceRaw?: RawData | undefined;
  /** Uses forceRaw also when the frame was told to wait for its data. Default false. */
  readonly forceRawEvenInIframe?: boolean;
  /** Plays without an asset (the debug routes). Default false. */
  readonly skipLoadJig?: boolean;
  /** Starts without the play button. Default false. */
  readonly skipPlay?: boolean;
}

/** Everything the play shell needs from one kind. */
export interface PlayKind<RawData, Mode, Step, Base extends PlayBase> {
  /** The kind in the player URL. */
  readonly kind: ModuleKind;
  readonly body: BodyExt<RawData, Mode, Step>;
  /** create_state's options for a player URL. Absent: the plain ones. */
  createOpts?(assetId: AssetId, moduleId: ModuleId): StateOpts<RawData>;
  /** Reads the module data the editor's preview sends (serde-wasm-bindgen 0.3.1); an error is another message. */
  readonly decodeRaw: (value: unknown) => Result<RawData, string>;
  /** The CSS list of fonts that the kind uses besides those in the content and its theme. */
  extraFonts?(raw: RawData): string;
  /** Base::new. Has no Solid owner: only Mutables and plain functions. */
  initFromRaw(args: InitFromRawArgs<RawData>): Base | Promise<Base>;
  /**
   * What Base::render panics on, for saved data that cannot be drawn: it throws, and then nothing of the player is made
   * and nothing is posted (render_player, components/src/module/_common/play/entry/dom.rs:150). Runs in a routed memo.
   */
  readonly checkRender?: ((base: Base) => void) | undefined;
  /** DomRenderable::render. Its root carries data-slot="main". */
  readonly View: Component<{ readonly base: Base }>;
}

export type InitPhase<RawData, Base extends PlayBase> =
  /** The JIG or the activity did not load. */
  | { readonly kind: "Failed" }
  | { readonly kind: "Loading" }
  | { readonly kind: "WaitingIframeRaw"; readonly onRaw: (raw: RawData) => void }
  | { readonly kind: "Ready"; readonly ready: Ready<Base> };

export interface Ready<Base extends PlayBase> {
  readonly base: Base;
  /**
   * Whether the shell talks to the JIG player.
   * Legacy behavior: components/src/module/_common/play/entry/state.rs:300 (PB-Q-base-20): true for every load from
   * the API, also when no JIG player is around it.
   */
  readonly jigPlayer: boolean;
  /** The fonts to load before the activity shows; all of them when absent. */
  readonly fontFamilies?: readonly string[] | undefined;
}

export interface GenericState<RawData, Mode, Step, Base extends PlayBase> {
  readonly kind: PlayKind<RawData, Mode, Step, Base>;
  readonly opts: StateOpts<RawData>;
  readonly phase: Mutable<InitPhase<RawData, Base>>;
}

const NIL_UUID = "00000000-0000-0000-0000-000000000000";

/** The JIG of skip_load_jig: it has no modules. */
function standInJig(): JigResponse {
  return {
    id: NIL_UUID,
    adminData: { rating: null, blocked: false, curated: true, premium: false, requiresSignature: true },
    creatorId: null,
    authorId: null,
    authorName: null,
    publishedAt: null,
    likes: 0,
    plays: 0,
    liveUpToDate: false,
    isLiked: false,
    jigData: {
      createdAt: new Date().toISOString(),
      lastEdited: null,
      draftOrLive: "draft",
      displayName: "debug!",
      modules: [],
      ageRanges: [],
      affiliations: [],
      language: "en",
      categories: [],
      additionalResources: [],
      description: "debug",
      theme: DEFAULT_THEME_ID,
      audioBackground: null,
      audioEffects: { feedbackPositive: [], feedbackNegative: [] },
      defaultPlayerSettings: { direction: "ltr", scoring: false, dragAssist: false },
      privacyLevel: "public",
      locked: true,
      otherKeywords: "",
      translatedKeywords: "",
      translatedDescription: {},
    },
    maxScore: 0,
    shareUrl: "",
    studentShareUrl: "",
  };
}

/**
 * External contract: ?draft_or_live= is on every player URL the editor, the JIG player and the screenshot service
 * build; ?draft=true is its older form and wins.
 */
function draftOrLiveFromUrl(): DraftOrLive {
  const param = getParam("draft_or_live");
  return param === "draft" || isParamBool("draft") ? "draft" : "live";
}

/** Without authentication, as every player request. A failed request is undefined. */
async function loadAsset(client: Client, assetId: AssetId, draftOrLive: DraftOrLive): Promise<Asset | undefined> {
  const draft = draftOrLive === "draft";
  if ("jigId" in assetId) {
    const resp = await client.noAuth(draft ? "jig.GetDraft" : "jig.GetLive", { jig_id: assetId.jigId });
    return resp.ok ? { jig: resp.value } : undefined;
  }
  if ("resourceId" in assetId) {
    const resp = await client.noAuth(draft ? "resource.GetDraft" : "resource.GetLive", { resource_id: assetId.resourceId });
    return resp.ok ? { resource: resp.value } : undefined;
  }
  if ("playlistId" in assetId) {
    const resp = await client.noAuth(draft ? "playlist.GetDraft" : "playlist.GetLive", { playlist_id: assetId.playlistId });
    return resp.ok ? { playlist: resp.value } : undefined;
  }
  const resp = await client.noAuth(draft ? "course.GetDraft" : "course.GetLive", { course_id: assetId.courseId });
  return resp.ok ? { course: resp.value } : undefined;
}

/** The module in its JIG, or the cover of any other asset. */
function findLiteModule(asset: Asset, moduleId: ModuleId): LiteModule | undefined {
  if ("jig" in asset) return asset.jig.jigData.modules.find(({ id }) => id === moduleId);
  if ("resource" in asset) return asset.resource.resourceData.cover ?? undefined;
  if ("playlist" in asset) return asset.playlist.playlistData.cover ?? undefined;
  return asset.course.courseData.cover ?? undefined;
}

/**
 * Legacy behavior: components/src/module/_common/play/entry/state.rs:264, 324 (PB-Q-base-22): a module of a resource,
 * playlist or course that is not its cover crashes.
 */
function assertSameModule(module: LiteModule, moduleId: ModuleId): void {
  if (module.id !== moduleId) panic(`assertion \`left == right\` failed\n  left: ModuleId(${module.id})\n right: ModuleId(${moduleId})`);
}

/** GenericState::new: the load starts in the next microtask. */
export function createGenericState<RawData, Mode, Step, Base extends PlayBase>(
  opts: StateOpts<RawData>,
  kind: PlayKind<RawData, Mode, Step, Base>,
): GenericState<RawData, Mode, Step, Base> {
  const { assetId, moduleId } = opts;
  const skipLoadJig = opts.skipLoadJig === true;
  const waitForFrame = shouldGetIframeData();
  const direct = opts.forceRawEvenInIframe === true || !waitForFrame ? opts.forceRaw : undefined;
  const draftOrLive = draftOrLiveFromUrl();
  const phase = createMutable<InitPhase<RawData, Base>>({ kind: "Loading" });
  const loader = createAsyncLoader();

  /** A Legacy activity gets its texts later, from the media server, so it can use any font. */
  const fontsOf = (raw: RawData): string[] | undefined =>
    kind.body.isLegacy ? undefined : fontsUsed(`${JSON.stringify(raw)},${kind.extraFonts?.(raw) ?? ""}`, kind.body.getTheme(raw) ?? DEFAULT_THEME_ID);

  /** InitFromRawArgs::new, then the kind's own state. */
  const init = async (asset: Asset, stableModuleId: StableModuleId, raw: RawData, source: InitSource): Promise<Base> => {
    const theme = kind.body.getTheme(raw);
    if (theme === undefined) logWarn("this shouldn't happen! playing a module with no theme id...");
    return kind.initFromRaw({
      assetId,
      moduleId,
      stableModuleId,
      asset,
      raw,
      source,
      themeId: theme ?? DEFAULT_THEME_ID,
      playPhase: createMutable<ModulePlayPhase>(kind.body.hasPreload ? "Preload" : "Init"),
    });
  };

  const stableIdOf = (asset: Asset): StableModuleId => {
    const module = findLiteModule(asset, moduleId);
    if (module !== undefined) assertSameModule(module, moduleId);
    // The stand-in JIG has no modules.
    return module?.stable_id ?? (skipLoadJig ? moduleId : panic("module not found in its jig"));
  };

  const waitForRaw = (asset: Asset): void => {
    phase.set({
      kind: "WaitingIframeRaw",
      onRaw: (raw) => {
        loader.load(async (run) => {
          const base = await run(init(asset, stableIdOf(asset), raw, "IframeData"));
          phase.set({ kind: "Ready", ready: { base, jigPlayer: false, fontFamilies: fontsOf(raw) } });
          startPlayback(base);
        });
      },
    });
  };

  loader.load(async (run, client) => {
    const asset = skipLoadJig ? { jig: standInJig() } : await run(loadAsset(client, assetId, draftOrLive));
    if (asset === undefined) {
      phase.set({ kind: "Failed" });
      return;
    }
    if ("jig" in asset) audioMixer.setFromJig(asset.jig.jigData);

    let raw: RawData;
    if (direct !== undefined) {
      raw = structuredClone(direct);
    } else if (waitForFrame) {
      waitForRaw(asset);
      return;
    } else {
      const key = draftOrLive === "draft" ? "module.GetDraft" : "module.GetLive";
      const resp = await run(client.noAuth(key, { asset_type: assetIdType(assetId), module_id: moduleId }));
      if (!resp.ok) {
        phase.set({ kind: "Failed" });
        return;
      }
      raw = unwrapOkJi(kind.body.tryFromBody(resp.value.module.body));
    }

    const base = await run(init(asset, stableIdOf(asset), raw, direct !== undefined ? "ForceRaw" : "Load"));
    phase.set({ kind: "Ready", ready: { base, jigPlayer: direct === undefined, fontFamilies: fontsOf(raw) } });
  });

  return { kind, opts, phase };
}

/**
 * The player shows the instructions over the module now, so a click on the module is not yet meant for the game.
 * Instructions that are only a sound have no popup, unless a timer waits for them (hasAssistPopup of the JIG player).
 */
export function isBehindInstructions(base: PlayBase): boolean {
  if (base.playPhase.get() !== "PreStart") return false;
  const instructions = base.getModuleAssist?.() ?? null;
  if (instructions === null || !moduleAssistHasContent(instructions)) return false;
  return (instructions.text ?? "") !== "" || (base.getModuleConfig?.().timer ?? null) !== null;
}

/** start_playback. */
export function startPlayback(base: PlayBase): void {
  setPlayPhase(base.playPhase, "PreStart");
  base.play?.();
}
