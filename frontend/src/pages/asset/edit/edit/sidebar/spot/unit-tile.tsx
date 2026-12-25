// The window of a course's unit: the still image of its video, or "Unit N" with the icon of what it holds
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/spot/dom.rs:219-305).
// Consumer: sidebar-spot.tsx, once per route. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { CourseUnit } from "../../../../../../contract/index";
import { YOUTUBE_URL } from "../../../../../../module/systems/stickers/embed/types/youtube";
import { ImgJi } from "../../../../../../ui/img-ji/img-ji";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { VideoYoutubeThumbnail } from "../../../../../../ui/video-youtube-thumbnail/video-youtube-thumbnail";

const STR_UNIT = "Unit ";

export interface UnitTileProps {
  /** Both read once. */
  readonly unit: CourseUnit;
  /** The place of the row, which is the unit's number: the cover is row 0. */
  readonly index: number;
}

function iconPath(unit: CourseUnit): string | undefined {
  if ("link" in unit) return "entry/pro-dev/link-icon.svg";
  if ("pdfId" in unit) return "entry/pro-dev/pdf-icon.svg";
  // A sound has no icon.
  return "imageId" in unit ? "entry/pro-dev/image-icon.svg" : undefined;
}

export function UnitTile(props: UnitTileProps): JSX.Element {
  const { unit, index } = props;
  if ("video" in unit) {
    return (
      <div data-slot="unit">
        <VideoYoutubeThumbnail videoId={YOUTUBE_URL.getId(unit.video.url)} host={{ style: { width: "100%", height: "100%" } }} />
      </div>
    );
  }
  return (
    <div data-slot="unit">
      {STR_UNIT + String(index)}
      <Show when={"imageId" in unit ? unit.imageId : undefined}>
        {(imageId) => <ImgJi size="full" id={imageId()} lib="user" host={{ style: { "object-fit": "contain" } }} />}
      </Show>
      <Show when={iconPath(unit)}>
        {(path) => <ImgUi path={path()} host={{ style: { position: "absolute", height: "20px", width: "20px", top: "5px", left: "5px" } }} />}
      </Show>
    </div>
  );
}
