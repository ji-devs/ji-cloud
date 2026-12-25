// The playlist player: the playlist's page, with a JIG of it in a popup (frontend/apps/crates/entry/asset/play/src/playlist/dom.rs).
//
// Consumers: pages/asset/play/router. Cases: playlist-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { JigResponse, PlaylistId, PlaylistPlayerOptions, PlaylistResponse } from "../../../../contract/index";
import { defaultJigPlayerOptions } from "../../../../lib/asset";
import { codeToDisplayName } from "../../../../lib/languages";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { ButtonEmpty } from "../../../../ui/button-empty/button-empty";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { ModuleThumbnail } from "../../../../ui/module-thumbnail/module-thumbnail";
import { PlayerPopup } from "../../../../ui/player-popup/player-popup";
import { ShareAsset } from "../../../../ui/share-asset/share-asset";
import { PlaylistItem } from "./playlist-item";
import { PlaylistMain } from "./playlist-main";
import { ResourceLink } from "./resource-link";
import { createPlaylistPlayerState, donePlayingJig, loadData, playFirstJig, playJig, resourceTypeName, type PlaylistPlayerState } from "./state";

const STR_JIGS = "JIGs";
const STR_SHARE_PLAYLIST = "Share playlist";

export interface PlaylistPlayerProps {
  /** Both are read once: the router makes a new player for another URL. */
  playlistId: PlaylistId;
  options: PlaylistPlayerOptions;
}

export function PlaylistPlayer(props: PlaylistPlayerProps): JSX.Element {
  const state = createPlaylistPlayerState(props.playlistId, props.options);
  loadData(state);
  // A new value whenever a JIG is opened, also the same one, so each gets a popup of its own.
  const active = routedMemo(() => {
    const jigId = state.activeJig.signal();
    return jigId === null ? undefined : { jigId };
  });
  return (
    <div>
      <Show when={state.playlist.signal()} keyed>
        {(playlist) => <Landing state={state} playlist={playlist} />}
      </Show>
      <Show when={emitted(active)} keyed>
        {({ jigId }) => (
          // Legacy behavior: a published JIG opens by its signed address, which does not carry the quota
          // (frontend/apps/crates/entry/asset/play/src/playlist/dom.rs:36-40, PB-Q-asset-play-35).
          <PlayerPopup
            assetId={{ jigId }}
            playerOptions={{ Jig: { ...defaultJigPlayerOptions(), is_student: state.options.is_student, quota: true } }}
            onClose={() => donePlayingJig(state)}
          />
        )}
      </Show>
    </div>
  );
}

function Landing(props: { state: PlaylistPlayerState; playlist: PlaylistResponse }): JSX.Element {
  const { state, playlist } = props;
  const { playlistData: data } = playlist;
  const draftOrLive = state.options.draft_or_live === "Draft" ? "draft" : "live";
  const item = (jig: JigResponse, at: number): JSX.Element => (
    <PlaylistItem
      name={jig.jigData.displayName}
      description={jig.jigData.description}
      index={at + 1}
      premium={jig.adminData.premium}
      done={state.jigsDone.signal().has(jig.id)}
      thumbnail={<ModuleThumbnail assetId={{ jigId: jig.id }} module={jig.jigData.modules[0]} fallback="Asset" draftOrLive={draftOrLive} host={{ "data-slot": "thumbnail" }} />}
      playButton={<FaButton icon="fa-solid fa-play" host={{ "data-slot": "play-button" }} />}
      host={{
        ref: onCapture("click", () => {
          playJig(state, jig.id);
          state.jigsDone.update((done) => new Set([...done, jig.id]));
        }),
      }}
    />
  );
  return (
    <PlaylistMain
      name={data.displayName}
      description={data.description}
      language={codeToDisplayName(data.language)}
      author={playlist.authorName ?? ""}
      itemsCount={data.items.length}
      itemType={STR_JIGS}
      hasAdditionalResources={data.additionalResources.length > 0}
      thumbnail={<ModuleThumbnail assetId={{ playlistId: playlist.id }} module={data.cover} fallback="Asset" draftOrLive={draftOrLive} highRes host={{ "data-slot": "thumbnail" }} />}
      items={
        <>
          <For each={state.jigs.signal()}>{(jig, at) => item(jig, at())}</For>
          {/* Legacy behavior: the id of the open JIG is in the page, where no slot shows it
              (frontend/apps/crates/entry/asset/play/src/playlist/dom.rs:108-114, PB-Q-asset-play-14). */}
          <Show when={state.activeJig.signal()}>{(jigId) => <div style={{ display: "none" }}>{jigId()}</div>}</Show>
        </>
      }
      additionalResources={data.additionalResources.map((resource) => (
        <ResourceLink resource={resource} typeName={resourceTypeName(state.resourceTypes.signal(), resource.resourceTypeId)} />
      ))}
      play={<FaButton icon="fa-solid fa-circle-play" host={{ "data-slot": "play", ref: onCapture("click", () => playFirstJig(state)) }} />}
      share={
        <ShareAsset
          asset={{ playlist }}
          anchor={
            <ButtonEmpty>
              <FaIcon icon="fa-light fa-share-nodes" />
              {STR_SHARE_PLAYLIST}
            </ButtonEmpty>
          }
          host={{ "data-slot": "share" }}
        />
      }
    />
  );
}
