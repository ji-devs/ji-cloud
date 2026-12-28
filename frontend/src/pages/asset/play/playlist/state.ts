// The state of one playlist player and what changes it (frontend/apps/crates/entry/asset/play/src/playlist/{state,actions}.rs).
//
// Owns: the playlist, its JIGs, which of them is open and which were played. Consumers: playlist-player.
// Cases: playlist-player.test.tsx.
import type { Client, JigId, JigResponse, PlaylistId, PlaylistPlayerOptions, PlaylistResponse, ResourceType } from "../../../../contract/index";
import { createAsyncLoader, type Run } from "../../../../lib/async-loader";
import { postToPlayerPopup } from "../../../../lib/iframe";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { canPlayJig } from "../../../../lib/paywall";
import { dialogPremium } from "../../../../ui/paywall-dialog/paywall-dialog";
import { isInFrame } from "../jig/in-frame";

const STR_PREMIUM = `
                        Looking to access all our content? A crown indicates premium content.
                        Upgrade now for UNLIMITED JIGs and resources.
                    `;

export interface PlaylistPlayerState {
  readonly playlistId: PlaylistId;
  readonly options: PlaylistPlayerOptions;
  /** null until it has loaded, and for good when the person may not play it. */
  readonly playlist: Mutable<PlaylistResponse | null>;
  /** The playlist could not be had: it is not there, or there is no connection. */
  readonly loadFailed: Mutable<boolean>;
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
    loadFailed: createMutable(false),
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
  if (!answer.ok) {
    state.loadFailed.set(true);
    return;
  }
  const playlist = answer.value;
  // Students are never stopped, as in the JIG player.
  if (!state.options.is_student && !canPlayJig(playlist.adminData.premium)) {
    dialogPremium(STR_PREMIUM);
    return;
  }
  state.playlist.set(playlist);
  // Also a draft playlist has its JIGs as they are published. One that cannot be had is left out.
  const jigs = await run(Promise.all(playlist.playlistData.items.map((id) => client.noAuth("jig.GetLive", { jig_id: id }))));
  state.jigs.set(jigs.flatMap((jig) => (jig.ok ? [jig.value] : [])));
}

async function loadResourceTypes(state: PlaylistPlayerState, run: Run, client: Client): Promise<void> {
  const answer = await run(client.withAuth("meta.Get", {}));
  if (answer.ok) state.resourceTypes.set(answer.value.resource_types);
}

/** Opens the JIG in the popup, and marks it as played. */
export function playJig(state: PlaylistPlayerState, jigId: JigId): void {
  state.activeJig.set(jigId);
  state.jigsDone.update((done) => new Set([...done, jigId]));
  if (isInFrame()) postToPlayerPopup({ CloseButtonShown: false });
}

export function playFirstJig(state: PlaylistPlayerState): void {
  const first = state.jigs.get()[0];
  if (first !== undefined) playJig(state, first.id);
}

export function donePlayingJig(state: PlaylistPlayerState): void {
  state.activeJig.set(null);
  if (isInFrame()) postToPlayerPopup({ CloseButtonShown: true });
}

export function resourceTypeName(types: readonly ResourceType[], id: ResourceType["id"]): string {
  return types.find((type) => type.id === id)?.display_name ?? "";
}
