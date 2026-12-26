// The state of a module editor: loading the draft asset and module, the phase (init, choose a mode, edit), the
// history and the saves it starts.
//
// Owns: GenericState (components/src/module/_common/edit/entry/state.rs). One is created per editor URL (kind/router.tsx).
// Load order: the draft asset, the audio mixer's JIG settings, the draft module; then the history exists and the phase
// changes. When a request fails, the page says so.
// Legacy behavior: components/src/module/_common/edit/entry/state.rs:163, 264 (PB-Q-base-12): both drafts load without
// authentication.
// Consumers: every module/kinds/<kind>/edit. Cases: state.test.ts.
import type { Asset, AssetId, Client, JigResponse } from "../../../../contract/index";
import { assetIdType } from "../../../../lib/asset-id";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { audioMixer } from "../../../../lib/audio/mixer";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { DEFAULT_THEME_ID, type BodyExt } from "../../../../lib/module-body/body";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { callScreenshotService } from "../../../../lib/screenshot";
import { createHistoryState, type HistoryState } from "../history/state";
import { changePhaseBase, changePhaseChoose, keepSteps, resetFromHistory, saveHistory } from "./actions";
import { createBaseInitFromRawArgs, type AppBase } from "./base/state";
import { assetTheme, type Choose } from "./choose/state";
import { createScreenshotAsker } from "./screenshot-asker";
import type { BaseExt, InitSource, ModuleEditStrategy, StateOpts } from "./strategy";

export type Phase<RawData, Mode, Step, Base extends BaseExt<Step>> =
  | { readonly kind: "Init" }
  /** The JIG or the activity did not load. */
  | { readonly kind: "Failed" }
  | { readonly kind: "Choose"; readonly choose: Choose<Mode> }
  | { readonly kind: "Base"; readonly appBase: AppBase<RawData, Mode, Step, Base> };

export interface GenericState<RawData, Mode, Step, Base extends BaseExt<Step>> {
  readonly strategy: ModuleEditStrategy<RawData, Mode, Step, Base>;
  readonly opts: StateOpts<RawData>;
  readonly phase: Mutable<Phase<RawData, Mode, Step, Base>>;
  /** Set once the asset is loaded. */
  asset: Asset | undefined;
  /** Set once the module is loaded. */
  history: HistoryState<RawData> | undefined;
  readonly resetFromHistoryLoader: AsyncLoader;
}

/** The JIG of a debug page. */
export const NIL_UUID = "00000000-0000-0000-0000-000000000000";

/** The JIG of skip_load_jig (entry/state.rs:200-251), which only the debug routes use. */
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

async function loadDraftAsset(client: Client, assetId: AssetId): Promise<Asset | undefined> {
  if ("jigId" in assetId) {
    const resp = await client.noAuth("jig.GetDraft", { jig_id: assetId.jigId });
    return resp.ok ? { jig: resp.value } : undefined;
  }
  if ("resourceId" in assetId) {
    const resp = await client.noAuth("resource.GetDraft", { resource_id: assetId.resourceId });
    return resp.ok ? { resource: resp.value } : undefined;
  }
  if ("playlistId" in assetId) {
    const resp = await client.noAuth("playlist.GetDraft", { playlist_id: assetId.playlistId });
    return resp.ok ? { playlist: resp.value } : undefined;
  }
  const resp = await client.noAuth("course.GetDraft", { course_id: assetId.courseId });
  return resp.ok ? { course: resp.value } : undefined;
}

/** A new cover, resource cover or tracing activity: their kinds have no mode that the author chooses first. */
function isContentMissing<RawData, Mode, Step>(body: BodyExt<RawData, Mode, Step>, raw: RawData): boolean {
  return !body.isLegacy && !body.requiresChooseMode(raw) && body.getTheme(raw) === undefined;
}

/** GenericState::new: the load starts at once. */
export function createEditState<RawData, Mode, Step, Base extends BaseExt<Step>>(
  strategy: ModuleEditStrategy<RawData, Mode, Step, Base>,
  opts: StateOpts<RawData>,
): GenericState<RawData, Mode, Step, Base> {
  const { body } = strategy;
  const { assetId, moduleId } = opts;
  const rawLoader = createAsyncLoader();
  const screenshot = createScreenshotAsker(() => void callScreenshotService(assetId, moduleId, body.kind, "draft"));
  const saveLoader = createAsyncLoader();
  const state: GenericState<RawData, Mode, Step, Base> = {
    strategy,
    opts,
    phase: createMutable<Phase<RawData, Mode, Step, Base>>({ kind: "Init" }),
    asset: undefined,
    history: undefined,
    resetFromHistoryLoader: createAsyncLoader(),
  };

  rawLoader.load(async (run, client) => {
    const asset = opts.skipLoadJig ? { jig: standInJig() } : await run(loadDraftAsset(client, assetId));
    if (asset === undefined) {
      state.phase.set({ kind: "Failed" });
      return;
    }
    state.asset = asset;
    if ("jig" in asset) audioMixer.setFromJig(asset.jig.jigData);

    let raw: RawData;
    let source: InitSource;
    if (opts.forceRaw !== undefined) {
      raw = structuredClone(opts.forceRaw);
      source = "ForceRaw";
    } else {
      const resp = await run(client.noAuth("module.GetDraft", { asset_type: assetIdType(assetId), module_id: moduleId }));
      if (!resp.ok) {
        state.phase.set({ kind: "Failed" });
        return;
      }
      raw = unwrapOkJi(body.tryFromBody(resp.value.module.body));
      source = "Load";
    }
    // Without a mode to choose a new activity starts here, and there is nothing before it to go back to with Undo.
    const isNew = isContentMissing(body, raw);
    if (isNew) raw = body.newWithModeAndTheme(body.modes.default, assetTheme(asset));

    const history = createHistoryState(
      raw,
      saveHistory(opts.skipSaveForDebug, { body, screenshot, saveLoader, assetId, moduleId, hasFailed: false }),
      resetFromHistory(state),
      keepSteps(body),
      (value) => body.requiresChooseMode(value),
    );
    state.history = history;
    // Saved at once: what the author sees is what the JIG has, also when nothing is changed.
    if (isNew) history.saveCurrentModify(() => undefined);

    if (body.requiresChooseMode(raw)) {
      changePhaseChoose(state);
    } else {
      await changePhaseBase(state, createBaseInitFromRawArgs(body, { assetId, moduleId, asset: unwrapJi(state.asset), raw, source, history }), run);
    }
  });

  return state;
}

/** GenericState::step_signal (reactive). */
export function currentStep<RawData, Mode, Step, Base extends BaseExt<Step>>(state: GenericState<RawData, Mode, Step, Base>): Step | undefined {
  const phase = state.phase.signal();
  return phase.kind === "Base" ? phase.appBase.step.signal() : undefined;
}

/** GenericState::is_post_preview_signal (reactive). */
export function isPostPreview<RawData, Mode, Step, Base extends BaseExt<Step>>(state: GenericState<RawData, Mode, Step, Base>): boolean {
  const phase = state.phase.signal();
  return phase.kind === "Base" && phase.appBase.jigIsPostPreview.signal();
}
