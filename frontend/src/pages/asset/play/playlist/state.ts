// The state of one playlist player and what changes it (frontend/apps/crates/entry/asset/play/src/playlist/{state,actions}.rs).
//
// Owns: the playlist, its JIGs, which of them is open and which were played. Consumers: playlist-player.
// Cases: playlist-player.test.tsx.
import type { Client, JigId, JigResponse, PlaylistId, PlaylistPlayerOptions, PlaylistResponse, ResourceType, Result } from "../../../../contract/index";
import { createAsyncLoader, type Run } from "../../../../lib/async-loader";
import { panic, unwrapOkJi } from "../../../../lib/crash";
import { postToPlayerPopup } from "../../../../lib/iframe";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { canPlayJig } from "../../../../lib/paywall";
import { dialogPremium } from "../../../../ui/paywall-dialog/paywall-dialog";
import { isInFrame } from "../jig/in-frame";

const TODO_MESSAGE = "not yet implemented";

const STR_PREMIUM = `
                        Looking to access all our content? A crown indicates premium content.
                        Upgrade now for UNLIMITED JIGs and resources.
                    `;

export interface PlaylistPlayerState {
  readonly playlistId: PlaylistId;
  readonly options: PlaylistPlayerOptions;
  /** null until it has loaded, and for good when the person may not play it. */
  readonly playlist: Mutable<PlaylistResponse | null>;
  /** Empty until every one of them has loaded. */
  readonly jigs: Mutable<readonly JigResponse[]>;
  readonly jigsDone: Mutable<ReadonlySet<JigId>>;
  /** The JIG open in the popup. */
  readonly activeJig: Mutable<JigId | null>;
  readonly resourceTypes: Mutable<readonly ResourceType[]>;
}

export function createPlaylistPlayerState(playlistId: PlaylistId, options: PlaylistPlayerOptions): PlaylistPlayerState {
  return {
    playlistId,
    options,
    playlist: createMutable<PlaylistResponse | null>(null),
    jigs: createMutable<readonly JigResponse[]>([]),
    jigsDone: createMutable<ReadonlySet<JigId>>(new Set()),
    activeJig: createMutable<JigId | null>(null),
    resourceTypes: createMutable<readonly ResourceType[]>([]),
  };
}

export function loadData(state: PlaylistPlayerState): void {
  // Not cancelled on removal: the task holds the state (actions.rs:26-33).
  createAsyncLoader().load(async (run, client) => {
    await Promise.all([loadPlaylist(state, run, client), loadResourceTypes(state, run, client)]);
  });
}

async function loadPlaylist(state: PlaylistPlayerState, run: Run, client: Client): Promise<void> {
  const path = { playlist_id: state.playlistId };
  const answer = await run(state.options.draft_or_live === "Live" ? client.noAuth("playlist.GetLive", path) : client.noAuth("playlist.GetDraft", path));
  if (!answer.ok) return panic(TODO_MESSAGE);
  const playlist = answer.value;
  // Legacy behavior: a student is stopped too, unlike in the JIG player
  // (frontend/apps/crates/entry/asset/play/src/playlist/actions.rs:57, PB-Q-asset-play-36).
  if (!canPlayJig(playlist.adminData.premium)) {
    dialogPremium(STR_PREMIUM);
    return;
  }
  state.playlist.set(playlist);
  // Legacy behavior: one JIG that is not published crashes the player, also for a draft playlist, whose JIGs are asked
  // for as published (frontend/apps/crates/entry/asset/play/src/playlist/actions.rs:86-98, PB-Q-asset-play-12).
  const { answer: jigs, dropped } = loadJigs(playlist.playlistData.items);
  void run(dropped);
  state.jigs.set(unwrapOkJi(await run(jigs)));
}

interface JigLoads {
  answer: Promise<Result<JigResponse[], void>>;
  /** Settles after the first error when it dropped a request: a wake of the task, which the error has crashed. */
  dropped: Promise<void>;
}

/** try_join_all: all requests at once. The first error is the answer and drops the other requests. */
function loadJigs(ids: readonly JigId[]): JigLoads {
  let resolveAnswer: (answer: Result<JigResponse[], void>) => void;
  let resolveDropped: () => void;
  const answer = new Promise<Result<JigResponse[], void>>((resolve) => (resolveAnswer = resolve));
  const dropped = new Promise<void>((resolve) => (resolveDropped = resolve));
  const loader = createAsyncLoader();
  loader.load(async (run, client) => {
    let pending = ids.length;
    const jigs = await Promise.all(
      ids.map(async (id) => {
        const jig = await run(client.noAuth("jig.GetLive", { jig_id: id }));
        pending -= 1;
        if (jig.ok) return jig.value;
        resolveAnswer({ ok: false, error: undefined });
        loader.cancel();
        if (pending > 0) setTimeout(resolveDropped, 0);
        return run(new Promise<never>(() => undefined));
      }),
    );
    resolveAnswer({ ok: true, value: jigs });
  });
  return { answer, dropped };
}

async function loadResourceTypes(state: PlaylistPlayerState, run: Run, client: Client): Promise<void> {
  const answer = await run(client.withAuth("meta.Get", {}));
  if (!answer.ok) return panic(TODO_MESSAGE);
  state.resourceTypes.set(answer.value.resource_types);
}

export function playJig(state: PlaylistPlayerState, jigId: JigId): void {
  state.activeJig.set(jigId);
  if (isInFrame()) postToPlayerPopup({ CloseButtonShown: false });
}

/**
 * Legacy behavior: the page around the player is not told to hide its X, and the JIG does not count as done
 * (frontend/apps/crates/entry/asset/play/src/playlist/dom.rs:92-97, PB-Q-asset-play-13).
 */
export function playFirstJig(state: PlaylistPlayerState): void {
  state.activeJig.set(state.jigs.get()[0]?.id ?? null);
}

export function donePlayingJig(state: PlaylistPlayerState): void {
  state.activeJig.set(null);
  if (isInFrame()) postToPlayerPopup({ CloseButtonShown: true });
}

export function resourceTypeName(types: readonly ResourceType[], id: ResourceType["id"]): string {
  return types.find((type) => type.id === id)?.display_name ?? "";
}
