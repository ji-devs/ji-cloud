// What the information popup shows of a JIG (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/info.rs:93-195).
// Consumers: sidebar-info. Cases: ../jig-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { CategoryId, JigResponse } from "../../../../../contract/index";
import { ageRange } from "../../../../../lib/ages";
import { getLink, publishedAtString } from "../../../../../lib/asset";
import { unwrapJi } from "../../../../../lib/crash";
import { onCapture } from "../../../../../lib/listen";
import { emitted, routedMemo } from "../../../../../lib/routed";
import { AgeRange } from "../../../../../ui/age-range/age-range";
import { FaButton } from "../../../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../../../ui/fa-icon/fa-icon";
import { JigInfoCategory } from "./jig-info-category";
import { JigPlaySidebarJigInfo } from "./jig-play-sidebar-jig-info";
import { SidebarReport } from "./sidebar-report";
import type { SidebarState } from "./state";

const LINK_TARGET = "_BLANK";

export interface SidebarInfoPopupProps {
  /** Read once. */
  state: SidebarState;
  /** Read once. */
  jig: JigResponse;
  authorHref: string;
}

export function SidebarInfoPopup(props: SidebarInfoPopupProps): JSX.Element {
  const { state, jig } = props;
  const player = state.player;
  const { categories, additionalResources } = jig.jigData;
  const ages = routedMemo(() => ageRange(state.allAges.signal(), jig.jigData.ageRanges));
  // Legacy behavior: a category without a label crashes the page
  // (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/info.rs:140, PB-Q-asset-play-11).
  const category = (id: CategoryId): JSX.Element => {
    const label = routedMemo(() => unwrapJi(player.categoryLabels.signal().get(id)));
    return <JigInfoCategory label={emitted(label)} />;
  };
  // Legacy behavior: whether there are playlists is read once, when the popup opens
  // (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/info.rs:162, PB-Q-asset-play-45).
  const showPlaylists = player.playlists.get().length > 0;
  return (
    <JigPlaySidebarJigInfo
      // A mousedown in the popup goes no further than here: neither to what it is on, nor back out to the page.
      host={{ ref: onCapture("mousedown", (event) => event.stopPropagation()) }}
      name={jig.jigData.displayName}
      playedCount={jig.plays}
      likedCount={jig.likes}
      language={jig.jigData.language}
      author={jig.authorName ?? ""}
      target={LINK_TARGET}
      href={props.authorHref}
      publishedAt={jig.publishedAt === null ? "" : publishedAtString(jig.publishedAt, false)}
      description={jig.jigData.description}
      ages={<AgeRange icon="entry/jig/play/sidebar/age.svg" from={emitted(ages)?.[0]} to={emitted(ages)?.[1]} />}
      close={<FaButton icon="fa-light fa-xmark" host={{ ref: onCapture("click", () => state.infoPopupActive.set(false)) }} />}
      categoryLabels={
        <Show when={categories.length > 0}>
          <div data-slot="category-labels">
            <div>{categories.map(category)}</div>
          </div>
        </Show>
      }
      showResources={additionalResources.length > 0}
      additionalResources={additionalResources.map((resource) => (
        <a data-slot="additional-resources" target={LINK_TARGET} href={getLink(resource)} title={resource.displayName}>
          <FaIcon icon="fa-light fa-file" />
          {player.resourceTypes.signal().find(({ id }) => id === resource.resourceTypeId)?.display_name ?? ""}
        </a>
      ))}
      showPlaylists={showPlaylists}
      playlists={
        <Show when={player.playlists.signal()} keyed>
          {(playlists) =>
            playlists.map((playlist) => (
              <a data-slot="playlists" target={LINK_TARGET} title={playlist.playlistData.displayName} href={playlist.shareUrl}>
                {` ${playlist.playlistData.displayName}  `}
              </a>
            ))
          }
        </Show>
      }
      report={<SidebarReport state={state} />}
    />
  );
}
