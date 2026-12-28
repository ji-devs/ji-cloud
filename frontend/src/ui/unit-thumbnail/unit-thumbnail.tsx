// The small picture of a course unit: the image or video itself, or a drawing of its kind.
//
// Owns: components/src/unit/thumbnail. Consumers: the course player's landing, the course editor.
// Cases: ../unit-value-view/unit-value-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { CourseUnitValue } from "../../contract/index";
import { emitted, routedMemo } from "../../lib/routed";
import { youtubeId } from "../../lib/youtube";
import { ImgJi } from "../img-ji/img-ji";
import { ImgUi } from "../img-ui/img-ui";
import { VideoYoutubeThumbnail } from "../video-youtube-thumbnail/video-youtube-thumbnail";

export interface UnitThumbnailProps {
  /** undefined for a unit without content: nothing shows. */
  value: CourseUnitValue | undefined;
  /** The slot of the caller it stands in. */
  slot?: string | undefined;
}

export function UnitThumbnail(props: UnitThumbnailProps): JSX.Element {
  // A video link without an id crashes, and then nothing shows.
  const shown = routedMemo(() => {
    const value = props.value;
    return value === undefined ? undefined : { value, videoId: "video" in value ? youtubeId(value.video.url) : "" };
  });
  return (
    <div data-slot={props.slot}>
      <Show when={emitted(shown)} keyed>
        {({ value, videoId }) => thumbnail(value, videoId)}
      </Show>
    </div>
  );
}

function thumbnail(value: CourseUnitValue, videoId: string): JSX.Element {
  if ("imageId" in value) {
    return (
      <ImgJi
        id={value.imageId}
        lib="user"
        borderRadius="10px"
        host={{ style: { display: "flex", "justify-content": "center", width: "100%", height: "100%", "object-fit": "cover", "align-items": "center" } }}
      />
    );
  }
  if ("video" in value) {
    return <VideoYoutubeThumbnail videoId={videoId} borderRadius="10px" host={{ style: { position: "relative", height: "100%", width: "100%", "object-fit": "cover" } }} />;
  }
  const kind = "audioId" in value ? "audio" : "link" in value ? "link" : "pdf";
  return <ImgUi path={`entry/pro-dev/thumbnail/thumbnail-${kind}.svg`} host={{ style: { position: "absolute" } }} />;
}
